using System.Collections.Concurrent;
using InternshipHoursTracker.Models;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;
using MongoDB.Bson;
using MongoDB.Driver;

namespace InternshipHoursTracker.Services;

public record PagedTimeLogsResult(
    List<TimeLog> Items,
    long TotalCount,
    int Page,
    int PageSize,
    int TotalPages);

public record UserSummaryStats(
    double TotalHoursLogged,
    int TotalSessions,
    TimeLog? ActiveTimeLog,
    List<int> UtcYears,
    DateTime? MinTimeInUtc,
    DateTime? MaxTimeInUtc);

public class MongoDbService
{
    private readonly IMongoCollection<User> _usersCollection;
    private readonly IMongoCollection<TimeLog> _timeLogsCollection;
    private readonly IMemoryCache _cache;
    private readonly ILogger<MongoDbService> _logger;
    private readonly ConcurrentDictionary<string, SemaphoreSlim> _locks = new();

    private static string GetUserLogsCacheKey(string userId) => $"timelogs_user_{userId}";
    private static string GetUserSummaryCacheKey(string userId) => $"timelogs_summary_{userId}";
    private static string GetUserCacheKey(string userId) => $"user_id_{userId}";

    public MongoDbService(
        IOptions<MongoDBSettings> mongoDBSettings,
        IMemoryCache cache,
        ILogger<MongoDbService> logger)
    {
        var mongoClient = new MongoClient(mongoDBSettings.Value.ConnectionString);
        var mongoDatabase = mongoClient.GetDatabase(mongoDBSettings.Value.DatabaseName);

        _usersCollection = mongoDatabase.GetCollection<User>(mongoDBSettings.Value.UsersCollectionName);
        _timeLogsCollection = mongoDatabase.GetCollection<TimeLog>(mongoDBSettings.Value.TimeLogsCollectionName);
        _cache = cache;
        _logger = logger;

        _ = EnsureIndexesSafeAsync();
    }

    private async Task EnsureIndexesSafeAsync()
    {
        try
        {
            var timeLogIndexes = new List<CreateIndexModel<TimeLog>>
            {
                // Compound index for user pagination, date-range filtering, newest-first sorting, and covered summary projection
                new(
                    Builders<TimeLog>.IndexKeys
                        .Ascending(t => t.UserId)
                        .Descending(t => t.TimeIn)
                        .Ascending(t => t.HoursLogged),
                    new CreateIndexOptions { Name = "idx_timelogs_userid_timein_hours" }),

                // Compound index for instant active shift lookup (TimeOut == null)
                new(
                    Builders<TimeLog>.IndexKeys
                        .Ascending(t => t.UserId)
                        .Ascending(t => t.TimeOut),
                    new CreateIndexOptions { Name = "idx_timelogs_userid_timeout" })
            };

            var userIndexes = new List<CreateIndexModel<User>>
            {
                new(
                    Builders<User>.IndexKeys.Ascending(u => u.Username),
                    new CreateIndexOptions { Name = "idx_users_username" }),
                new(
                    Builders<User>.IndexKeys.Ascending(u => u.Email),
                    new CreateIndexOptions { Name = "idx_users_email" })
            };

            await Task.WhenAll(
                _timeLogsCollection.Indexes.CreateManyAsync(timeLogIndexes),
                _usersCollection.Indexes.CreateManyAsync(userIndexes));
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Could not ensure MongoDB indexes on startup.");
        }
    }

    private SemaphoreSlim GetLock(string key) =>
        _locks.GetOrAdd(key, _ => new SemaphoreSlim(1, 1));

    public void InvalidateUserTimeLogCaches(string userId)
    {
        if (string.IsNullOrEmpty(userId)) return;
        _cache.Remove(GetUserLogsCacheKey(userId));
        _cache.Remove(GetUserSummaryCacheKey(userId));
    }

    public void InvalidateUserCache(string userId)
    {
        if (string.IsNullOrEmpty(userId)) return;
        _cache.Remove(GetUserCacheKey(userId));
    }

    // ==========================================
    // USERS CRUD (WITH CACHED ID LOOKUP)
    // ==========================================

    public async Task<List<User>> GetUsersAsync() =>
        await _usersCollection.Find(_ => true).ToListAsync();

    public async Task<User?> GetUserByIdAsync(string id)
    {
        string cacheKey = GetUserCacheKey(id);
        if (_cache.TryGetValue(cacheKey, out User? cachedUser) && cachedUser is not null)
        {
            return cachedUser;
        }

        var user = await _usersCollection.Find(u => u.Id == id).FirstOrDefaultAsync();
        if (user is not null)
        {
            _cache.Set(cacheKey, user, new MemoryCacheEntryOptions
            {
                AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(5)
            });
        }

        return user;
    }

    public async Task<User?> GetUserByUsernameAsync(string username) =>
        await _usersCollection.Find(u => u.Username == username).FirstOrDefaultAsync();

