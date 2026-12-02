using System.Security.Claims;
using InternshipHoursTracker.Models;
using InternshipHoursTracker.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace InternshipHoursTracker.Controllers;

[ApiController]
[Route("api/[controller]")]
public class TimeLogsController : ControllerBase
{
    private readonly MongoDbService _mongoDbService;

    public TimeLogsController(MongoDbService mongoDbService)
    {
        _mongoDbService = mongoDbService;
    }

    // ==========================================
    // HELPER: STRICT JWT AUTHENTICATION & OWNERSHIP CHECK
    // ==========================================
    private string? GetAuthenticatedUserId()
    {
        if (User.Identity?.IsAuthenticated != true)
            return null;

        return User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? User.FindFirstValue("sub");
    }

    private ActionResult? EnsureAuthorizedOwner(string requestedUserId)
    {
        var jwtUserId = GetAuthenticatedUserId();
        if (string.IsNullOrEmpty(jwtUserId))
        {
            return Unauthorized(new { message = "Authentication required. Please sign in to access internship records." });
        }

        if (!string.Equals(jwtUserId, requestedUserId, StringComparison.Ordinal))
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Access denied. You may only access your own internship records." });
        }

        return null;
    }

    private static DateTime? ParseUtcQuery(string? isoValue)
    {
        if (string.IsNullOrWhiteSpace(isoValue)) return null;
        return DateTimeOffset.TryParse(isoValue, out var dto) ? dto.UtcDateTime : null;
    }

    private static List<int> BuildAvailableYears(UserSummaryStats stats, int? tzOffsetMinutes)
    {
        var offset = TimeSpan.FromMinutes(tzOffsetMinutes.HasValue ? -tzOffsetMinutes.Value : 480);
        int currentLocalYear = DateTime.UtcNow.Add(offset).Year;
        var years = new HashSet<int>(stats.UtcYears) { currentLocalYear };

        if (stats.MinTimeInUtc.HasValue)
        {
            years.Add(stats.MinTimeInUtc.Value.Add(offset).Year);
        }

        if (stats.MaxTimeInUtc.HasValue)
        {
            years.Add(stats.MaxTimeInUtc.Value.Add(offset).Year);
        }

        return years.OrderBy(y => y).ToList();
    }

    private static object BuildSummaryObject(User user, UserSummaryStats stats)
    {
        var activeLog = stats.ActiveTimeLog;
        double totalHoursLogged = stats.TotalHoursLogged;
        double remainingHours = Math.Round(Math.Max(0, user.TargetHours - totalHoursLogged), 2);
        double remainingDays = Math.Round(remainingHours / 8.0, 1);
        double completedDays = Math.Round(totalHoursLogged / 8.0, 1);
        double progressPercentage = user.TargetHours > 0
            ? Math.Round(Math.Min(100, (totalHoursLogged / user.TargetHours) * 100), 2)
            : 0;

        bool isOnLunch = activeLog is not null && activeLog.AmTimeOut is not null && activeLog.PmTimeIn is null;

        return new
        {
            userId = user.Id,
            username = user.Username,
            targetHours = user.TargetHours,
            totalHoursLogged,
            remainingHours,
            remainingDays,
            completedDays,
            progressPercentage,
            isCurrentlyClockedIn = activeLog is not null,
            isOnLunch,
            activeTimeLog = activeLog,
            totalSessions = stats.TotalSessions
        };
    }

    // ==========================================
    // HELPER: SERVER-SIDE SHIFT DATA VALIDATION
    // ==========================================
    private static (bool IsValid, string? ErrorMessage) ValidateShiftTimestamps(DateTime timeIn, DateTime timeOut)
    {
        if (timeOut <= timeIn)
        {
            return (false, "Invalid timestamps: TimeOut must be strictly after TimeIn.");
        }

        double totalDurationHours = (timeOut - timeIn).TotalHours;
        if (totalDurationHours > 24.0)
        {
            return (false, "Invalid shift duration: Total shift duration cannot exceed 24 hours.");
        }

        return (true, null);
    }

    private static bool IsOfficialBusinessSession(TimeLog log)
    {
        if (log.IsOfficialBusiness24h)
            return true;

        if (string.IsNullOrWhiteSpace(log.SessionType))
            return false;

        return log.SessionType.Contains("Official Business", StringComparison.OrdinalIgnoreCase)
            || log.SessionType.Contains("24h", StringComparison.OrdinalIgnoreCase);
    }

    private static double CalculateHours(
        DateTime timeIn,
        DateTime timeOut,
        bool deductLunch,
        string? workStartTime = null,
        int? tzOffsetMinutes = null,
        bool enforceStartSchedule = false)
    {
        // Convert UTC timestamps into the user's local timezone (defaulting to UTC+8 / Philippines if not provided)
        var offset = TimeSpan.FromMinutes(tzOffsetMinutes.HasValue ? -tzOffsetMinutes.Value : 480);
        var localIn = timeIn.Kind == DateTimeKind.Utc ? timeIn.Add(offset) : timeIn;
        var localOut = timeOut.Kind == DateTimeKind.Utc ? timeOut.Add(offset) : timeOut;

        var effectiveIn = localIn;
        var effectiveOut = localOut;

        if (enforceStartSchedule && TimeSpan.TryParse(workStartTime ?? "08:00", out var scheduleStart))
        {
            var scheduledStartDateTime = localIn.Date.Add(scheduleStart);
            // For live punches, if user clocked in early (e.g. 7:30 AM before 8:00 AM), count starting from 8:00 AM
            if (effectiveIn < scheduledStartDateTime && effectiveOut > scheduledStartDateTime)
            {
                effectiveIn = scheduledStartDateTime;
            }
        }

        double rawHours = (effectiveOut - effectiveIn).TotalHours;
        if (deductLunch && rawHours > 0)
        {
            rawHours -= 1.0;
        }
        return Math.Round(Math.Max(0, rawHours), 2);
    }

    // GET: api/timelogs (Authenticated user's own logs only)
    [HttpGet]
    public async Task<ActionResult<List<TimeLog>>> GetAll()
    {
        var jwtUserId = GetAuthenticatedUserId();
        if (string.IsNullOrEmpty(jwtUserId))
            return Unauthorized(new { message = "Authentication required. Please sign in to access internship records." });

        var logs = await _mongoDbService.GetTimeLogsByUserIdAsync(jwtUserId);
        return Ok(logs);
    }

    // GET: api/timelogs/{id}
    [HttpGet("{id:length(24)}")]
    public async Task<ActionResult<TimeLog>> GetById(string id)
    {
        var log = await _mongoDbService.GetTimeLogByIdAsync(id);
        if (log is null)
            return NotFound(new { message = "Time log not found." });

        var authResult = EnsureAuthorizedOwner(log.UserId);
        if (authResult is not null)
            return authResult;

        return Ok(log);
    }

    // GET: api/timelogs/user/{userId}
    // Supports optional date/session filter params for on-demand PDF Export
    [HttpGet("user/{userId:length(24)}")]
    public async Task<ActionResult<List<TimeLog>>> GetByUserId(
        string userId,
        [FromQuery] string? from = null,
        [FromQuery] string? to = null,
        [FromQuery] string? sessionFilter = null)
    {
        var authResult = EnsureAuthorizedOwner(userId);
        if (authResult is not null)
            return authResult;

        var fromUtc = ParseUtcQuery(from);
        var toUtc = ParseUtcQuery(to);

        var logs = await _mongoDbService.GetTimeLogsFilteredAsync(userId, fromUtc, toUtc, sessionFilter);
        return Ok(logs);
    }

    // GET: api/timelogs/user/{userId}/paged
    [HttpGet("user/{userId:length(24)}/paged")]
    public async Task<ActionResult> GetPagedByUserId(
        string userId,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10,
        [FromQuery] string? from = null,
        [FromQuery] string? to = null,
        [FromQuery] string? sessionFilter = "all",
        [FromQuery] bool includeSummary = true,
        [FromQuery] int? tzOffsetMinutes = null)
    {
        var authResult = EnsureAuthorizedOwner(userId);
        if (authResult is not null)
            return authResult;

        var fromUtc = ParseUtcQuery(from);
        var toUtc = ParseUtcQuery(to);

        var pagedTask = _mongoDbService.GetTimeLogsPagedAsync(
            userId,
            page,
            pageSize,
            fromUtc,
            toUtc,
            sessionFilter);

        var statsTask = _mongoDbService.GetUserSummaryStatsAsync(userId);

        if (includeSummary)
        {
            var userTask = _mongoDbService.GetUserByIdAsync(userId);
            await Task.WhenAll(pagedTask, statsTask, userTask);

            var user = userTask.Result;
            if (user is null)
                return NotFound(new { message = "User not found." });

            var paged = pagedTask.Result;
            var stats = statsTask.Result;

            return Ok(new
            {
                items = paged.Items,
                totalCount = paged.TotalCount,
                page = paged.Page,
                pageSize = paged.PageSize,
                totalPages = paged.TotalPages,
                totalUserSessions = stats.TotalSessions,
                availableYears = BuildAvailableYears(stats, tzOffsetMinutes),
                summary = BuildSummaryObject(user, stats)
            });
        }
        else
        {
            await Task.WhenAll(pagedTask, statsTask);
            var paged = pagedTask.Result;
            var stats = statsTask.Result;

            return Ok(new
            {
                items = paged.Items,
                totalCount = paged.TotalCount,
                page = paged.Page,
                pageSize = paged.PageSize,
                totalPages = paged.TotalPages,
                totalUserSessions = stats.TotalSessions,
                availableYears = BuildAvailableYears(stats, tzOffsetMinutes)
            });
        }
    }

    // GET: api/timelogs/user/{userId}/summary
    [HttpGet("user/{userId:length(24)}/summary")]
    public async Task<ActionResult> GetUserProgressSummary(string userId)
    {
        var authResult = EnsureAuthorizedOwner(userId);
        if (authResult is not null)
            return authResult;

        var userTask = _mongoDbService.GetUserByIdAsync(userId);
        var statsTask = _mongoDbService.GetUserSummaryStatsAsync(userId);
        await Task.WhenAll(userTask, statsTask);

        var user = userTask.Result;
        if (user is null)
            return NotFound(new { message = "User not found." });

        return Ok(BuildSummaryObject(user, statsTask.Result));
    }

    // POST: api/timelogs/time-in/{userId}
    [HttpPost("time-in/{userId:length(24)}")]
    [EnableRateLimiting("StrictPolicy")]
    public async Task<ActionResult<TimeLog>> TimeIn(string userId, [FromQuery] string? sessionType = null)
    {
        var authResult = EnsureAuthorizedOwner(userId);
        if (authResult is not null)
            return authResult;

        var user = await _mongoDbService.GetUserByIdAsync(userId);
        if (user is null)
            return NotFound(new { message = "User not found." });

        var activeLog = await _mongoDbService.GetActiveTimeLogByUserIdAsync(userId);
        if (activeLog is not null)
            return BadRequest(new { message = "User is already clocked in.", activeLog });

        var now = DateTime.UtcNow;
        var newLog = new TimeLog
        {
            UserId = userId,
            TimeIn = now,
            TimeOut = null,
            DeductLunchBreak = false,
            SessionType = sessionType ?? (now.ToLocalTime().Hour < 12 ? "Morning (AM)" : "Afternoon (PM)"),
            HoursLogged = 0
        };

        await _mongoDbService.CreateTimeLogAsync(newLog);
        return CreatedAtAction(nameof(GetById), new { id = newLog.Id }, newLog);
    }

    // POST: api/timelogs/lunch-out/{userId}
    [HttpPost("lunch-out/{userId:length(24)}")]
    [EnableRateLimiting("StrictPolicy")]
    public async Task<ActionResult<TimeLog>> LunchOut(
        string userId,
        [FromQuery] int? tzOffsetMinutes = null)
    {
        var authResult = EnsureAuthorizedOwner(userId);
        if (authResult is not null)
            return authResult;

        var activeLog = await _mongoDbService.GetActiveTimeLogByUserIdAsync(userId);
        if (activeLog is null || activeLog.Id is null)
            return BadRequest(new { message = "No active time-in session found for this user." });

        if (activeLog.AmTimeOut.HasValue)
            return BadRequest(new { message = "User has already clocked out for lunch." });

        var now = DateTime.UtcNow;
        var (isValid, validationError) = ValidateShiftTimestamps(activeLog.TimeIn, now);
        if (!isValid)
            return BadRequest(new { message = validationError });

        activeLog.AmTimeOut = now;
        await _mongoDbService.UpdateTimeLogAsync(activeLog.Id, activeLog);
        return Ok(activeLog);
    }

    // POST: api/timelogs/lunch-in/{userId}
    [HttpPost("lunch-in/{userId:length(24)}")]
    [EnableRateLimiting("StrictPolicy")]
    public async Task<ActionResult<TimeLog>> LunchIn(
        string userId,
        [FromQuery] int? tzOffsetMinutes = null)
    {
        var authResult = EnsureAuthorizedOwner(userId);
        if (authResult is not null)
            return authResult;

        var activeLog = await _mongoDbService.GetActiveTimeLogByUserIdAsync(userId);
        if (activeLog is null || activeLog.Id is null)
            return BadRequest(new { message = "No active time-in session found for this user." });

        if (!activeLog.AmTimeOut.HasValue)
            return BadRequest(new { message = "You must time out for lunch before timing back in." });

        if (activeLog.PmTimeIn.HasValue)
            return BadRequest(new { message = "User has already timed back in from lunch." });

        var now = DateTime.UtcNow;
        activeLog.PmTimeIn = now;
        await _mongoDbService.UpdateTimeLogAsync(activeLog.Id, activeLog);
        return Ok(activeLog);
    }

    // POST: api/timelogs/time-out/{userId}
    [HttpPost("time-out/{userId:length(24)}")]
    [EnableRateLimiting("StrictPolicy")]
    public async Task<ActionResult<TimeLog>> TimeOut(
        string userId,
        [FromQuery] bool deductLunch = false,
        [FromQuery] int? tzOffsetMinutes = null)
    {
        var authResult = EnsureAuthorizedOwner(userId);
        if (authResult is not null)
            return authResult;

        var activeLog = await _mongoDbService.GetActiveTimeLogByUserIdAsync(userId);
        if (activeLog is null || activeLog.Id is null)
            return BadRequest(new { message = "No active time-in session found for this user." });

        var user = await _mongoDbService.GetUserByIdAsync(userId);
        var timeOutTimestamp = DateTime.UtcNow;

        // Case 1: 4-Punch DTR (AM TimeIn/AmTimeOut + PM PmTimeIn/TimeOut)
        if (activeLog.AmTimeOut.HasValue && activeLog.PmTimeIn.HasValue)
        {
            var (isValid, validationError) = ValidateShiftTimestamps(activeLog.PmTimeIn.Value, timeOutTimestamp);
            if (!isValid)
                return BadRequest(new { message = validationError });

            activeLog.TimeOut = timeOutTimestamp;
            activeLog.DeductLunchBreak = false; // Explicitly punched lunch, no double deduction

            double morningHours = CalculateHours(
                activeLog.TimeIn,
                activeLog.AmTimeOut.Value,
                deductLunch: false,
                workStartTime: user?.WorkStartTime ?? "08:00",
                tzOffsetMinutes: tzOffsetMinutes,
                enforceStartSchedule: true);

            double afternoonHours = CalculateHours(
                activeLog.PmTimeIn.Value,
                timeOutTimestamp,
                deductLunch: false,
                tzOffsetMinutes: tzOffsetMinutes,
                enforceStartSchedule: false);

            activeLog.HoursLogged = Math.Round(morningHours + afternoonHours, 2);
        }
        // Case 2: User timed out for lunch and ends shift without returning in afternoon (Half Day AM)
        else if (activeLog.AmTimeOut.HasValue && !activeLog.PmTimeIn.HasValue)
        {
            activeLog.TimeOut = activeLog.AmTimeOut.Value;
            activeLog.DeductLunchBreak = false;
            activeLog.SessionType = "Half Day (AM - No Lunch)";
            activeLog.HoursLogged = CalculateHours(
                activeLog.TimeIn,
                activeLog.AmTimeOut.Value,
                deductLunch: false,
                workStartTime: user?.WorkStartTime ?? "08:00",
                tzOffsetMinutes: tzOffsetMinutes,
                enforceStartSchedule: true);
        }
        // Case 3: Standard single session (continuous, with or without auto-deducted lunch)
        else
        {
            var (isValid, validationError) = ValidateShiftTimestamps(activeLog.TimeIn, timeOutTimestamp);
            if (!isValid)
                return BadRequest(new { message = validationError });

            activeLog.TimeOut = timeOutTimestamp;
            activeLog.DeductLunchBreak = deductLunch;
            activeLog.HoursLogged = CalculateHours(
                activeLog.TimeIn,
                timeOutTimestamp,
                deductLunch,
                workStartTime: user?.WorkStartTime,
                tzOffsetMinutes: tzOffsetMinutes,
                enforceStartSchedule: true);
        }

        await _mongoDbService.UpdateTimeLogAsync(activeLog.Id, activeLog);
        return Ok(activeLog);
    }

    // POST: api/timelogs (Manual entry)
    [HttpPost]
    [EnableRateLimiting("StrictPolicy")]
    public async Task<ActionResult<TimeLog>> CreateManual(
        [FromBody] TimeLog newTimeLog,
        [FromQuery] int? tzOffsetMinutes = null)
    {
        var authResult = EnsureAuthorizedOwner(newTimeLog.UserId);
        if (authResult is not null)
            return authResult;

        if (IsOfficialBusinessSession(newTimeLog))
        {
            newTimeLog.IsOfficialBusiness24h = true;
            newTimeLog.AmTimeOut = null;
            newTimeLog.PmTimeIn = null;

            if (newTimeLog.TimeOut.HasValue)
            {
                var (isValid, validationError) = ValidateShiftTimestamps(newTimeLog.TimeIn, newTimeLog.TimeOut.Value);
                if (!isValid)
                    return BadRequest(new { message = validationError });

                newTimeLog.HoursLogged = CalculateHours(
                    newTimeLog.TimeIn,
                    newTimeLog.TimeOut.Value,
                    newTimeLog.DeductLunchBreak,
                    tzOffsetMinutes: tzOffsetMinutes,
                    enforceStartSchedule: false);
            }
            else
            {
                newTimeLog.DeductLunchBreak = false;
                newTimeLog.TimeOut = newTimeLog.TimeIn.AddHours(24);
                newTimeLog.HoursLogged = 24.0;
            }

            newTimeLog.SessionType = Math.Abs(newTimeLog.HoursLogged - 24.0) < 0.01
                ? "Official Business (24h)"
                : "Official Business";
        }
        else if (newTimeLog.TimeOut.HasValue)
        {
            newTimeLog.IsOfficialBusiness24h = false;

            if (newTimeLog.AmTimeOut.HasValue && newTimeLog.PmTimeIn.HasValue)
            {
                var (isValidAm, valErrAm) = ValidateShiftTimestamps(newTimeLog.TimeIn, newTimeLog.AmTimeOut.Value);
                if (!isValidAm) return BadRequest(new { message = valErrAm });

                var (isValidPm, valErrPm) = ValidateShiftTimestamps(newTimeLog.PmTimeIn.Value, newTimeLog.TimeOut.Value);
                if (!isValidPm) return BadRequest(new { message = valErrPm });

                double morningHours = CalculateHours(
                    newTimeLog.TimeIn,
                    newTimeLog.AmTimeOut.Value,
                    deductLunch: false,
                    tzOffsetMinutes: tzOffsetMinutes,
                    enforceStartSchedule: false);

                double afternoonHours = CalculateHours(
                    newTimeLog.PmTimeIn.Value,
                    newTimeLog.TimeOut.Value,
                    deductLunch: false,
                    tzOffsetMinutes: tzOffsetMinutes,
                    enforceStartSchedule: false);

                newTimeLog.HoursLogged = Math.Round(morningHours + afternoonHours, 2);
            }
            else
            {
                var (isValid, validationError) = ValidateShiftTimestamps(newTimeLog.TimeIn, newTimeLog.TimeOut.Value);
                if (!isValid)
                    return BadRequest(new { message = validationError });

                newTimeLog.HoursLogged = CalculateHours(
                    newTimeLog.TimeIn,
                    newTimeLog.TimeOut.Value,
                    newTimeLog.DeductLunchBreak,
                    tzOffsetMinutes: tzOffsetMinutes,
                    enforceStartSchedule: false);
            }
        }

        if (string.IsNullOrWhiteSpace(newTimeLog.SessionType))
        {
            newTimeLog.SessionType = newTimeLog.DeductLunchBreak ? "Full Day (-1h Lunch)" : "Session";
        }

        await _mongoDbService.CreateTimeLogAsync(newTimeLog);
        return CreatedAtAction(nameof(GetById), new { id = newTimeLog.Id }, newTimeLog);
    }

    // PUT: api/timelogs/{id}
    [HttpPut("{id:length(24)}")]
    public async Task<IActionResult> Update(
        string id,
        [FromBody] TimeLog updatedTimeLog,
        [FromQuery] int? tzOffsetMinutes = null)
    {
        var existingLog = await _mongoDbService.GetTimeLogByIdAsync(id);
        if (existingLog is null)
            return NotFound(new { message = "Time log not found." });

        var authResult = EnsureAuthorizedOwner(existingLog.UserId);
        if (authResult is not null)
            return authResult;

        updatedTimeLog.Id = existingLog.Id;
        updatedTimeLog.UserId = existingLog.UserId;

        if (IsOfficialBusinessSession(updatedTimeLog))
        {
            updatedTimeLog.IsOfficialBusiness24h = true;
            updatedTimeLog.AmTimeOut = null;
            updatedTimeLog.PmTimeIn = null;

            if (updatedTimeLog.TimeOut.HasValue)
            {
                var (isValid, validationError) = ValidateShiftTimestamps(updatedTimeLog.TimeIn, updatedTimeLog.TimeOut.Value);
                if (!isValid)
                    return BadRequest(new { message = validationError });

                updatedTimeLog.HoursLogged = CalculateHours(
                    updatedTimeLog.TimeIn,
                    updatedTimeLog.TimeOut.Value,
                    updatedTimeLog.DeductLunchBreak,
                    tzOffsetMinutes: tzOffsetMinutes,
                    enforceStartSchedule: false);
            }
            else
            {
                updatedTimeLog.DeductLunchBreak = false;
                updatedTimeLog.TimeOut = updatedTimeLog.TimeIn.AddHours(24);
                updatedTimeLog.HoursLogged = 24.0;
            }

            updatedTimeLog.SessionType = Math.Abs(updatedTimeLog.HoursLogged - 24.0) < 0.01
                ? "Official Business (24h)"
                : "Official Business";
        }
        else if (updatedTimeLog.TimeOut.HasValue)
        {
            updatedTimeLog.IsOfficialBusiness24h = false;

            if (updatedTimeLog.AmTimeOut.HasValue && updatedTimeLog.PmTimeIn.HasValue)
            {
                var (isValidAm, valErrAm) = ValidateShiftTimestamps(updatedTimeLog.TimeIn, updatedTimeLog.AmTimeOut.Value);
                if (!isValidAm) return BadRequest(new { message = valErrAm });

                var (isValidPm, valErrPm) = ValidateShiftTimestamps(updatedTimeLog.PmTimeIn.Value, updatedTimeLog.TimeOut.Value);
                if (!isValidPm) return BadRequest(new { message = valErrPm });

                double morningHours = CalculateHours(
                    updatedTimeLog.TimeIn,
                    updatedTimeLog.AmTimeOut.Value,
                    deductLunch: false,
                    tzOffsetMinutes: tzOffsetMinutes,
                    enforceStartSchedule: false);

                double afternoonHours = CalculateHours(
                    updatedTimeLog.PmTimeIn.Value,
                    updatedTimeLog.TimeOut.Value,
                    deductLunch: false,
                    tzOffsetMinutes: tzOffsetMinutes,
                    enforceStartSchedule: false);

                updatedTimeLog.HoursLogged = Math.Round(morningHours + afternoonHours, 2);
            }
            else
            {
                var (isValid, validationError) = ValidateShiftTimestamps(updatedTimeLog.TimeIn, updatedTimeLog.TimeOut.Value);
                if (!isValid)
                    return BadRequest(new { message = validationError });

                updatedTimeLog.HoursLogged = CalculateHours(
                    updatedTimeLog.TimeIn,
                    updatedTimeLog.TimeOut.Value,
                    updatedTimeLog.DeductLunchBreak,
                    tzOffsetMinutes: tzOffsetMinutes,
                    enforceStartSchedule: false);
            }
        }

        await _mongoDbService.UpdateTimeLogAsync(id, updatedTimeLog);
        return NoContent();
    }

    // DELETE: api/timelogs/{id}
    [HttpDelete("{id:length(24)}")]
    public async Task<IActionResult> Delete(string id)
    {
        var existingLog = await _mongoDbService.GetTimeLogByIdAsync(id);
        if (existingLog is null)
            return NotFound(new { message = "Time log not found." });

        var authResult = EnsureAuthorizedOwner(existingLog.UserId);
        if (authResult is not null)
            return authResult;

        await _mongoDbService.DeleteTimeLogAsync(id, existingLog.UserId);
        return NoContent();
    }
}