    public async Task<User?> GetUserByEmailAsync(string email) =>
        await _usersCollection.Find(u => u.Email != null && u.Email.ToLower() == email.ToLower()).FirstOrDefaultAsync();

    public async Task CreateUserAsync(User newUser)
    {
        await _usersCollection.InsertOneAsync(newUser);
        if (!string.IsNullOrEmpty(newUser.Id))
        {
            _cache.Set(GetUserCacheKey(newUser.Id), newUser, TimeSpan.FromMinutes(5));
        }
    }

    public async Task UpdateUserAsync(string id, User updatedUser)
    {
        await _usersCollection.ReplaceOneAsync(u => u.Id == id, updatedUser);
        InvalidateUserCache(id);
    }

    public async Task DeleteUserAsync(string id)
    {
        await _usersCollection.DeleteOneAsync(u => u.Id == id);
        InvalidateUserCache(id);
        InvalidateUserTimeLogCaches(id);
    }

    // ==========================================
    // TIMELOGS FILTER BUILDER
    // ==========================================

    private static FilterDefinition<TimeLog> BuildUserTimeLogsFilter(
        string userId,
        DateTime? fromUtc = null,
        DateTime? toUtc = null,
        string? sessionFilter = null)
    {
        var builder = Builders<TimeLog>.Filter;
        var filters = new List<FilterDefinition<TimeLog>>
        {
            builder.Eq(t => t.UserId, userId)
        };

        if (fromUtc.HasValue)
        {
            filters.Add(builder.Gte(t => t.TimeIn, fromUtc.Value));
        }

        if (toUtc.HasValue)
        {
            filters.Add(builder.Lte(t => t.TimeIn, toUtc.Value));
        }

        if (!string.IsNullOrWhiteSpace(sessionFilter))
        {
            string normalized = sessionFilter.Trim().ToLowerInvariant();
            var officialBusinessFilter = builder.Or(
                builder.Eq(t => t.IsOfficialBusiness24h, true),
                builder.Regex(t => t.SessionType, new BsonRegularExpression("official business|24h", "i")));

            if (normalized == "business")
            {
                filters.Add(officialBusinessFilter);
            }
            else if (normalized == "full")
            {
                filters.Add(builder.And(
                    builder.Not(officialBusinessFilter),
                    builder.Or(
                        builder.Eq(t => t.DeductLunchBreak, true),
                        builder.Regex(t => t.SessionType, new BsonRegularExpression("full", "i")))));
            }
            else if (normalized == "half")
            {
                filters.Add(builder.And(
                    builder.Not(officialBusinessFilter),
                    builder.Ne(t => t.DeductLunchBreak, true),
                    builder.Not(builder.Regex(t => t.SessionType, new BsonRegularExpression("full", "i")))));
            }
        }

        return filters.Count == 1 ? filters[0] : builder.And(filters);
    }

    // ==========================================
    // TIMELOGS CRUD, PAGINATION & SUMMARY STATS
    // ==========================================

    public async Task<List<TimeLog>> GetTimeLogsAsync() =>
        await _timeLogsCollection.Find(_ => true).ToListAsync();

    public async Task<PagedTimeLogsResult> GetTimeLogsPagedAsync(
        string userId,
        int page = 1,
        int pageSize = 10,
        DateTime? fromUtc = null,
        DateTime? toUtc = null,
        string? sessionFilter = null)
    {
        int safePage = Math.Max(1, page);
        int safePageSize = Math.Clamp(pageSize, 1, 100);

        var filter = BuildUserTimeLogsFilter(userId, fromUtc, toUtc, sessionFilter);

        var countTask = _timeLogsCollection.CountDocumentsAsync(filter);
        var itemsTask = _timeLogsCollection.Find(filter)
            .SortByDescending(t => t.TimeIn)
            .Skip((safePage - 1) * safePageSize)
            .Limit(safePageSize)
            .ToListAsync();

        await Task.WhenAll(countTask, itemsTask);

        long totalCount = countTask.Result;
        int totalPages = Math.Max(1, (int)Math.Ceiling((double)totalCount / safePageSize));

        // If the requested page exceeds totalPages (e.g., after deleting the last item on page 2), fetch the last valid page
        List<TimeLog> items = itemsTask.Result;
        if (safePage > totalPages && totalCount > 0)
        {
            safePage = totalPages;
            items = await _timeLogsCollection.Find(filter)
                .SortByDescending(t => t.TimeIn)
                .Skip((safePage - 1) * safePageSize)
                .Limit(safePageSize)
                .ToListAsync();
        }

        return new PagedTimeLogsResult(items, totalCount, safePage, safePageSize, totalPages);
    }

    public async Task<List<TimeLog>> GetTimeLogsFilteredAsync(
        string userId,
        DateTime? fromUtc = null,
        DateTime? toUtc = null,
        string? sessionFilter = null)
    {
        // When no filters are supplied, use single-flight cached lookup
        bool hasFilters = fromUtc.HasValue || toUtc.HasValue ||
                          (!string.IsNullOrWhiteSpace(sessionFilter) &&
                           !string.Equals(sessionFilter, "all", StringComparison.OrdinalIgnoreCase));

        if (!hasFilters)
        {
            return await GetTimeLogsByUserIdAsync(userId);
        }

        var filter = BuildUserTimeLogsFilter(userId, fromUtc, toUtc, sessionFilter);
        return await _timeLogsCollection.Find(filter)
            .SortByDescending(t => t.TimeIn)
            .ToListAsync();
    }

    public async Task<UserSummaryStats> GetUserSummaryStatsAsync(string userId)
    {
        string cacheKey = GetUserSummaryCacheKey(userId);
        if (_cache.TryGetValue(cacheKey, out UserSummaryStats? cached) && cached is not null)
        {
            return cached;
        }

        var gate = GetLock(cacheKey);
        await gate.WaitAsync();
        try
        {
            if (_cache.TryGetValue(cacheKey, out cached) && cached is not null)
            {
                return cached;
            }

            var activeTask = GetActiveTimeLogByUserIdAsync(userId);
            var minimalLogsTask = _timeLogsCollection
                .Find(t => t.UserId == userId)
                .Project(Builders<TimeLog>.Projection
                    .Include(t => t.HoursLogged)
                    .Include(t => t.TimeIn)
                    .Exclude(t => t.Id))
                .ToListAsync();

            await Task.WhenAll(activeTask, minimalLogsTask);

            var docs = minimalLogsTask.Result;
            double totalHours = 0;
            var yearsSet = new HashSet<int>();
            DateTime? minUtc = null;
            DateTime? maxUtc = null;

            foreach (var doc in docs)
            {
                if (doc.TryGetValue("HoursLogged", out var hrsVal) && hrsVal.IsNumeric)
                {
                    totalHours += hrsVal.ToDouble();
                }

                if (doc.TryGetValue("TimeIn", out var timeVal) && timeVal.IsValidDateTime)
                {
                    var dt = timeVal.ToUniversalTime();
                    yearsSet.Add(dt.Year);
                    if (!minUtc.HasValue || dt < minUtc.Value) minUtc = dt;
                    if (!maxUtc.HasValue || dt > maxUtc.Value) maxUtc = dt;
                }
            }

            var sortedYears = yearsSet.OrderBy(y => y).ToList();
            var stats = new UserSummaryStats(
                Math.Round(totalHours, 2),
                docs.Count,
                activeTask.Result,
                sortedYears,
                minUtc,
                maxUtc);

            _cache.Set(cacheKey, stats, new MemoryCacheEntryOptions
            {
                AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(5)
            });

            return stats;
        }
        finally
        {
            gate.Release();
        }
    }

    public async Task<List<TimeLog>> GetTimeLogsByUserIdAsync(string userId)
    {
        string cacheKey = GetUserLogsCacheKey(userId);

        if (_cache.TryGetValue(cacheKey, out List<TimeLog>? cachedLogs) && cachedLogs is not null)
        {
            return cachedLogs;
        }

        var gate = GetLock(cacheKey);
        await gate.WaitAsync();
        try
        {
            if (_cache.TryGetValue(cacheKey, out cachedLogs) && cachedLogs is not null)
            {
                return cachedLogs;
            }

            var logs = await _timeLogsCollection.Find(t => t.UserId == userId)
                .SortByDescending(t => t.TimeIn)
                .ToListAsync();

            _cache.Set(cacheKey, logs, new MemoryCacheEntryOptions
            {
                AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(5)
            });

            return logs;
        }
        finally
        {
            gate.Release();
        }
    }

    public async Task<TimeLog?> GetActiveTimeLogByUserIdAsync(string userId) =>
        await _timeLogsCollection.Find(t => t.UserId == userId && t.TimeOut == null)
            .FirstOrDefaultAsync();

    public async Task<TimeLog?> GetTimeLogByIdAsync(string id) =>
        await _timeLogsCollection.Find(t => t.Id == id).FirstOrDefaultAsync();

    public async Task CreateTimeLogAsync(TimeLog newTimeLog)
    {
        await _timeLogsCollection.InsertOneAsync(newTimeLog);
        InvalidateUserTimeLogCaches(newTimeLog.UserId);
    }

    public async Task UpdateTimeLogAsync(string id, TimeLog updatedTimeLog)
    {
        await _timeLogsCollection.ReplaceOneAsync(t => t.Id == id, updatedTimeLog);
        InvalidateUserTimeLogCaches(updatedTimeLog.UserId);
    }

    public async Task DeleteTimeLogAsync(string id, string? userId = null)
    {
        if (string.IsNullOrEmpty(userId))
        {
            var existing = await GetTimeLogByIdAsync(id);
            userId = existing?.UserId;
        }

        await _timeLogsCollection.DeleteOneAsync(t => t.Id == id);

        if (!string.IsNullOrEmpty(userId))
        {
            InvalidateUserTimeLogCaches(userId);
        }
    }
}
