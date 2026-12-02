import { useState, useEffect, useRef, memo } from 'react'
import LandingPage from './LandingPage.jsx'

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5045/api'
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '548680570260-m6gedf8u8itm7209atn1q6iqok6lvpj7.apps.googleusercontent.com'
const SITE_URL = (import.meta.env.VITE_SITE_URL || 'https://internship-hour-tracker.vercel.app').replace(/\/+$/, '')

function normalizeRoutePath(rawPath) {
  if (!rawPath) return '/'
  const cleaned = rawPath.split('?')[0].split('#')[0].replace(/\/+$/, '').toLowerCase()
  return cleaned || '/'
}

function setOrCreateMeta(selector, attrName, attrValue, content) {
  let el = document.head.querySelector(selector)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attrName, attrValue)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

function setCanonicalHref(url) {
  let link = document.head.querySelector('link[rel="canonical"]')
  if (!link) {
    link = document.createElement('link')
    link.setAttribute('rel', 'canonical')
    document.head.appendChild(link)
  }
  link.setAttribute('href', url)
}

const LiveClock = memo(function LiveClock({ workStartTime, workEndTime }) {
  const [currentTime, setCurrentTime] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date())
    }, 1000)
    return () => clearInterval(timer)
  }, [])

  const currentHours = currentTime.getHours()
  const displayHours = String(currentHours % 12 || 12).padStart(2, '0')
  const displayMinutes = String(currentTime.getMinutes()).padStart(2, '0')
  const displaySeconds = String(currentTime.getSeconds()).padStart(2, '0')
  const ampm = currentHours >= 12 ? 'PM' : 'AM'
  const formattedLiveDate = currentTime.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  })
  const timeZoneName = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local Time'

  return (
    <section className="card live-clock-card">
      <div className="live-clock-header">
        <div className="live-clock-title-wrap">
          <div className="live-clock-icon-box">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
          </div>
          <div>
            <h2>Live Time Clock</h2>
            <span className="live-clock-subtitle">Synchronized real-time attendance clock</span>
          </div>
        </div>
        <div className="live-clock-badge">
          <span className="dot dot-green-pulse" />
          <span className="live-text">LIVE</span>
          <span className="live-tz-pill">{timeZoneName}</span>
        </div>
      </div>

      <div className="live-clock-body">
        <div className="live-clock-digits-container">
          <div className="digit-unit">
            <div className="digit-card">
              <span className="digit-number">{displayHours}</span>
            </div>
            <span className="digit-caption">HOURS</span>
          </div>

          <div className="digit-separator" aria-hidden="true">
            <span className="colon-dot" />
            <span className="colon-dot" />
          </div>

          <div className="digit-unit">
            <div className="digit-card">
              <span className="digit-number">{displayMinutes}</span>
            </div>
            <span className="digit-caption">MINUTES</span>
          </div>

          <div className="digit-separator" aria-hidden="true">
            <span className="colon-dot" />
            <span className="colon-dot" />
          </div>

          <div className="digit-unit">
            <div className="digit-card digit-card-seconds">
              <span className="digit-number digit-seconds">{displaySeconds}</span>
            </div>
            <span className="digit-caption">SECONDS</span>
          </div>

          <div className="period-box">
            <span className="period-badge">{ampm}</span>
          </div>
        </div>

        <div className="live-clock-footer">
          <div className="live-clock-date">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
            <span>{formattedLiveDate}</span>
          </div>
          <div className="live-clock-meta">
            <span className="shift-indicator">
              Company Shift: <strong>{workStartTime || '08:00'} – {workEndTime || '17:00'}</strong>
            </span>
          </div>
        </div>
      </div>
    </section>
  )
})

function getEstimatedCompletionShort(remainingDays) {
  const daysToAdd = Math.ceil(remainingDays || 0)
  if (daysToAdd <= 0) return 'Done!'
  const date = new Date()
  let added = 0
  while (added < daysToAdd) {
    date.setDate(date.getDate() + 1)
    const day = date.getDay()
    if (day !== 0 && day !== 6) {
      added++
    }
  }
  const month = date.toLocaleDateString('en-US', { month: 'short' })
  const yr = String(date.getFullYear()).slice(-2)
  return `${month} '${yr}`
}

function formatDateShort(dateStr) {
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  })
}

function isOfficialBusinessLog(log) {
  if (!log) return false
  return Boolean(
    log.isOfficialBusiness24h ||
    (log.sessionType && /official business|24h/i.test(log.sessionType))
  )
}

function isOvernightShift(log) {
  if (!log?.timeIn || !log?.timeOut) return false
  return new Date(log.timeIn).toDateString() !== new Date(log.timeOut).toDateString()
}

function buildShiftIsoTimestamps(dateStr, startTimeStr, endTimeStr, allow24hSameTime = false) {
  const inDate = new Date(`${dateStr}T${startTimeStr}`)
  const outDate = new Date(`${dateStr}T${endTimeStr}`)
  if (outDate < inDate || (allow24hSameTime && outDate.getTime() === inDate.getTime())) {
    outDate.setDate(outDate.getDate() + 1)
  }
  return {
    timeInIso: inDate.toISOString(),
    timeOutIso: outDate.toISOString()
  }
}

export default function App() {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('internship_user')
      if (!saved) return null
      const parsed = JSON.parse(saved)
      if (!parsed?.id || !parsed?.token) {
        localStorage.removeItem('internship_user')
        return null
      }
      return parsed
    } catch {
      localStorage.removeItem('internship_user')
      return null
    }
  })

  // Client-side Route Path: '/' | '/login' | '/register' | '/dashboard'
  const [routePath, setRoutePath] = useState(() => normalizeRoutePath(window.location.pathname))

  // Active Navigation Tab inside Protected Dashboard: 'dashboard' | 'profile' | 'settings'
  const [activeNav, setActiveNav] = useState(() => {
    const initial = normalizeRoutePath(window.location.pathname)
    if (initial === '/profile') return 'profile'
    if (initial === '/settings') return 'settings'
    return 'dashboard'
  })

  // Auth State: 'login' | 'register' | 'verify-email' | 'forgot-password' | 'reset-password'
  const [authMode, setAuthMode] = useState(() =>
    normalizeRoutePath(window.location.pathname) === '/register' ? 'register' : 'login'
  )
  const [fullName, setFullName] = useState('')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [resetNewPassword, setResetNewPassword] = useState('')
  const [resetConfirmPassword, setResetConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [targetHours, setTargetHours] = useState(400)
  const [regWorkStart, setRegWorkStart] = useState('08:00')
  const [regWorkEnd, setRegWorkEnd] = useState('17:00')
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const [loading, setLoading] = useState(false)
  const [isSuccess, setIsSuccess] = useState(false)

  // Dashboard & Server-Paginated Logs State
  const [summary, setSummary] = useState(null)
  const [logs, setLogs] = useState([])
  const [totalLogsCount, setTotalLogsCount] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [totalUserSessions, setTotalUserSessions] = useState(0)
  const [availableYears, setAvailableYears] = useState(() => [new Date().getFullYear()])
  const [logsLoading, setLogsLoading] = useState(false)
  const [exportingPdf, setExportingPdf] = useState(false)
  const [expandedLogId, setExpandedLogId] = useState(null)
  const [currentPage, setCurrentPage] = useState(1)
  const LOGS_PER_PAGE = 10
  const summaryLoadedForUserRef = useRef(null)
  const fetchReqIdRef = useRef(0)
  const clockSectionRef = useRef(null)
  const manualDateInputRef = useRef(null)

  // Session Type Selector: 'full' | 'half-am' | 'half-pm'
  const [sessionMode, setSessionMode] = useState('full')
  const [sessionDropdownOpen, setSessionDropdownOpen] = useState(false)
  const sessionDropdownRef = useRef(null)

  const SESSION_OPTIONS = [
    { id: 'full', title: 'Full Day', sub: 'AM + PM (-1h Lunch)' },
    { id: 'half-am', title: 'Half Day (AM)', sub: 'Morning Only (No Lunch)' },
    { id: 'half-pm', title: 'Half Day (PM)', sub: 'Afternoon Only (No Lunch)' }
  ]
  const currentSessionOption = SESSION_OPTIONS.find(o => o.id === sessionMode) || SESSION_OPTIONS[0]

  useEffect(() => {
    function handleClickOutside(e) {
      if (sessionDropdownRef.current && !sessionDropdownRef.current.contains(e.target)) {
        setSessionDropdownOpen(false)
      }
    }
    if (sessionDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [sessionDropdownOpen])

  const [showManualForm, setShowManualForm] = useState(false)
  const [manualDate, setManualDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [manualStartTime, setManualStartTime] = useState('08:00')
  const [manualEndTime, setManualEndTime] = useState('17:00')
  const [manualSessionMode, setManualSessionMode] = useState('full')
  const [deductLunch, setDeductLunch] = useState(true)
  const [liveDeductLunch, setLiveDeductLunch] = useState(false)

  // Edit Log State
  const [editingLogId, setEditingLogId] = useState(null)
  const [editLogDate, setEditLogDate] = useState('')
  const [editLogStartTime, setEditLogStartTime] = useState('')
  const [editLogEndTime, setEditLogEndTime] = useState('')
  const [editLogDeductLunch, setEditLogDeductLunch] = useState(false)
  const [editLogSessionType, setEditLogSessionType] = useState('')

  // Profile Edit State
  const [isEditingProfile, setIsEditingProfile] = useState(false)
  const [editFullName, setEditFullName] = useState('')
  const [editEmail, setEditEmail] = useState('')
  const [editTargetHours, setEditTargetHours] = useState(400)
  const [editWorkStart, setEditWorkStart] = useState('08:00')
  const [editWorkEnd, setEditWorkEnd] = useState('17:00')

  // Settings State
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem('internship_dark_mode')
    return saved !== null ? JSON.parse(saved) : true
  })

  // Attendance Punch Micro-interaction States
  const [punchLoading, setPunchLoading] = useState(null) // 'in' | 'lunch-out' | 'lunch-in' | 'out' | null
  const [punchSuccess, setPunchSuccess] = useState(null) // 'in' | 'lunch-out' | 'lunch-in' | 'out' | null

  const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ]

  // Time Log History Interactive Toolbar Filters
  const [historyFilter, setHistoryFilter] = useState('all') // 'all' | 'full' | 'half'
  const [rangeMode, setRangeMode] = useState('month') // 'month' | 'date'
  const [fromMonth, setFromMonth] = useState(() => new Date().getMonth())
  const [fromYear, setFromYear] = useState(() => new Date().getFullYear())
  const [toMonth, setToMonth] = useState(() => new Date().getMonth())
  const [toYear, setToYear] = useState(() => new Date().getFullYear())
  const [dateFrom, setDateFrom] = useState(() => {
    const now = new Date()
    const pad = n => String(n).padStart(2, '0')
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-01`
  })
  const [dateTo, setDateTo] = useState(() => {
    const now = new Date()
    const pad = n => String(n).padStart(2, '0')
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
  })
  const [historySessionDropdownOpen, setHistorySessionDropdownOpen] = useState(false)

  // Click outside to close history dropdowns
  useEffect(() => {
    function handleClickOutside(e) {
      if (!e.target.closest('.history-filter-field')) {
        setHistorySessionDropdownOpen(false)
      }
    }
    if (historySessionDropdownOpen) {
      window.addEventListener('click', handleClickOutside)
      return () => window.removeEventListener('click', handleClickOutside)
    }
  }, [historySessionDropdownOpen])

  // Time Log Delete Warning State
  const [logToDelete, setLogToDelete] = useState(null)
  const [deletingLog, setDeletingLog] = useState(false)

  // Auto-dismiss success notification
  useEffect(() => {
    if (successMsg) {
      const timer = setTimeout(() => setSuccessMsg(''), 4000)
      return () => clearTimeout(timer)
    }
  }, [successMsg])

  // Quick Edit Target & Shift States for Dashboard Cards
  const [showEditTarget, setShowEditTarget] = useState(false)
  const [newTargetHoursInput, setNewTargetHoursInput] = useState(400)
  const [showEditShift, setShowEditShift] = useState(false)
  const [newShiftStartInput, setNewShiftStartInput] = useState('08:00')
  const [newShiftEndInput, setNewShiftEndInput] = useState('17:00')
  const [quickSaveLoading, setQuickSaveLoading] = useState(false)

  function navigateTo(targetPath, { replace = false } = {}) {
    const nextPath = normalizeRoutePath(targetPath)
    if (window.location.pathname !== nextPath) {
      if (replace) {
        window.history.replaceState({}, '', nextPath)
      } else {
        window.history.pushState({}, '', nextPath)
      }
    }
    setRoutePath(nextPath)
    setError('')
    setSuccessMsg('')

    if (nextPath === '/login') {
      setAuthMode('login')
    } else if (nextPath === '/register') {
      setAuthMode('register')
    } else if (nextPath === '/dashboard') {
      setActiveNav('dashboard')
    }

    window.scrollTo({ top: 0, behavior: 'auto' })
  }

  function resetPrivateUserState() {
    fetchReqIdRef.current += 1
    summaryLoadedForUserRef.current = null
    setSummary(null)
    setLogs([])
    setTotalLogsCount(0)
    setTotalPages(1)
    setTotalUserSessions(0)
    setAvailableYears([new Date().getFullYear()])
    setLogsLoading(false)
    setExpandedLogId(null)
    setEditingLogId(null)
    setLogToDelete(null)
    setCurrentPage(1)
    setHistoryFilter('all')
    setShowManualForm(false)
    setShowEditTarget(false)
    setShowEditShift(false)
    setIsEditingProfile(false)
    setPunchLoading(null)
    setPunchSuccess(null)
    setCurrentPassword('')
    setNewPassword('')
    setConfirmNewPassword('')
  }

  function handleSessionExpired() {
    localStorage.removeItem('internship_user')
    window.google?.accounts?.id?.disableAutoSelect?.()
    resetPrivateUserState()
    setUser(null)
    setAuthMode('login')
    if (window.location.pathname !== '/login') {
      window.history.replaceState({}, '', '/login')
    }
    setRoutePath('/login')
    setError('Your session has expired. Please sign in again.')
  }

  // Remove anti-flash helper class once React mounts
  useEffect(() => {
    document.documentElement.classList.remove('has-saved-session')
  }, [])

  // Listen to browser Back / Forward navigation
  useEffect(() => {
    function handlePopState() {
      const next = normalizeRoutePath(window.location.pathname)
      setRoutePath(next)
      setError('')
      setSuccessMsg('')
      if (next === '/login') {
        setAuthMode('login')
      } else if (next === '/register') {
        setAuthMode('register')
      } else if (next === '/profile') {
        setActiveNav('profile')
      } else if (next === '/settings') {
        setActiveNav('settings')
      } else if (next === '/dashboard') {
        setActiveNav('dashboard')
      }
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  // Enforce route guards & canonical paths without redirect loops
  useEffect(() => {
    if (user) {
      if (routePath === '/' || routePath === '/login' || routePath === '/register') {
        window.history.replaceState({}, '', '/dashboard')
        setRoutePath('/dashboard')
      } else if (routePath === '/profile' || routePath === '/settings') {
        setActiveNav(routePath.slice(1))
        window.history.replaceState({}, '', '/dashboard')
        setRoutePath('/dashboard')
      } else if (routePath !== '/dashboard') {
        window.history.replaceState({}, '', '/dashboard')
        setRoutePath('/dashboard')
      }
    } else {
      if (routePath === '/dashboard' || routePath === '/profile' || routePath === '/settings') {
        setAuthMode('login')
        window.history.replaceState({}, '', '/login')
        setRoutePath('/login')
      } else if (routePath !== '/' && routePath !== '/login' && routePath !== '/register') {
        window.history.replaceState({}, '', '/')
        setRoutePath('/')
      }
    }
  }, [user, routePath])

  // Dynamic SEO & Robots Metadata per Route
  useEffect(() => {
    const vercelEnv = (import.meta.env.VITE_VERCEL_ENV || '').trim().toLowerCase()
    const isPreviewOrigin =
      Boolean(vercelEnv && vercelEnv !== 'production') ||
      (window.location.hostname.endsWith('.vercel.app') &&
        window.location.origin.toLowerCase() !== SITE_URL.toLowerCase())

    if (!user && routePath === '/') {
      document.title = 'Internship Hours Tracker | Online OJT Time Tracker'
      setOrCreateMeta(
        'meta[name="description"]',
        'name',
        'description',
        'Track your internship and OJT hours, organize daily records, monitor your training progress, and stay on track toward completing your internship requirements.'
      )
      setOrCreateMeta(
        'meta[name="robots"]',
        'name',
        'robots',
        isPreviewOrigin
          ? 'noindex, nofollow'
          : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
      )
      setCanonicalHref(`${SITE_URL}/`)
    } else if (!user && routePath === '/register') {
      document.title = 'Create an Account | Internship Hours Tracker'
      setOrCreateMeta(
        'meta[name="description"]',
        'name',
        'description',
        'Create an Internship Hours Tracker account to record daily internship hours and monitor your training progress.'
      )
      setOrCreateMeta('meta[name="robots"]', 'name', 'robots', 'noindex, nofollow')
      setCanonicalHref(`${SITE_URL}/register`)
    } else if (!user && routePath === '/login') {
      document.title = 'Sign In | Internship Hours Tracker'
      setOrCreateMeta(
        'meta[name="description"]',
        'name',
        'description',
        'Sign in to your Internship Hours Tracker account to access your private dashboard and attendance records.'
      )
      setOrCreateMeta('meta[name="robots"]', 'name', 'robots', 'noindex, nofollow')
      setCanonicalHref(`${SITE_URL}/login`)
    } else {
      document.title = 'Dashboard | Internship Hours Tracker'
      setOrCreateMeta('meta[name="robots"]', 'name', 'robots', 'noindex, nofollow')
      setCanonicalHref(`${SITE_URL}/dashboard`)
    }
  }, [routePath, user])

  useEffect(() => {
    localStorage.setItem('internship_dark_mode', JSON.stringify(darkMode))
    document.body.classList.toggle('light-theme', Boolean(user) && !darkMode)
  }, [darkMode, user])

  // Load Google Identity Services only on /login and /register (zero third-party requests on /)
  useEffect(() => {
    if (user) return
    if (routePath !== '/login' && routePath !== '/register') return
    if (authMode !== 'login' && authMode !== 'register') return

    function renderGoogleButton() {
      if (window.google?.accounts?.id) {
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: handleGoogleLogin,
          auto_select: false
        })

        const btnEl = document.getElementById('googleSignInBtn')
        if (btnEl) {
          btnEl.innerHTML = ''
          window.google.accounts.id.renderButton(btnEl, {
            theme: 'filled_black',
            size: 'large',
            text: 'continue_with',
            shape: 'rectangular',
            width: 320,
            logo_alignment: 'left'
          })
        }
      }
    }

    let existingScript = document.getElementById('gsi-client-script')
    if (!existingScript) {
      existingScript = document.createElement('script')
      existingScript.id = 'gsi-client-script'
      existingScript.src = 'https://accounts.google.com/gsi/client?hl=en'
      existingScript.async = true
      existingScript.defer = true
      existingScript.onload = renderGoogleButton
      document.head.appendChild(existingScript)
    } else {
      renderGoogleButton()
    }

    const timer = setInterval(() => {
      if (window.google?.accounts?.id && document.getElementById('googleSignInBtn')) {
        renderGoogleButton()
        clearInterval(timer)
      }
    }, 250)

    return () => clearInterval(timer)
  }, [user, routePath, authMode])

  useEffect(() => {
    if (user?.id) {
      setEditFullName(user.fullName || user.username || '')
      setEditEmail(user.email || `${user.username.toLowerCase().replace(/\s+/g, '')}@university.edu`)
      setEditTargetHours(user.targetHours || 400)
      setEditWorkStart(user.workStartTime || '08:00')
      setEditWorkEnd(user.workEndTime || '17:00')
      setManualStartTime(user.workStartTime || '08:00')
      setManualEndTime(user.workEndTime || '17:00')
      setNewTargetHoursInput(user.targetHours || 400)
      setNewShiftStartInput(user.workStartTime || '08:00')
      setNewShiftEndInput(user.workEndTime || '17:00')
    } else {
      summaryLoadedForUserRef.current = null
    }
  }, [user?.id])

  async function handleQuickSaveTarget(e) {
    if (e) e.preventDefault()
    setQuickSaveLoading(true)
    setError('')
    try {
      const val = Number(newTargetHoursInput) || 400
      const payload = {
        ...user,
        password: '',
        targetHours: val
      }
      const res = await fetch(`${API_BASE}/users/${user.id}`, {
        method: 'PUT',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload)
      })
      if (res.status === 401 || res.status === 403) {
        handleSessionExpired()
        return
      }
      if (res.ok) {
        const savedUser = await res.json().catch(() => null)
        const nextUser = savedUser ? { ...payload, ...savedUser, token: savedUser.token || user.token } : payload
        delete nextUser.password
        localStorage.setItem('internship_user', JSON.stringify(nextUser))
        setUser(nextUser)
        setShowEditTarget(false)
        setSuccessMsg('Target requirement updated successfully!')
        await fetchDashboard(user.id)
      } else {
        const data = await res.json().catch(() => ({}))
        setError(data.message || 'Failed to update target hours.')
      }
    } catch {
      setError('Failed to reach backend API.')
    } finally {
      setQuickSaveLoading(false)
    }
  }

  async function handleQuickSaveShift(e) {
    if (e) e.preventDefault()
    setQuickSaveLoading(true)
    setError('')
    try {
      const payload = {
        ...user,
        password: '',
        workStartTime: newShiftStartInput || '08:00',
        workEndTime: newShiftEndInput || '17:00'
      }
      const res = await fetch(`${API_BASE}/users/${user.id}`, {
        method: 'PUT',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload)
      })
      if (res.status === 401 || res.status === 403) {
        handleSessionExpired()
        return
      }
      if (res.ok) {
        const savedUser = await res.json().catch(() => null)
        const nextUser = savedUser ? { ...payload, ...savedUser, token: savedUser.token || user.token } : payload
        delete nextUser.password
        localStorage.setItem('internship_user', JSON.stringify(nextUser))
        setUser(nextUser)
        setShowEditShift(false)
        setSuccessMsg('Company working hours updated successfully!')
        await fetchDashboard(user.id)
      } else {
        const data = await res.json().catch(() => ({}))
        setError(data.message || 'Failed to update shift hours.')
      }
    } catch {
      setError('Failed to reach backend API.')
    } finally {
      setQuickSaveLoading(false)
    }
  }

  useEffect(() => {
    const startDefault = user?.workStartTime || '08:00'
    const endDefault = user?.workEndTime || '17:00'
    if (manualSessionMode === 'full') {
      setDeductLunch(true)
      setManualStartTime(startDefault)
      setManualEndTime(endDefault)
    } else if (manualSessionMode === 'half-am') {
      setDeductLunch(false)
      setManualStartTime(startDefault)
      setManualEndTime('12:00')
    } else if (manualSessionMode === 'half-pm') {
      setDeductLunch(false)
      setManualStartTime('13:00')
      setManualEndTime(endDefault)
    } else if (manualSessionMode === 'business-24h') {
      setDeductLunch(false)
      setManualStartTime(startDefault)
      setManualEndTime(startDefault)
    }
  }, [manualSessionMode, user?.workStartTime, user?.workEndTime])

  function getAuthHeaders(extra = {}) {
    return user?.token
      ? { ...extra, Authorization: `Bearer ${user.token}` }
      : extra
  }

  function getActiveRangeIsoBounds() {
    if (rangeMode === 'month') {
      const a = fromYear * 12 + fromMonth
      const b = toYear * 12 + toMonth
      const sMonth = a <= b ? fromMonth : toMonth
      const sYear = a <= b ? fromYear : toYear
      const eMonth = a <= b ? toMonth : fromMonth
      const eYear = a <= b ? toYear : fromYear
      return {
        fromIso: new Date(sYear, sMonth, 1, 0, 0, 0, 0).toISOString(),
        toIso: new Date(eYear, eMonth + 1, 0, 23, 59, 59, 999).toISOString()
      }
    }

    if (dateFrom && dateTo) {
      const start = new Date(`${dateFrom}T00:00:00`)
      const end = new Date(`${dateTo}T23:59:59.999`)
      const lo = start <= end ? start : new Date(`${dateTo}T00:00:00`)
      const hi = start <= end ? end : new Date(`${dateFrom}T23:59:59.999`)
      return {
        fromIso: lo.toISOString(),
        toIso: hi.toISOString()
      }
    }

    return { fromIso: '', toIso: '' }
  }

  async function fetchDashboard(userId, options = {}) {
    if (!userId) return
    const { includeSummary = true, page = currentPage } = options
    const reqId = ++fetchReqIdRef.current
    setLogsLoading(true)

    try {
      const headers = getAuthHeaders()
      const { fromIso, toIso } = getActiveRangeIsoBounds()
      const tzOffset = new Date().getTimezoneOffset()

      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(LOGS_PER_PAGE),
        sessionFilter: historyFilter,
        includeSummary: String(includeSummary),
        tzOffsetMinutes: String(tzOffset)
      })
      if (fromIso) params.set('from', fromIso)
      if (toIso) params.set('to', toIso)

      const res = await fetch(`${API_BASE}/timelogs/user/${userId}/paged?${params.toString()}`, { headers })
      if (res.status === 401 || res.status === 403) {
        if (reqId === fetchReqIdRef.current) {
          handleSessionExpired()
        }
        return
      }
      if (!res.ok) {
        throw new Error('Failed to load dashboard data')
      }

      const data = await res.json()
      if (reqId !== fetchReqIdRef.current) return

      setLogs(Array.isArray(data.items) ? data.items : [])
      setTotalLogsCount(Number(data.totalCount || 0))
      setTotalPages(Math.max(1, Number(data.totalPages || 1)))
      if (typeof data.totalUserSessions === 'number') {
        setTotalUserSessions(data.totalUserSessions)
      }
      if (typeof data.page === 'number' && data.page !== currentPage) {
        setCurrentPage(data.page)
      }
      if (Array.isArray(data.availableYears) && data.availableYears.length > 0) {
        setAvailableYears(data.availableYears)
      }
      if (data.summary) {
        setSummary(data.summary)
        summaryLoadedForUserRef.current = userId
      }
    } catch {
      if (reqId === fetchReqIdRef.current) {
        setError('Could not connect to backend API. Make sure your C# API is running.')
      }
    } finally {
      if (reqId === fetchReqIdRef.current) {
        setLogsLoading(false)
      }
    }
  }

  function completeAuthenticatedLogin(authenticatedUser) {
    const cleanUser = { ...authenticatedUser }
    delete cleanUser.password
    setLoading(false)
    setIsSuccess(true)
    setTimeout(() => {
      resetPrivateUserState()
      localStorage.setItem('internship_user', JSON.stringify(cleanUser))
      setUser(cleanUser)
      setIsSuccess(false)
      setActiveNav('dashboard')
      window.history.replaceState({}, '', '/dashboard')
      setRoutePath('/dashboard')
      window.scrollTo({ top: 0, behavior: 'auto' })
    }, 650)
  }
  // Fetch only the active page (10 items) whenever user, page, or filter range changes
  useEffect(() => {
    if (!user?.id) return
    const needSummary = summaryLoadedForUserRef.current !== user.id
    fetchDashboard(user.id, { includeSummary: needSummary, page: currentPage })
  }, [user?.id, currentPage, rangeMode, fromMonth, fromYear, toMonth, toYear, dateFrom, dateTo, historyFilter])

  async function handleAuth(e) {
    e.preventDefault()
    setError('')
    setSuccessMsg('')

    if (authMode === 'register' && password !== confirmPassword) {
      setError('Passwords do not match. Please check your confirm password.')
      return
    }

    setLoading(true)
    try {
      const endpoint = authMode === 'login' ? 'login' : 'register'
      const body = authMode === 'login'
        ? { username, password }
        : {
            username,
            fullName: fullName.trim() || username,
            email,
            password,
            targetHours: 400,
            workStartTime: '08:00',
            workEndTime: '17:00'
          }

      const res = await fetch(`${API_BASE}/users/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })
      const data = await res.json()
      if (!res.ok) {
        if (res.status === 403 && data.requiresVerification) {
          setEmail(data.email || username)
          setAuthMode('verify-email')
          setError(data.message || 'Please verify your email first.')
        } else {
          setError(data.message || 'Authentication failed')
        }
      } else if (data.requiresVerification) {
        setEmail(data.email || email)
        setOtpCode('')
        setAuthMode('verify-email')
        setSuccessMsg(data.message || `Verification code sent to ${data.email || email}`)
      } else {
        const enrichedUser = {
          ...data,
          email: data.email || email || `${data.username.toLowerCase()}@university.edu`,
          fullName: data.fullName || fullName.trim() || data.username
        }
        completeAuthenticatedLogin(enrichedUser)
        return
      }
    } catch {
      setError('Cannot reach backend at ' + API_BASE)
    } finally {
      setLoading(false)
    }
  }

  async function handleGoogleLogin(response) {
    if (!response?.credential) {
      setError('Failed to obtain Google login credentials.')
      return
    }
    setError('')
    setSuccessMsg('')
    setLoading(true)
    try {
      const res = await fetch(`${API_BASE}/users/google-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential: response.credential })
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.message || 'Google Sign-In failed.')
      } else {
        completeAuthenticatedLogin(data)
        return
      }
    } catch {
      setError('Failed to connect to backend for Google Sign-In.')
    } finally {
      setLoading(false)
    }
  }

  async function handleVerifyEmail(e) {
    e.preventDefault()
    setError('')
    setSuccessMsg('')
    setLoading(true)
    try {
      const res = await fetch(`${API_BASE}/users/verify-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email || username, code: otpCode })
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.message || 'Invalid verification code.')
      } else {
        completeAuthenticatedLogin(data)
        return
      }
    } catch {
      setError('Failed to verify code.')
    } finally {
      setLoading(false)
    }
  }

  async function handleResendVerification() {
    setError('')
    setSuccessMsg('')
    setLoading(true)
    try {
      const res = await fetch(`${API_BASE}/users/resend-verification`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email || username })
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.message || 'Could not resend verification email.')
      } else {
        setSuccessMsg(data.message || 'A new verification code has been sent!')
      }
    } catch {
      setError('Failed to reach backend API.')
    } finally {
      setLoading(false)
    }
  }

  async function handleForgotPasswordRequest(e) {
    e.preventDefault()
    setError('')
    setSuccessMsg('')
    setLoading(true)
    try {
      const res = await fetch(`${API_BASE}/users/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emailOrUsername: email || username })
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.message || 'Could not send reset code.')
      } else {
        setEmail(data.email || email)
        setOtpCode('')
        setAuthMode('reset-password')
        setSuccessMsg(data.message || 'Reset code sent to your email!')
      }
    } catch {
      setError('Failed to reach backend API.')
    } finally {
      setLoading(false)
    }
  }

  async function handleResetPasswordSubmit(e) {
    e.preventDefault()
    setError('')
    setSuccessMsg('')
    if (resetNewPassword !== resetConfirmPassword) {
      setError('New passwords do not match.')
      return
    }
    setLoading(true)
    try {
      const res = await fetch(`${API_BASE}/users/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          emailOrUsername: email || username,
          code: otpCode,
          newPassword: resetNewPassword
        })
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.message || 'Failed to reset password.')
      } else {
        setAuthMode('login')
        setPassword('')
        setOtpCode('')
        setSuccessMsg(data.message || 'Password reset! You can now sign in.')
      }
    } catch {
      setError('Failed to reach backend API.')
    } finally {
      setLoading(false)
    }
  }

  async function handleSaveProfile(e) {
    e.preventDefault()
    setError('')
    setSuccessMsg('')
    const payload = {
      ...user,
      password: '',
      fullName: editFullName,
      email: editEmail,
      targetHours: Number(editTargetHours) || 400,
      workStartTime: editWorkStart || '08:00',
      workEndTime: editWorkEnd || '17:00'
    }
    try {
      const res = await fetch(`${API_BASE}/users/${user.id}`, {
        method: 'PUT',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload)
      })
      if (res.status === 401 || res.status === 403) {
        handleSessionExpired()
        return
      }
      if (res.ok) {
        const savedUser = await res.json().catch(() => null)
        const nextUser = savedUser ? { ...payload, ...savedUser, token: savedUser.token || user.token } : payload
        delete nextUser.password
        localStorage.setItem('internship_user', JSON.stringify(nextUser))
        setUser(nextUser)
        setIsEditingProfile(false)
        setSuccessMsg('Profile updated successfully!')
        await fetchDashboard(user.id)
      } else {
        const data = await res.json().catch(() => ({}))
        setError(data.message || 'Failed to update profile.')
      }
    } catch {
      setError('Failed to reach backend API.')
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault()
    setError('')
    setSuccessMsg('')

    if (!currentPassword || !newPassword) {
      setError('Please fill in both your current and new password.')
      return
    }
    if (newPassword !== confirmNewPassword) {
      setError('New password and Confirm new password do not match.')
      return
    }

    try {
      const res = await fetch(`${API_BASE}/users/${user.id}/change-password`, {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ currentPassword, newPassword })
      })
      if (res.status === 401 || res.status === 403) {
        handleSessionExpired()
        return
      }
      const data = await res.json().catch(() => ({}))
      if (res.ok) {
        setCurrentPassword('')
        setNewPassword('')
        setConfirmNewPassword('')
        setSuccessMsg(data.message || 'Password updated successfully!')
      } else {
        setError(data.message || 'Could not update password.')
      }
    } catch {
      setError('Failed to reach backend API.')
    }
  }

  async function handleTimeIn(sessionLabel) {
    if (!user || punchLoading) return
    setError('')
    setPunchLoading('in')
    try {
      const res = await fetch(
        `${API_BASE}/timelogs/time-in/${user.id}?sessionType=${encodeURIComponent(sessionLabel)}`,
        { method: 'POST', headers: getAuthHeaders() }
      )
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.message || 'Action failed')
        setPunchLoading(null)
      } else {
        await fetchDashboard(user.id)
        setPunchLoading(null)
        setPunchSuccess('in')
        setSuccessMsg('Successfully clocked in! Have a productive shift.')
        setTimeout(() => setPunchSuccess(null), 1400)
      }
    } catch {
      setError('Failed to reach backend API.')
      setPunchLoading(null)
    }
  }

  async function handleTimeOut(shouldDeductLunch = false) {
    if (!user || punchLoading) return
    setError('')
    setPunchLoading('out')
    const tzOffset = new Date().getTimezoneOffset()
    try {
      const res = await fetch(
        `${API_BASE}/timelogs/time-out/${user.id}?deductLunch=${shouldDeductLunch}&tzOffsetMinutes=${tzOffset}`,
        { method: 'POST', headers: getAuthHeaders() }
      )
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.message || 'Action failed')
        setPunchLoading(null)
      } else {
        setLiveDeductLunch(false)
        await fetchDashboard(user.id)
        setPunchLoading(null)
        setPunchSuccess('out')
        setSuccessMsg('Successfully clocked out! Great work today.')
        setTimeout(() => setPunchSuccess(null), 1400)
      }
    } catch {
      setError('Failed to reach backend API.')
      setPunchLoading(null)
    }
  }

  async function handleLunchOut() {
    if (!user || punchLoading) return
    setError('')
    setPunchLoading('lunch-out')
    const tzOffset = new Date().getTimezoneOffset()
    try {
      const res = await fetch(
        `${API_BASE}/timelogs/lunch-out/${user.id}?tzOffsetMinutes=${tzOffset}`,
        { method: 'POST', headers: getAuthHeaders() }
      )
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.message || 'Failed to record lunch time-out.')
        setPunchLoading(null)
      } else {
        await fetchDashboard(user.id)
        setPunchLoading(null)
        setPunchSuccess('lunch-out')
        setSuccessMsg('Lunch break started. Enjoy your meal!')
        setTimeout(() => setPunchSuccess(null), 1400)
      }
    } catch {
      setError('Failed to reach backend API.')
      setPunchLoading(null)
    }
  }

  async function handleLunchIn() {
    if (!user || punchLoading) return
    setError('')
    setPunchLoading('lunch-in')
    const tzOffset = new Date().getTimezoneOffset()
    try {
      const res = await fetch(
        `${API_BASE}/timelogs/lunch-in/${user.id}?tzOffsetMinutes=${tzOffset}`,
        { method: 'POST', headers: getAuthHeaders() }
      )
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.message || 'Failed to record return from lunch.')
        setPunchLoading(null)
      } else {
        await fetchDashboard(user.id)
        setPunchLoading(null)
        setPunchSuccess('lunch-in')
        setSuccessMsg('Welcome back! Afternoon shift resumed.')
        setTimeout(() => setPunchSuccess(null), 1400)
      }
    } catch {
      setError('Failed to reach backend API.')
      setPunchLoading(null)
    }
  }

  async function handleManualSubmit(e) {
    e.preventDefault()
    if (!manualDate || !manualStartTime || !manualEndTime) return
    setError('')

    const isBusiness = manualSessionMode === 'business-24h'
    const { timeInIso, timeOutIso } = buildShiftIsoTimestamps(
      manualDate,
      manualStartTime,
      manualEndTime,
      isBusiness
    )

    let sessionTypeLabel
    if (isBusiness) {
      sessionTypeLabel = manualStartTime === manualEndTime && !deductLunch
        ? 'Official Business (24h)'
        : 'Official Business'
    } else if (manualSessionMode === 'full') {
      sessionTypeLabel = deductLunch ? 'Full Day (-1h Lunch)' : 'Full Day (No Lunch)'
    } else if (manualSessionMode === 'half-am') {
      sessionTypeLabel = deductLunch ? 'Half Day (AM -1h Lunch)' : 'Half Day (AM - No Lunch)'
    } else if (manualSessionMode === 'half-pm') {
      sessionTypeLabel = deductLunch ? 'Half Day (PM -1h Lunch)' : 'Half Day (PM - No Lunch)'
    } else {
      sessionTypeLabel = 'Session'
    }

    const tzOffset = new Date().getTimezoneOffset()

    try {
      const res = await fetch(`${API_BASE}/timelogs?tzOffsetMinutes=${tzOffset}`, {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          userId: user.id,
          timeIn: timeInIso,
          timeOut: timeOutIso,
          deductLunchBreak: deductLunch,
          isOfficialBusiness24h: isBusiness,
          sessionType: sessionTypeLabel,
          hoursLogged: 0
        })
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok) {
        setShowManualForm(false)
        await fetchDashboard(user.id)
        setSuccessMsg(
          isBusiness
            ? 'Official Business time log added successfully!'
            : 'Manual time log session added successfully!'
        )
      } else {
        setError(data.message || 'Invalid session timestamps.')
      }
    } catch {
      setError('Failed to save manual entry.')
    }
  }

  async function confirmDeleteLog() {
    if (!logToDelete || deletingLog) return
    setError('')
    setDeletingLog(true)
    try {
      const res = await fetch(`${API_BASE}/timelogs/${logToDelete.id}`, {
        method: 'DELETE',
        headers: getAuthHeaders()
      })
      if (res.ok) {
        const deletedDate = formatDateShort(logToDelete.timeIn)
        setLogToDelete(null)
        setExpandedLogId(null)
        await fetchDashboard(user.id)
        setSuccessMsg(`Time log for ${deletedDate} deleted successfully.`)
      } else {
        const data = await res.json().catch(() => ({}))
        setError(data.message || 'Failed to delete time log.')
        setLogToDelete(null)
      }
    } catch {
      setError('Failed to reach backend API.')
      setLogToDelete(null)
    } finally {
      setDeletingLog(false)
    }
  }

  function startEditLog(log) {
    const inDate = new Date(log.timeIn)
    const pad = n => String(n).padStart(2, '0')
    const localDateStr = `${inDate.getFullYear()}-${pad(inDate.getMonth() + 1)}-${pad(inDate.getDate())}`
    const localStartStr = `${pad(inDate.getHours())}:${pad(inDate.getMinutes())}`

    let localEndStr = user.workEndTime || '17:00'
    if (log.timeOut) {
      const outDate = new Date(log.timeOut)
      localEndStr = `${pad(outDate.getHours())}:${pad(outDate.getMinutes())}`
    }

    setEditingLogId(log.id)
    setEditLogDate(localDateStr)
    setEditLogStartTime(localStartStr)
    setEditLogEndTime(localEndStr)
    setEditLogDeductLunch(Boolean(log.deductLunchBreak))
    setEditLogSessionType(
      isOfficialBusinessLog(log)
        ? 'Official Business (24h)'
        : (log.sessionType || (log.deductLunchBreak ? 'Full Day (-1h Lunch)' : 'Half Day (AM - No Lunch)'))
    )
  }

  async function handleUpdateLogSubmit(e, log) {
    e.preventDefault()
    setError('')
    const isBusiness = /official business|24h/i.test(editLogSessionType)
    const { timeInIso, timeOutIso } = buildShiftIsoTimestamps(
      editLogDate,
      editLogStartTime,
      editLogEndTime,
      isBusiness
    )

    const tzOffset = new Date().getTimezoneOffset()

    try {
      const res = await fetch(`${API_BASE}/timelogs/${log.id}?tzOffsetMinutes=${tzOffset}`, {
        method: 'PUT',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          id: log.id,
          userId: user.id,
          timeIn: timeInIso,
          timeOut: timeOutIso,
          deductLunchBreak: editLogDeductLunch,
          isOfficialBusiness24h: isBusiness,
          sessionType: editLogSessionType,
          hoursLogged: log.hoursLogged
        })
      })
      if (res.ok) {
        setEditingLogId(null)
        await fetchDashboard(user.id)
        setSuccessMsg(`Time log for ${formatDateShort(timeInIso)} updated successfully!`)
      } else {
        const data = await res.json().catch(() => ({}))
        setError(data.message || 'Failed to update time log.')
      }
    } catch {
      setError('Failed to reach backend API.')
    }
  }

  function getActivePeriodBadgeLabel() {
    if (rangeMode === 'month') {
      const a = fromYear * 12 + fromMonth
      const b = toYear * 12 + toMonth
      const sMonth = a <= b ? fromMonth : toMonth
      const sYear = a <= b ? fromYear : toYear
      const eMonth = a <= b ? toMonth : fromMonth
      const eYear = a <= b ? toYear : fromYear

      if (sMonth === eMonth && sYear === eYear) {
        return `${MONTH_NAMES[sMonth].toUpperCase()} ${sYear}`
      }
      if (sYear === eYear) {
        return `${MONTH_NAMES[sMonth].slice(0, 3).toUpperCase()} – ${MONTH_NAMES[eMonth].slice(0, 3).toUpperCase()} ${sYear}`
      }
      return `${MONTH_NAMES[sMonth].slice(0, 3).toUpperCase()} ${sYear} – ${MONTH_NAMES[eMonth].slice(0, 3).toUpperCase()} ${eYear}`
    }

    if (dateFrom && dateTo) {
      const d1 = new Date(`${dateFrom}T00:00:00`)
      const d2 = new Date(`${dateTo}T00:00:00`)
      const lo = d1 <= d2 ? d1 : d2
      const hi = d1 <= d2 ? d2 : d1
      const fmt = (dt, withYear) =>
        dt.toLocaleDateString('en-US', withYear ? { month: 'short', day: 'numeric', year: 'numeric' } : { month: 'short', day: 'numeric' }).toUpperCase()
      if (lo.getTime() === hi.getTime()) return fmt(lo, true)
      if (lo.getFullYear() === hi.getFullYear()) return `${fmt(lo, false)} – ${fmt(hi, true)}`
      return `${fmt(lo, true)} – ${fmt(hi, true)}`
    }
    return 'ALL PERIODS'
  }

  async function handleExportPDF() {
    if (exportingPdf) return

    const printWindow = window.open('', '_blank', 'width=900,height=700')
    if (!printWindow) {
      alert('Please allow pop-ups in your browser to export the PDF report.')
      return
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head><title>Preparing DTR Report...</title></head>
        <body style="font-family: 'Segoe UI', Arial, sans-serif; display:flex; align-items:center; justify-content:center; height:90vh; color:#334155;">
          <div>Preparing your Internship DTR PDF report...</div>
        </body>
      </html>
    `)

    setExportingPdf(true)
    let logsForExport = []
    try {
      const { fromIso, toIso } = getActiveRangeIsoBounds()
      const params = new URLSearchParams({ sessionFilter: historyFilter })
      if (fromIso) params.set('from', fromIso)
      if (toIso) params.set('to', toIso)

      const res = await fetch(`${API_BASE}/timelogs/user/${user.id}?${params.toString()}`, {
        headers: getAuthHeaders()
      })
      if (!res.ok) throw new Error('Failed to fetch logs for export')
      logsForExport = await res.json()
    } catch {
      printWindow.close()
      setExportingPdf(false)
      setError('Failed to load time logs for PDF export.')
      return
    } finally {
      setExportingPdf(false)
    }

    const sortedLogs = [...logsForExport].sort((a, b) => new Date(a.timeIn) - new Date(b.timeIn))
    const periodLabel = getActivePeriodBadgeLabel()
    const generatedDateStr = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
    const internName = user.fullName || user.username
    const internEmail = user.email || `${user.username.toLowerCase()}@university.edu`

    // Group logs by month (YYYY-MM) so each month prints on its own separated page
    const monthGroups = []
    const groupMap = new Map()
    sortedLogs.forEach(log => {
      const d = new Date(log.timeIn)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      if (!groupMap.has(key)) {
        const label = `${MONTH_NAMES[d.getMonth()].toUpperCase()} ${d.getFullYear()}`
        const group = { key, label, logs: [] }
        groupMap.set(key, group)
        monthGroups.push(group)
      }
      groupMap.get(key).logs.push(log)
    })

    if (monthGroups.length === 0) {
      monthGroups.push({ key: 'empty', label: periodLabel, logs: [] })
    }

    const pagesHtml = monthGroups.map((group, groupIdx) => {
      const monthTotalHrs = group.logs.reduce((sum, l) => sum + Number(l.hoursLogged || 0), 0)
      const rowsHtml = group.logs.map((log, index) => {
        const dateStr = formatDateShort(log.timeIn)
        const isBusiness = isOfficialBusinessLog(log)
        const hrs = Number(log.hoursLogged || 0).toFixed(2)
        const timeInStr = new Date(log.timeIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        const timeOutStr = log.timeOut
          ? `${new Date(log.timeOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}${isOvernightShift(log) ? ' (+1d)' : ''}`
          : 'In Progress'
        const sessionStr = isBusiness
          ? (log.sessionType || 'Official Business')
          : (log.sessionType || (log.deductLunchBreak ? 'Full Day (-1h Lunch)' : 'Half Day (No Lunch)'))
        const lunchStr = log.deductLunchBreak ? '1.0 hr deducted' : 'None'

        return `
          <tr>
            <td>${index + 1}</td>
            <td>${dateStr}</td>
            <td>${sessionStr}</td>
            <td>${timeInStr}</td>
            <td>${timeOutStr}</td>
            <td>${lunchStr}</td>
            <td style="font-weight:700; text-align:right;">${hrs} hrs</td>
          </tr>
        `
      }).join('')

      const rowCount = group.logs.length
      const densityStyle =
        rowCount <= 10
          ? '--tbl-font: 13.5px; --th-pad: 10px 12px; --td-pad: 11px 12px; --td-lh: 1.4;'
          : rowCount <= 18
          ? '--tbl-font: 12.5px; --th-pad: 8px 10px; --td-pad: 8px 10px; --td-lh: 1.35;'
          : rowCount <= 25
          ? '--tbl-font: 11.5px; --th-pad: 7px 9px; --td-pad: 5.5px 9px; --td-lh: 1.3;'
          : '--tbl-font: 11px; --th-pad: 6.5px 9px; --td-pad: 4.3px 9px; --td-lh: 1.3;'

      const isLast = groupIdx === monthGroups.length - 1
      return `
        <div class="month-page ${isLast ? 'last-page' : ''}" style="${densityStyle}">
          <div class="top-bar">
            <div class="title-wrap">
              <div class="title-accent"></div>
              <div class="title-text">
                <h1>INTERNSHIP DAILY TIME RECORD (DTR)</h1>
                <div class="subtitle">REPORT</div>
              </div>
            </div>
            <div class="period-pill">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                <line x1="16" y1="2" x2="16" y2="6"></line>
                <line x1="8" y1="2" x2="8" y2="6"></line>
                <line x1="3" y1="10" x2="21" y2="10"></line>
              </svg>
              <span>${group.label}</span>
            </div>
          </div>

          <div class="meta-bar">
            <div class="meta-col">
              <div class="meta-row">
                <span class="meta-lbl">Intern Name:</span>
                <span class="meta-val">${internName}</span>
              </div>
              <div class="meta-row">
                <span class="meta-lbl">Email:</span>
                <span class="meta-val">${internEmail}</span>
              </div>
            </div>
            <div class="meta-col right">
              <div class="meta-row">
                <span class="meta-lbl">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                    <line x1="16" y1="2" x2="16" y2="6"></line>
                    <line x1="8" y1="2" x2="8" y2="6"></line>
                    <line x1="3" y1="10" x2="21" y2="10"></line>
                  </svg>
                  Date Generated:
                </span>
                <span class="meta-val">${generatedDateStr}</span>
              </div>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Date</th>
                <th>Session Type</th>
                <th>Time In</th>
                <th>Time Out</th>
                <th>Lunch Break</th>
                <th style="text-align:right;">Hours Logged</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml || '<tr><td colspan="7" style="text-align:center; padding: 12px;">No sessions recorded for this period.</td></tr>'}
            </tbody>
          </table>

          <div class="bottom-block">
            <div class="total-bar">
              <span class="total-label">TOTAL RENDERED INTERNSHIP HOURS:</span>
              <span class="total-badge">${monthTotalHrs.toFixed(2)} hrs</span>
            </div>

            <div class="signatures">
              <div class="sig-line">
                <strong>${internName}</strong><br/>
                Intern Signature Over Printed Name
              </div>
              <div class="sig-line">
                <strong>Supervisor / Coordinator</strong><br/>
                Authorized Signature & Date
              </div>
            </div>
          </div>
      </div>
        `
    }).join('')

    printWindow.document.open()
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Internship DTR Report - ${internName} (${periodLabel})</title>
        <style>
          * { box-sizing: border-box; font-family: 'Segoe UI', Arial, sans-serif; color: #111827; }
          body { padding: 18px 26px; margin: 0; background: #fff; }
          .month-page { page-break-after: always; break-after: page; display: flex; flex-direction: column; min-height: 262mm; }
          .month-page.last-page { page-break-after: auto; break-after: auto; }
          .top-bar { display: flex; justify-content: space-between; align-items: center; padding-bottom: 10px; border-bottom: 1.5px solid #cbd5e1; margin-bottom: 10px; gap: 12px; }
          .title-wrap { display: flex; align-items: stretch; gap: 10px; }
          .title-accent { width: 4.5px; background: #1f2937; border-radius: 3px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .title-text h1 { margin: 0; font-size: 18px; font-weight: 800; letter-spacing: 0.02em; color: #0f172a; }
          .title-text .subtitle { margin-top: 2px; font-size: 10.5px; font-weight: 600; letter-spacing: 0.35em; color: #475569; }
          .period-pill { display: inline-flex; align-items: center; gap: 7px; background: #e5e7eb !important; border: 1px solid #d1d5db; border-radius: 7px; padding: 6px 13px; font-size: 12.5px; font-weight: 800; letter-spacing: 0.04em; color: #111827; -webkit-print-color-adjust: exact; print-color-adjust: exact; white-space: nowrap; }
          .meta-bar { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; padding-bottom: 10px; margin-bottom: 12px; border-bottom: 1px solid #e2e8f0; font-size: 12px; }
          .meta-col { display: flex; flex-direction: column; gap: 4px; }
          .meta-col.right { border-left: 1px solid #cbd5e1; padding-left: 16px; justify-content: center; }
          .meta-row { display: flex; align-items: center; gap: 6px; }
          .meta-lbl { font-weight: 700; color: #111827; min-width: 92px; display: inline-flex; align-items: center; gap: 5px; }
          .meta-val { color: #334155; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 14px; font-size: var(--tbl-font, 11px); }
          thead th { background: #262626 !important; color: #ffffff !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; text-align: left; padding: var(--th-pad, 6.5px 9px); font-weight: 700; }
          thead th:first-child { border-top-left-radius: 5px; border-bottom-left-radius: 5px; }
          thead th:last-child { border-top-right-radius: 5px; border-bottom-right-radius: 5px; }
          tbody td { padding: var(--td-pad, 4.3px 9px); border-bottom: 1px solid #e5e7eb; line-height: var(--td-lh, 1.3); }
          tbody tr:nth-child(even) td { background: #f3f4f6 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .bottom-block { margin-top: auto; padding-top: 8px; page-break-inside: avoid; break-inside: avoid; }
          .total-bar { display: flex; justify-content: flex-end; align-items: center; gap: 12px; padding: 7px 0 4px; border-top: 1.5px solid #cbd5e1; margin-bottom: 18px; }
          .total-label { font-size: 11.5px; font-weight: 800; letter-spacing: 0.03em; color: #111827; }
          .total-badge { background: #262626 !important; color: #ffffff !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; padding: 5px 14px; border-radius: 7px; font-size: 12.5px; font-weight: 800; }
          .signatures { display: grid; grid-template-columns: 1fr 1fr; gap: 56px; margin-top: 14px; }
          .sig-line { border-top: 1.2px solid #334155; padding-top: 5px; text-align: center; font-size: 10.5px; color: #334155; }
          @media print {
            body { padding: 0; }
            @page { size: portrait; margin: 7mm 9mm; }
          }
        </style>
      </head>
      <body>
        ${pagesHtml}

        <script>
          window.onload = function() {
            setTimeout(function() {
              window.print();
            }, 250);
          };
        </script>
      </body>
      </html>
    `)
    printWindow.document.close()
  }

  function handleAddFirstEntry() {
    setShowManualForm(true)
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    clockSectionRef.current?.scrollIntoView({
      behavior: prefersReduced ? 'auto' : 'smooth',
      block: 'center'
    })
    setTimeout(() => {
      manualDateInputRef.current?.focus({ preventScroll: true })
    }, 260)
  }

  function handleLogout() {
    localStorage.removeItem('internship_user')
    window.google?.accounts?.id?.disableAutoSelect?.()
    resetPrivateUserState()
    setUsername('')
    setPassword('')
    setConfirmPassword('')
    setFullName('')
    setEmail('')
    setOtpCode('')
    setResetNewPassword('')
    setResetConfirmPassword('')
    setAuthMode('login')
    setActiveNav('dashboard')
    setUser(null)
    navigateTo('/')
  }

  // ==========================================
  // 0. PUBLIC LANDING PAGE (/)
  // ==========================================
  if (!user && routePath !== '/login' && routePath !== '/register') {
    return <LandingPage onNavigate={path => navigateTo(path)} />
  }

  // ==========================================
  // 1. SIGN IN (/login) & REGISTER (/register) VIEW
  // ==========================================
  if (!user) {
    return (
      <div className="auth-wrapper">
        <div className={`auth-card-transition ${isSuccess ? 'exit-success' : ''}`}>
          <div className="auth-back-row">
            <a
              href="/"
              className="auth-back-home-link"
              onClick={e => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
                e.preventDefault()
                navigateTo('/')
              }}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="19" y1="12" x2="5" y2="12" />
                <polyline points="12 19 5 12 12 5" />
              </svg>
              <span>Back to Home</span>
            </a>
          </div>
          <div className="card auth-card">
          <div className="auth-brand-header">
            <img
              src="/brand-icon.png"
              alt="Internship Hours Tracker"
              width="38"
              height="38"
              className="auth-brand-logo"
            />
            <div>
              <h1>Internship Hours Tracker</h1>
              <p className="subtitle auth-subtitle-tight">Track your 400-hour requirement seamlessly</p>
            </div>
          </div>

          {(authMode === 'login' || authMode === 'register') && (
            <div className="tabs">
              <button
                type="button"
                className={authMode === 'login' ? 'active' : ''}
                onClick={() => navigateTo('/login')}
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="7.5" cy="15.5" r="5.5" />
                  <path d="m21 2-9.6 9.6" />
                  <path d="m15.5 7.5 3 3L22 7l-3-3" />
                </svg>
                <span>Login</span>
              </button>
              <button
                type="button"
                className={authMode === 'register' ? 'active' : ''}
                onClick={() => navigateTo('/register')}
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <line x1="19" x2="19" y1="8" y2="14" />
                  <line x1="22" x2="16" y1="11" y2="11" />
                </svg>
                <span>Register</span>
              </button>
            </div>
          )}

          {error && <div className="error-banner" style={{ marginBottom: '1rem' }}>{error}</div>}
          {successMsg && <div className="success-banner" style={{ marginBottom: '1rem' }}>{successMsg}</div>}

          {/* EMAIL VERIFICATION SCREEN */}
          {authMode === 'verify-email' && (
            <form onSubmit={handleVerifyEmail}>
              <p className="subtitle" style={{ marginBottom: '0.75rem' }}>
                Enter the 6-digit verification code sent to <strong>{email || username}</strong>.
                <br />
                <span style={{ fontSize: '0.82rem', color: '#fbbf24' }}>
                  Tip: Don't see it in your inbox? Please check your <strong>Spam</strong> or <strong>Promotions</strong> folder.
                </span>
              </p>
              <label>6-Digit Verification Code</label>
              <div className="input-with-icon">
                <svg className="field-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={otpCode}
                  onChange={e => setOtpCode(e.target.value)}
                  placeholder="e.g. 482910"
                  style={{ letterSpacing: '4px', fontWeight: 700 }}
                />
              </div>

              <button
                type="submit"
                className={`signin-btn ${loading ? 'btn-loading' : ''} ${isSuccess ? 'btn-success' : ''}`}
                disabled={loading || isSuccess}
              >
                {loading && (
                  <>
                    <svg className="spin-loader" width="18" height="18" viewBox="0 0 24 24" fill="none">
                      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeOpacity="0.25" />
                      <path fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    <span>Verifying...</span>
                  </>
                )}
                {!loading && isSuccess && (
                  <>
                    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    <span>Success!</span>
                  </>
                )}
                {!loading && !isSuccess && <span>Verify Email & Sign In</span>}
              </button>

              <div className="forgot-link-wrap" style={{ display: 'flex', justifyContent: 'space-between', marginTop: '1rem' }}>
                <button type="button" className="forgot-link" onClick={handleResendVerification} disabled={loading}>
                  Resend Code
                </button>
                <button type="button" className="forgot-link" onClick={() => navigateTo('/login')}>
                  Back to Login
                </button>
              </div>
            </form>
          )}

          {/* FORGOT PASSWORD REQUEST SCREEN */}
          {authMode === 'forgot-password' && (
            <form onSubmit={handleForgotPasswordRequest}>
              <p className="subtitle" style={{ marginBottom: '0.75rem' }}>
                Enter your registered email address or username and we will send you a 6-digit password reset code.
              </p>
              <label>Email Address or Username</label>
              <div className="input-with-icon">
                <svg className="field-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect width="20" height="16" x="2" y="4" rx="2" />
                  <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                </svg>
                <input
                  type="text"
                  required
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="name@university.edu"
                />
              </div>

              <button type="submit" className="signin-btn" disabled={loading}>
                <span>{loading ? 'Sending Code...' : 'Send Reset Code'}</span>
              </button>

              <div className="forgot-link-wrap">
                <button type="button" className="forgot-link" onClick={() => navigateTo('/login')}>
                  Back to Login
                </button>
              </div>
            </form>
          )}

          {/* RESET PASSWORD WITH 6-DIGIT CODE SCREEN */}
          {authMode === 'reset-password' && (
            <form onSubmit={handleResetPasswordSubmit}>
              <p className="subtitle" style={{ marginBottom: '0.75rem' }}>
                Enter the 6-digit code sent to <strong>{email}</strong> and choose a new password.
                <br />
                <span style={{ fontSize: '0.82rem', color: '#fbbf24' }}>
                  Tip: Don't see it in your inbox? Please check your <strong>Spam</strong> or <strong>Promotions</strong> folder.
                </span>
              </p>
              <label>6-Digit Reset Code</label>
              <div className="input-with-icon">
                <svg className="field-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={otpCode}
                  onChange={e => setOtpCode(e.target.value)}
                  placeholder="6-digit code"
                  style={{ letterSpacing: '4px', fontWeight: 700 }}
                />
              </div>

              <label>New Password</label>
              <div className="input-with-icon">
                <svg className="field-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                <input
                  type="password"
                  required
                  value={resetNewPassword}
                  onChange={e => setResetNewPassword(e.target.value)}
                  placeholder="Enter new password"
                />
              </div>

              <label>Confirm New Password</label>
              <div className="input-with-icon">
                <svg className="field-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                <input
                  type="password"
                  required
                  value={resetConfirmPassword}
                  onChange={e => setResetConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                />
              </div>

              <button type="submit" className="signin-btn" disabled={loading}>
                <span>{loading ? 'Resetting...' : 'Reset Password'}</span>
              </button>

              <div className="forgot-link-wrap">
                <button type="button" className="forgot-link" onClick={() => navigateTo('/login')}>
                  Back to Login
                </button>
              </div>
            </form>
          )}

          {(authMode === 'login' || authMode === 'register') && (
            <form onSubmit={handleAuth}>
            {authMode === 'register' && (
              <>
                <label>Full Name</label>
                <div className="input-with-icon">
                  <svg className="field-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                  </svg>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={e => setFullName(e.target.value)}
                    placeholder="e.g. Juan Dela Cruz"
                  />
                </div>
              </>
            )}

            <label>Username</label>
            <div className="input-with-icon">
              <svg className="field-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
              <input
                type="text"
                required
                value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder="Enter username"
              />
            </div>

            {authMode === 'register' && (
              <>
                <label>Email Address</label>
                <div className="input-with-icon">
                  <svg className="field-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect width="20" height="16" x="2" y="4" rx="2" />
                    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                  </svg>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="name@university.edu"
                  />
                </div>
              </>
            )}

            <label>Password</label>
            <div className="input-with-icon">
              <svg className="field-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Enter password"
              />
              <button
                type="button"
                className="eye-toggle"
                onClick={() => setShowPassword(v => !v)}
                aria-label="Toggle password visibility"
              >
                {showPassword ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
                    <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
                    <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
                    <line x1="2" x2="22" y1="2" y2="22" />
                  </svg>
                )}
              </button>
            </div>

            {authMode === 'register' && (
              <>
                <label>Confirm Password</label>
                <div className="input-with-icon">
                  <svg className="field-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    placeholder="Confirm password"
                  />
                  <button
                    type="button"
                    className="eye-toggle"
                    onClick={() => setShowConfirmPassword(v => !v)}
                    aria-label="Toggle confirm password visibility"
                  >
                    {showConfirmPassword ? (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    ) : (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
                        <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
                        <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
                        <line x1="2" x2="22" y1="2" y2="22" />
                      </svg>
                    )}
                  </button>
                </div>
              </>
            )}

            <button
              type="submit"
              className={`signin-btn ${loading ? 'btn-loading' : ''} ${isSuccess ? 'btn-success' : ''}`}
              disabled={loading || isSuccess}
            >
              {loading && (
                <>
                  <svg className="spin-loader" width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeOpacity="0.25" />
                    <path fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  <span>Authenticating...</span>
                </>
              )}
              {!loading && isSuccess && (
                <>
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  <span>Success!</span>
                </>
              )}
              {!loading && !isSuccess && (
                <>
                  <span>{authMode === 'login' ? 'Sign In' : 'Create Account'}</span>
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
                    <polyline points="10 17 15 12 10 7" />
                    <line x1="15" x2="3" y1="12" y2="12" />
                  </svg>
                </>
              )}
            </button>

            {authMode === 'login' && (
              <div className="forgot-link-wrap">
                <button
                  type="button"
                  className="forgot-link"
                  onClick={() => { setAuthMode('forgot-password'); setError(''); setSuccessMsg('') }}
                >
                  Forgot Password?
                </button>
              </div>
            )}

            <div className="auth-divider">
              <span>or continue with</span>
            </div>

            <div className="google-auth-container">
              <div className="custom-google-auth-wrapper">
                <div className="custom-google-visual-btn">
                  <div className="google-icon-circle">
                    <svg width="16" height="16" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                    </svg>
                  </div>
                  <span>Continue with Google</span>
                </div>
                <div id="googleSignInBtn" className="google-hidden-iframe-overlay"></div>
              </div>
            </div>
          </form>
          )}
          </div>
        </div>
      </div>
    )
  }

  // ==========================================
  // 2. AUTHENTICATED SHELL + TOP NAVBAR
  // ==========================================
  const totalHrs = summary?.totalHoursLogged ?? 0
  const goalHrs = summary?.targetHours ?? user.targetHours ?? 400
  const remainingHrs = summary?.remainingHours ?? Math.max(0, goalHrs - totalHrs)
  const pct = summary?.progressPercentage ?? Math.min(100, Math.round((totalHrs / goalHrs) * 100))
  const completedDays = summary?.completedDays ?? Math.round((totalHrs / 8) * 10) / 10
  const remainingDays = summary?.remainingDays ?? Math.round((remainingHrs / 8) * 10) / 10
  const isClockedIn = summary?.isCurrentlyClockedIn
  const activeLog = summary?.activeTimeLog
  const hasAmLunchOut = Boolean(activeLog?.amTimeOut)
  const hasPmLunchIn = Boolean(activeLog?.pmTimeIn)
  const isOnLunch = Boolean(summary?.isOnLunch || (hasAmLunchOut && !hasPmLunchIn))
  const isAfternoonActive = Boolean(hasAmLunchOut && hasPmLunchIn && !activeLog?.timeOut)
  const isMorningActive = Boolean(isClockedIn && !hasAmLunchOut)
  const estShort = getEstimatedCompletionShort(remainingDays)

  const radius = 58
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = pct <= 0
    ? circumference
    : circumference - (Math.min(100, Math.max(4, pct)) / 100) * circumference

  const safePage = Math.min(currentPage, totalPages)
  const startIndex = (safePage - 1) * LOGS_PER_PAGE
  const visibleLogs = logs

  const displayFullName = user.fullName || user.username
  const displayHandle = `@${(user.username || 'intern').toLowerCase().replace(/\s+/g, '')}`
  const displayEmail = user.email || `${(user.username || 'intern').toLowerCase().replace(/\s+/g, '')}@university.edu`

  return (
    <div className={darkMode ? 'app-shell' : 'app-shell light-mode'}>
      {/* TOP NAVIGATION BAR */}
      <nav className="top-navbar">
        <div className="navbar-inner">
          <div className="navbar-brand" onClick={() => { setActiveNav('dashboard'); setError(''); setSuccessMsg('') }}>
            <img
              src="/brand-icon.png"
              alt="Internship Hours Tracker logo"
              width="34"
              height="34"
              className="navbar-brand-icon"
            />
            <span className="brand-title">Internship Hours Tracker</span>
          </div>

          <div className="navbar-links">
            <button
              type="button"
              className={`nav-tab-btn ${activeNav === 'dashboard' ? 'active' : ''}`}
              onClick={() => { setActiveNav('dashboard'); setError(''); setSuccessMsg('') }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
              </svg>
              <span>Dashboard</span>
            </button>

            <button
              type="button"
              className={`nav-tab-btn ${activeNav === 'profile' ? 'active' : ''}`}
              onClick={() => { setActiveNav('profile'); setError(''); setSuccessMsg('') }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
              <span>Profile</span>
            </button>

            <button
              type="button"
              className={`nav-tab-btn ${activeNav === 'settings' ? 'active' : ''}`}
              onClick={() => { setActiveNav('settings'); setError(''); setSuccessMsg('') }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
              <span>Settings</span>
            </button>
          </div>
        </div>
      </nav>

      {/* PAGE CONTENT CONTAINER */}
      <div className="web-dashboard">
        {error && (
          <div className="error-banner">
            <span>{error}</span>
            <button type="button" className="banner-close-btn" onClick={() => setError('')} title="Dismiss">✕</button>
          </div>
        )}
        {successMsg && (
          <div className="success-banner">
            <div className="banner-content">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              <span>{successMsg}</span>
            </div>
            <button type="button" className="banner-close-btn" onClick={() => setSuccessMsg('')} title="Dismiss">✕</button>
          </div>
        )}

        {/* ==========================================
            TAB 1: DASHBOARD VIEW
            ========================================== */}
        {activeNav === 'dashboard' && (
          <div key="dashboard" className="tab-page-transition unified-dashboard-stack">
            <header className="card topbar-card">
              <div className="topbar-user-info">
                <h1>Internship Hours Tracker</h1>
                <div className="topbar-user-badge-wrap">
                  {user.profilePicture && (
                    <img
                      src={user.profilePicture}
                      alt={displayFullName}
                      className="topbar-avatar"
                      referrerPolicy="no-referrer"
                    />
                  )}
                  <span className="user-badge">Logged in as <strong>{displayFullName}</strong></span>
                </div>
              </div>
              <button className="signout-outline-btn" onClick={handleLogout}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" x2="9" y1="12" y2="12" />
                </svg>
                <span>Sign Out</span>
              </button>
            </header>

            {/* LIVE TIME CLOCK (Isolated component — updates every second without re-rendering App) */}
            <LiveClock workStartTime={user.workStartTime} workEndTime={user.workEndTime} />

            <section className="card progress-section-card">
              <div className="section-title-action-header">
                <h2>Overall Progress</h2>
                <button
                  type="button"
                  className="card-quick-edit-btn"
                  onClick={() => setShowEditTarget(v => !v)}
                  title="Edit Target Requirement"
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
                  </svg>
                  <span>{showEditTarget ? 'Close' : 'Edit Goal'}</span>
                </button>
              </div>

              {showEditTarget && (
                <form className="quick-edit-drawer" onSubmit={handleQuickSaveTarget}>
                  <div className="quick-edit-row">
                    <div className="quick-edit-input-wrap">
                      <label>Target Internship Hours Requirement</label>
                      <input
                        type="number"
                        min="1"
                        max="2000"
                        required
                        value={newTargetHoursInput}
                        onChange={e => setNewTargetHoursInput(e.target.value)}
                        placeholder="e.g. 400"
                      />
                    </div>
                    <button type="submit" className="quick-save-btn" disabled={quickSaveLoading}>
                      {quickSaveLoading ? 'Saving...' : 'Save Goal'}
                    </button>
                  </div>
                </form>
              )}

              <div className="progress-web-layout">
                <div className="donut-wrap">
                  <svg className="donut-svg" width="144" height="144" viewBox="0 0 144 144">
                    <circle
                      className="donut-track"
                      cx="72"
                      cy="72"
                      r={radius}
                      fill="transparent"
                      strokeWidth="14"
                    />
                    <circle
                      className="donut-progress"
                      cx="72"
                      cy="72"
                      r={radius}
                      fill="transparent"
                      stroke="#3b82f6"
                      strokeWidth="14"
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={strokeDashoffset}
                      transform="rotate(-90 72 72)"
                    />
                  </svg>
                  <div className="donut-center">
                    <span className="donut-pct-green">{pct}%</span>
                    <span className="donut-hours-main">
                      <strong>{totalHrs}h</strong> / {goalHrs}h
                    </span>
                  </div>
                </div>

                <div className="stat-boxes-grid">
                  <div className="stat-dark-box">
                    <div className="stat-box-val green-text">
                      {totalHrs}h
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
                        <polyline points="16 7 22 7 22 13" />
                      </svg>
                    </div>
                    <div className="stat-box-lbl">Completed ({completedDays}d)</div>
                  </div>

                  <div className="stat-dark-box">
                    <div className="stat-box-val blue-text">{remainingHrs}h</div>
                    <div className="stat-box-lbl">Remaining ({remainingDays}d)</div>
                  </div>

                  <div className="stat-dark-box">
                    <div className="stat-box-val white-text">{remainingDays}d</div>
                    <div className="stat-box-lbl">Days Left (8h/day)</div>
                  </div>

                  <div className="stat-dark-box">
                    <div className="stat-box-val white-text">{estShort}</div>
                    <div className="stat-box-lbl">Est. Completion</div>
                  </div>
                </div>
              </div>
            </section>

            <section ref={clockSectionRef} className="card clock-section-card">
              <div className="clock-card-header">
                <h2>Attendance Punch</h2>
                <div className={
                  isOnLunch
                    ? 'status-pill-amber'
                    : isClockedIn
                    ? 'status-pill-emerald'
                    : 'status-pill-outline'
                }>
                  <span className={
                    isOnLunch
                      ? 'dot dot-amber-pulse'
                      : isClockedIn
                      ? 'dot dot-green-pulse'
                      : 'dot dot-slate'
                  } />
                  <span>
                    {isOnLunch
                      ? 'On Lunch Break'
                      : isAfternoonActive
                      ? 'Clocked In (Afternoon Duty)'
                      : isMorningActive
                      ? 'Clocked In (Morning Duty)'
                      : isClockedIn
                      ? `Clocked In (${activeLog?.sessionType || 'Active'})`
                      : 'Clocked Out (Off Duty)'}
                  </span>
                </div>
              </div>

              {activeLog && (
                <p className="active-since">
                  {isOnLunch ? (
                    <>
                      🍽️ Lunch break started at <strong>{new Date(activeLog.amTimeOut).toLocaleTimeString()}</strong>
                      <span className="official-hours-muted">
                        {' '}• Morning shift: {new Date(activeLog.timeIn).toLocaleTimeString()} to {new Date(activeLog.amTimeOut).toLocaleTimeString()}
                      </span>
                    </>
                  ) : isAfternoonActive ? (
                    <>
                      ⚡ Afternoon shift started at <strong>{new Date(activeLog.pmTimeIn).toLocaleTimeString()}</strong>
                      <span className="official-hours-muted">
                        {' '}• Morning: {new Date(activeLog.timeIn).toLocaleTimeString()} to {new Date(activeLog.amTimeOut).toLocaleTimeString()}
                      </span>
                    </>
                  ) : (
                    <>
                      Session started at <strong>{new Date(activeLog.timeIn).toLocaleTimeString()}</strong>{' '}
                      <span className="official-hours-muted">
                        • Official Company Hours: {user.workStartTime || '08:00'} – {user.workEndTime || '17:00'}
                      </span>
                    </>
                  )}
                </p>
              )}

              <div className="session-type-header-row">
                <div className="session-type-label">
                  SESSION TYPE{' '}
                  <span className="shift-policy-inline">
                    • Official Shift: {user.workStartTime || '08:00'} to {user.workEndTime || '17:00'} (early clock-in counts from {user.workStartTime || '08:00'})
                  </span>
                </div>
                <button
                  type="button"
                  className="card-quick-edit-btn"
                  onClick={() => setShowEditShift(v => !v)}
                  title="Edit Company Working Hours"
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
                  </svg>
                  <span>{showEditShift ? 'Close' : 'Edit Shift'}</span>
                </button>
              </div>

              {showEditShift && (
                <form className="quick-edit-drawer" onSubmit={handleQuickSaveShift}>
                  <div className="quick-edit-grid-2">
                    <div className="quick-edit-input-wrap">
                      <label>Company Start Time</label>
                      <input
                        type="time"
                        required
                        value={newShiftStartInput}
                        onClick={e => e.target.showPicker && e.target.showPicker()}
                        onChange={e => setNewShiftStartInput(e.target.value)}
                      />
                    </div>
                    <div className="quick-edit-input-wrap">
                      <label>Company End Time</label>
                      <input
                        type="time"
                        required
                        value={newShiftEndInput}
                        onClick={e => e.target.showPicker && e.target.showPicker()}
                        onChange={e => setNewShiftEndInput(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="quick-edit-actions">
                    <button type="submit" className="quick-save-btn" disabled={quickSaveLoading}>
                      {quickSaveLoading ? 'Saving...' : 'Save Shift'}
                    </button>
                    <button type="button" className="quick-cancel-btn" onClick={() => setShowEditShift(false)}>
                      Cancel
                    </button>
                  </div>
                </form>
              )}
              <div className="session-dropdown-container" ref={sessionDropdownRef}>
                <button
                  type="button"
                  className={`session-dropdown-trigger ${sessionDropdownOpen ? 'open' : ''}`}
                  onClick={() => !isClockedIn && setSessionDropdownOpen(v => !v)}
                  disabled={isClockedIn}
                  aria-haspopup="listbox"
                  aria-expanded={sessionDropdownOpen}
                >
                  <div className="session-dropdown-trigger-text">
                    <span className="session-dropdown-title">{currentSessionOption.title}</span>
                    <span className="session-dropdown-sub">{currentSessionOption.sub}</span>
                  </div>
                  <svg
                    className={`session-dropdown-chevron ${sessionDropdownOpen ? 'rotated' : ''}`}
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>

                {sessionDropdownOpen && (
                  <div className="session-dropdown-menu" role="listbox">
                    {SESSION_OPTIONS.map(opt => {
                      const isSelected = opt.id === sessionMode
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          className={`session-dropdown-item ${isSelected ? 'selected' : ''}`}
                          onClick={() => {
                            setSessionMode(opt.id)
                            setSessionDropdownOpen(false)
                          }}
                        >
                          <div className="session-dropdown-item-text">
                            <span className="session-dropdown-item-title">{opt.title}</span>
                            <span className="session-dropdown-item-sub">{opt.sub}</span>
                          </div>
                          {isSelected && (
                            <svg
                              className="session-dropdown-check"
                              width="18"
                              height="18"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="#3b82f6"
                              strokeWidth="2.8"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                          )}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>

              {!isClockedIn ? (
                <div className="wide-action-stack">
                  {punchSuccess === 'in' ? (
                    <button type="button" className="wide-btn punch-btn punch-state-success" disabled>
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                      <span>Clocked In</span>
                    </button>
                  ) : punchLoading === 'in' ? (
                    <button type="button" className="wide-btn punch-btn punch-state-loading" disabled>
                      <span className="punch-spinner" />
                      <span>Clocking in...</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        handleTimeIn(
                          sessionMode === 'half-am'
                            ? 'Half Day (AM - No Lunch)'
                            : sessionMode === 'half-pm'
                            ? 'Half Day (PM - No Lunch)'
                            : 'Full Day (AM + PM)'
                        )
                      }
                      className="wide-btn punch-btn punch-state-default"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10" />
                        <polygon points="10 8 16 12 10 16 10 8" fill="currentColor" />
                      </svg>
                      <span>
                        {sessionMode === 'half-am'
                          ? 'Morning Time In (Half Day AM)'
                          : sessionMode === 'half-pm'
                          ? 'Afternoon Time In (Half Day PM)'
                          : 'Morning Time In (AM)'}
                      </span>
                    </button>
                  )}
                </div>
              ) : isOnLunch ? (
                <div className="wide-action-stack">
                  {punchSuccess === 'lunch-in' ? (
                    <button type="button" className="wide-btn punch-btn punch-state-success" disabled>
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                      <span>Back on Duty</span>
                    </button>
                  ) : punchLoading === 'lunch-in' ? (
                    <button type="button" className="wide-btn punch-btn punch-state-loading" disabled>
                      <span className="punch-spinner" />
                      <span>Resuming shift...</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleLunchIn}
                      className="wide-btn punch-btn punch-state-default"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10" />
                        <polygon points="10 8 16 12 10 16 10 8" fill="currentColor" />
                      </svg>
                      <span>Back from Lunch (PM Time In)</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleTimeOut(false)}
                    className="wide-btn slate-ghost-btn"
                    disabled={punchLoading !== null}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                      <polyline points="16 17 21 12 16 7" />
                      <line x1="21" x2="9" y1="12" y2="12" />
                    </svg>
                    <span>End Shift Early (Morning Only)</span>
                  </button>
                </div>
              ) : isAfternoonActive ? (
                <div className="wide-action-stack">
                  {punchSuccess === 'out' ? (
                    <button type="button" className="wide-btn punch-btn punch-state-success" disabled>
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                      <span>Shift Completed</span>
                    </button>
                  ) : punchLoading === 'out' ? (
                    <button type="button" className="wide-btn punch-btn punch-state-loading" disabled>
                      <span className="punch-spinner" />
                      <span>Clocking out...</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleTimeOut(false)}
                      className="wide-btn punch-btn punch-state-default"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                        <polyline points="16 17 21 12 16 7" />
                        <line x1="21" x2="9" y1="12" y2="12" />
                      </svg>
                      <span>End of Shift Time Out (PM Out)</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="wide-action-stack">
                  {sessionMode === 'full' && (
                    punchSuccess === 'lunch-out' ? (
                      <button type="button" className="wide-btn punch-btn punch-state-success" disabled>
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                        <span>Lunch Started</span>
                      </button>
                    ) : punchLoading === 'lunch-out' ? (
                      <button type="button" className="wide-btn slate-ghost-btn punch-state-loading" disabled>
                        <span className="punch-spinner" />
                        <span>Recording lunch break...</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleLunchOut}
                        className="wide-btn slate-ghost-btn"
                        disabled={punchLoading !== null}
                      >
                        {/* Coffee Cup Icon */}
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M17 8h1a4 4 0 1 1 0 8h-1" />
                          <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
                          <line x1="6" x2="6" y1="2" y2="4" />
                          <line x1="10" x2="10" y1="2" y2="4" />
                          <line x1="14" x2="14" y1="2" y2="4" />
                        </svg>
                        <span>Time Out for Lunch (AM Out)</span>
                      </button>
                    )
                  )}

                  {punchSuccess === 'out' ? (
                    <button type="button" className="wide-btn punch-btn punch-state-success" disabled>
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                      <span>Shift Completed</span>
                    </button>
                  ) : punchLoading === 'out' ? (
                    <button type="button" className="wide-btn punch-btn punch-state-loading" disabled>
                      <span className="punch-spinner" />
                      <span>Clocking out...</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleTimeOut(liveDeductLunch)}
                      className="wide-btn punch-btn punch-state-default"
                    >
                      {/* Clock-Out / Exit Icon */}
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                        <polyline points="16 17 21 12 16 7" />
                        <line x1="21" x2="9" y1="12" y2="12" />
                      </svg>
                      <span>End of Shift Time Out</span>
                    </button>
                  )}

                  {sessionMode === 'full' && (
                    <label className="checkbox-row" style={{ marginTop: '0.4rem' }}>
                      <input
                        type="checkbox"
                        checked={liveDeductLunch}
                        onChange={e => setLiveDeductLunch(e.target.checked)}
                      />
                      <span>Auto-deduct 1-hour unpaid lunch break if continuous shift</span>
                    </label>
                  )}
                </div>
              )}

              <div className="manual-toggle-row">
                <button
                  type="button"
                  className="manual-link-btn"
                  onClick={() => setShowManualForm(v => !v)}
                >
                  {showManualForm ? '− Hide Manual Entry' : '+ Add Past Session Manually'}
                </button>
              </div>

              {showManualForm && (
                <div className="manual-drawer">
                  <div className="session-type-label" style={{ marginBottom: '0.5rem' }}>Manual Session Type</div>
                  <div className="session-selector-grid session-selector-grid-4" style={{ marginBottom: '0.85rem' }}>
                    <button
                      type="button"
                      className={`session-option-card compact ${manualSessionMode === 'full' ? 'selected' : ''}`}
                      onClick={() => setManualSessionMode('full')}
                    >
                      <span className="session-option-title">Full Day (-1h Lunch)</span>
                    </button>
                    <button
                      type="button"
                      className={`session-option-card compact ${manualSessionMode === 'half-am' ? 'selected' : ''}`}
                      onClick={() => setManualSessionMode('half-am')}
                    >
                      <span className="session-option-title">Half Day (AM)</span>
                    </button>
                    <button
                      type="button"
                      className={`session-option-card compact ${manualSessionMode === 'half-pm' ? 'selected' : ''}`}
                      onClick={() => setManualSessionMode('half-pm')}
                    >
                      <span className="session-option-title">Half Day (PM)</span>
                    </button>
                    <button
                      type="button"
                      className={`session-option-card compact session-option-amber ${manualSessionMode === 'business-24h' ? 'selected' : ''}`}
                      onClick={() => setManualSessionMode('business-24h')}
                    >
                      <span className="session-option-title">Official Business (24h)</span>
                    </button>
                  </div>

                  <form className="manual-form three-col-picker" onSubmit={handleManualSubmit}>
                    <div>
                      <label className="manual-field-label">
                        <span>Session Date</span>
                      </label>
                      <input
                        ref={manualDateInputRef}
                        type="date"
                        required
                        value={manualDate}
                        onClick={e => e.target.showPicker && e.target.showPicker()}
                        onChange={e => setManualDate(e.target.value)}
                      />
                    </div>

                    <div>
                      <label className="manual-field-label">
                        <span>Time In</span>
                      </label>
                      <input
                        type="time"
                        required
                        value={manualStartTime}
                        onClick={e => e.target.showPicker && e.target.showPicker()}
                        onChange={e => setManualStartTime(e.target.value)}
                      />
                    </div>

                    <div>
                      <label className="manual-field-label">
                        <span>Time Out</span>
                        {manualEndTime && manualStartTime && (
                          manualSessionMode === 'business-24h' && manualEndTime === manualStartTime ? (
                            <span className="overnight-inline-note">+1d (24h)</span>
                          ) : manualEndTime < manualStartTime ? (
                            <span className="overnight-inline-note">+1d overnight</span>
                          ) : null
                        )}
                      </label>
                      <input
                        type="time"
                        required
                        value={manualEndTime}
                        onClick={e => e.target.showPicker && e.target.showPicker()}
                        onChange={e => setManualEndTime(e.target.value)}
                      />
                    </div>

                    <label className="checkbox-row" style={{ gridColumn: '1 / -1', marginTop: '0.15rem' }}>
                      <input
                        type="checkbox"
                        checked={deductLunch}
                        onChange={e => setDeductLunch(e.target.checked)}
                      />
                      <span>Deduct 1-hour unpaid lunch break</span>
                    </label>

                    <button type="submit" className="wide-btn blue-wide-btn" style={{ gridColumn: '1 / -1', marginTop: '0.35rem' }}>
                      Save Manual Log
                    </button>
                  </form>
                </div>
              )}
            </section>

            <section className="card history-section-card">
              <div className="history-card-header">
                <h2>Time Log History</h2>

                <div className="history-actions-group">
                  <button
                    type="button"
                    className="export-pdf-btn"
                    onClick={handleExportPDF}
                    disabled={exportingPdf}
                    title="Export official DTR PDF Report"
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="7 10 12 15 17 10" />
                      <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                    <span>{exportingPdf ? 'Exporting...' : 'Export PDF'}</span>
                  </button>
                </div>
              </div>

              {/* Interactive Toolbar: Range Mode Toggle + Session Type */}
              <div className="history-controls-top">
                <div className="range-mode-toggle" role="tablist" aria-label="Filter range mode">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={rangeMode === 'month'}
                    className={`range-mode-btn ${rangeMode === 'month' ? 'active' : ''}`}
                    onClick={() => { setRangeMode('month'); setCurrentPage(1); }}
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                      <line x1="16" y1="2" x2="16" y2="6" />
                      <line x1="8" y1="2" x2="8" y2="6" />
                      <line x1="3" y1="10" x2="21" y2="10" />
                    </svg>
                    <span>Month Range</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={rangeMode === 'date'}
                    className={`range-mode-btn ${rangeMode === 'date' ? 'active' : ''}`}
                    onClick={() => { setRangeMode('date'); setCurrentPage(1); }}
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                      <line x1="16" y1="2" x2="16" y2="6" />
                      <line x1="8" y1="2" x2="8" y2="6" />
                      <line x1="3" y1="10" x2="21" y2="10" />
                      <path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01" />
                    </svg>
                    <span>Date Range</span>
                  </button>
                </div>

                <div className="history-filter-field history-session-compact">
                  <div className="history-dropdown-wrapper">
                    <button
                      type="button"
                      className={`history-dropdown-trigger ${historySessionDropdownOpen ? 'open' : ''}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setHistorySessionDropdownOpen(v => !v);
                      }}
                    >
                      <span className="history-dropdown-selected">
                        {historyFilter === 'all'
                          ? 'All sessions'
                          : historyFilter === 'full'
                          ? 'Full day'
                          : historyFilter === 'half'
                          ? 'Half day'
                          : 'Official Business (24h)'}
                      </span>
                      <svg className={`history-chevron ${historySessionDropdownOpen ? 'rotated' : ''}`} width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="6 9 12 15 18 9" />
                      </svg>
                    </button>

                    {historySessionDropdownOpen && (
                      <div className="history-dropdown-menu">
                        <button
                          type="button"
                          className={`history-dropdown-option ${historyFilter === 'all' ? 'active' : ''}`}
                          onClick={() => {
                            setHistoryFilter('all');
                            setHistorySessionDropdownOpen(false);
                            setCurrentPage(1);
                          }}
                        >
                          <span className="history-option-check">
                            {historyFilter === 'all' ? '✓' : ''}
                          </span>
                          <span>All sessions</span>
                        </button>
                        <button
                          type="button"
                          className={`history-dropdown-option ${historyFilter === 'full' ? 'active' : ''}`}
                          onClick={() => {
                            setHistoryFilter('full');
                            setHistorySessionDropdownOpen(false);
                            setCurrentPage(1);
                          }}
                        >
                          <span className="history-option-check">
                            {historyFilter === 'full' ? '✓' : ''}
                          </span>
                          <span>Full day</span>
                        </button>
                        <button
                          type="button"
                          className={`history-dropdown-option ${historyFilter === 'half' ? 'active' : ''}`}
                          onClick={() => {
                            setHistoryFilter('half');
                            setHistorySessionDropdownOpen(false);
                            setCurrentPage(1);
                          }}
                        >
                          <span className="history-option-check">
                            {historyFilter === 'half' ? '✓' : ''}
                          </span>
                          <span>Half day</span>
                        </button>
                        <button
                          type="button"
                          className={`history-dropdown-option ${historyFilter === 'business' ? 'active' : ''}`}
                          onClick={() => {
                            setHistoryFilter('business');
                            setHistorySessionDropdownOpen(false);
                            setCurrentPage(1);
                          }}
                        >
                          <span className="history-option-check">
                            {historyFilter === 'business' ? '✓' : ''}
                          </span>
                          <span>Official Business (24h)</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Range Pickers: Month Range or Date Range */}
              {rangeMode === 'month' ? (
                <div className="history-range-grid">
                  <div className="history-range-card">
                    <div className="history-range-card-title">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                        <line x1="16" y1="2" x2="16" y2="6" />
                        <line x1="8" y1="2" x2="8" y2="6" />
                        <line x1="3" y1="10" x2="21" y2="10" />
                      </svg>
                      <span>From</span>
                    </div>
                    <div className="history-month-year-row">
                      <div>
                        <label>Month</label>
                        <select
                          className="history-range-select"
                          value={fromMonth}
                          onChange={e => { setFromMonth(Number(e.target.value)); setCurrentPage(1); }}
                        >
                          {MONTH_NAMES.map((m, idx) => (
                            <option key={m} value={idx}>{m}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label>Year</label>
                        <select
                          className="history-range-select"
                          value={fromYear}
                          onChange={e => { setFromYear(Number(e.target.value)); setCurrentPage(1); }}
                        >
                          {availableYears.map(y => (
                            <option key={y} value={y}>{y}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  <div className="history-range-card">
                    <div className="history-range-card-title">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                        <line x1="16" y1="2" x2="16" y2="6" />
                        <line x1="8" y1="2" x2="8" y2="6" />
                        <line x1="3" y1="10" x2="21" y2="10" />
                      </svg>
                      <span>To</span>
                    </div>
                    <div className="history-month-year-row">
                      <div>
                        <label>Month</label>
                        <select
                          className="history-range-select"
                          value={toMonth}
                          onChange={e => { setToMonth(Number(e.target.value)); setCurrentPage(1); }}
                        >
                          {MONTH_NAMES.map((m, idx) => (
                            <option key={m} value={idx}>{m}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label>Year</label>
                        <select
                          className="history-range-select"
                          value={toYear}
                          onChange={e => { setToYear(Number(e.target.value)); setCurrentPage(1); }}
                        >
                          {availableYears.map(y => (
                            <option key={y} value={y}>{y}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="history-range-grid">
                  <div className="history-range-card">
                    <div className="history-range-card-title">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                        <line x1="16" y1="2" x2="16" y2="6" />
                        <line x1="8" y1="2" x2="8" y2="6" />
                        <line x1="3" y1="10" x2="21" y2="10" />
                      </svg>
                      <span>Date From</span>
                    </div>
                    <input
                      type="date"
                      className="history-range-date-input"
                      value={dateFrom}
                      onClick={e => e.target.showPicker && e.target.showPicker()}
                      onChange={e => { setDateFrom(e.target.value); setCurrentPage(1); }}
                    />
                  </div>

                  <div className="history-range-card">
                    <div className="history-range-card-title">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                        <line x1="16" y1="2" x2="16" y2="6" />
                        <line x1="8" y1="2" x2="8" y2="6" />
                        <line x1="3" y1="10" x2="21" y2="10" />
                      </svg>
                      <span>Date To</span>
                    </div>
                    <input
                      type="date"
                      className="history-range-date-input"
                      value={dateTo}
                      onClick={e => e.target.showPicker && e.target.showPicker()}
                      onChange={e => { setDateTo(e.target.value); setCurrentPage(1); }}
                    />
                  </div>
                </div>
              )}

              {logsLoading && visibleLogs.length === 0 ? (
                <p className="empty-state">Loading time logs...</p>
              ) : (totalUserSessions === 0 && (summary?.totalSessions ?? 0) === 0 && totalLogsCount === 0) ? (
                <div className="empty-journey-state">
                  <div className="empty-journey-icon" aria-hidden="true">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="9" />
                      <polyline points="12 7 12 12 15.5 14" />
                    </svg>
                  </div>
                  <h3 className="empty-journey-title">Start your internship journey</h3>
                  <p className="empty-journey-desc">
                    You haven&apos;t recorded any internship hours yet. Add your first entry to start tracking your progress.
                  </p>
                  <button
                    type="button"
                    className="empty-journey-btn"
                    onClick={handleAddFirstEntry}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <line x1="12" y1="5" x2="12" y2="19" />
                      <line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                    <span>Add First Entry</span>
                  </button>
                </div>
              ) : visibleLogs.length === 0 ? (
                <p className="empty-state">No sessions match the selected filter criteria.</p>
              ) : (
                <>
                  <div className={`history-rows-list ${logsLoading ? 'history-rows-loading' : ''}`}>
                    {visibleLogs.map(log => {
                      const isOpen = expandedLogId === log.id
                      const isBusiness24h = isOfficialBusinessLog(log)
                      const isFullDay = !isBusiness24h && (log.deductLunchBreak || (log.sessionType && log.sessionType.toLowerCase().includes('full')))
                      const hoursFormatted = Number(log.hoursLogged || 0).toFixed(1)
                      const pillLabel = isBusiness24h
                        ? (log.sessionType || 'Official Business (24h)')
                        : (log.sessionType || (log.deductLunchBreak ? 'Full Day (-1h Lunch)' : 'Half Day (No Lunch)'))
                      const pillClass = isBusiness24h
                        ? 'pill-outline-amber'
                        : isFullDay
                        ? 'pill-outline-blue'
                        : 'pill-outline-green'

                      return (
                        <div
                          key={log.id}
                          className={`history-row-card ${isOpen ? 'expanded' : ''}`}
                        >
                          <button
                            type="button"
                            className="history-row-summary"
                            onClick={() => setExpandedLogId(isOpen ? null : log.id)}
                          >
                            <div className="history-row-left">
                              <span className="history-date">{formatDateShort(log.timeIn)}</span>
                              <span className={pillClass}>
                                {pillLabel}
                              </span>
                            </div>

                            <div className="history-row-right">
                              <span className="history-hrs">
                                <strong>{hoursFormatted}</strong> hrs
                              </span>
                              <span className={`circle-chevron ${isOpen ? 'rotated' : ''}`}>
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                                  <polyline points="6 9 12 15 18 9" />
                                </svg>
                              </span>
                            </div>
                          </button>

                          {isOpen && (
                            <div className="history-row-details">
                              {editingLogId === log.id ? (
                                <form className="edit-log-inline-form" onSubmit={e => handleUpdateLogSubmit(e, log)}>
                                  <div className="manual-form three-col-picker">
                                    <div>
                                      <label className="manual-field-label">
                                        <span>Date</span>
                                      </label>
                                      <input
                                        type="date"
                                        required
                                        value={editLogDate}
                                        onClick={e => e.target.showPicker && e.target.showPicker()}
                                        onChange={e => setEditLogDate(e.target.value)}
                                      />
                                    </div>
                                    <div>
                                      <label className="manual-field-label">
                                        <span>Time In</span>
                                      </label>
                                      <input
                                        type="time"
                                        required
                                        value={editLogStartTime}
                                        onClick={e => e.target.showPicker && e.target.showPicker()}
                                        onChange={e => setEditLogStartTime(e.target.value)}
                                      />
                                    </div>
                                    <div>
                                      <label className="manual-field-label">
                                        <span>Time Out</span>
                                        {editLogEndTime && editLogStartTime && (
                                          /official business|24h/i.test(editLogSessionType) && editLogEndTime === editLogStartTime ? (
                                            <span className="overnight-inline-note">+1d (24h)</span>
                                          ) : editLogEndTime < editLogStartTime ? (
                                            <span className="overnight-inline-note">+1d overnight</span>
                                          ) : null
                                        )}
                                      </label>
                                      <input
                                        type="time"
                                        required
                                        value={editLogEndTime}
                                        onClick={e => e.target.showPicker && e.target.showPicker()}
                                        onChange={e => setEditLogEndTime(e.target.value)}
                                      />
                                    </div>
                                  </div>

                                  <div className="edit-log-options-row">
                                    <select
                                      className="session-select-input"
                                      value={editLogSessionType}
                                      onChange={e => {
                                        const val = e.target.value
                                        setEditLogSessionType(val)
                                        if (/official business|24h/i.test(val)) {
                                          setEditLogDeductLunch(false)
                                          setEditLogEndTime(editLogStartTime)
                                        } else {
                                          setEditLogDeductLunch(val === 'Full Day (-1h Lunch)')
                                        }
                                      }}
                                    >
                                      <option value="Full Day (-1h Lunch)">Full Day (-1h Lunch)</option>
                                      <option value="Full Day (No Lunch)">Full Day (No Lunch)</option>
                                      <option value="Half Day (AM - No Lunch)">Half Day (AM - No Lunch)</option>
                                      <option value="Half Day (PM - No Lunch)">Half Day (PM - No Lunch)</option>
                                      <option value="Official Business (24h)">Official Business (24h)</option>
                                      <option value="Morning (AM)">Morning (AM)</option>
                                      <option value="Afternoon (PM)">Afternoon (PM)</option>
                                    </select>

                                    <label className="checkbox-row">
                                      <input
                                        type="checkbox"
                                        checked={editLogDeductLunch}
                                        onChange={e => setEditLogDeductLunch(e.target.checked)}
                                      />
                                      <span>Deduct 1h unpaid lunch</span>
                                    </label>
                                  </div>

                                  <div className="log-action-buttons-right">
                                    <button
                                      type="button"
                                      className="cancel-inline-btn"
                                      onClick={() => setEditingLogId(null)}
                                    >
                                      Cancel
                                    </button>
                                    <button type="submit" className="save-inline-btn">
                                      Save Changes
                                    </button>
                                  </div>
                                </form>
                              ) : (
                                <div className="detail-grid">
                                  {log.amTimeOut && log.pmTimeIn ? (
                                    <>
                                      <div>
                                        <span className="detail-lbl">Morning (AM):</span>{' '}
                                        <strong>{new Date(log.timeIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} – {new Date(log.amTimeOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</strong>
                                      </div>
                                      <div>
                                        <span className="detail-lbl">Afternoon (PM):</span>{' '}
                                        <strong>{new Date(log.pmTimeIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} – {log.timeOut ? new Date(log.timeOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'In progress...'}</strong>
                                      </div>
                                      <div>
                                        <span className="detail-lbl">Lunch Break:</span>{' '}
                                        <span>{new Date(log.amTimeOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} to {new Date(log.pmTimeIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} (Unpaid)</span>
                                      </div>
                                    </>
                                  ) : (
                                    <>
                                      <div>
                                        <span className="detail-lbl">Time In:</span>{' '}
                                        <strong>{new Date(log.timeIn).toLocaleTimeString()}</strong>
                                      </div>
                                      <div>
                                        <span className="detail-lbl">Time Out:</span>{' '}
                                        <strong>
                                          {log.timeOut
                                            ? `${new Date(log.timeOut).toLocaleTimeString()}${isOvernightShift(log) ? ' (+1d)' : ''}`
                                            : 'In progress...'}
                                        </strong>
                                      </div>
                                      <div>
                                        <span className="detail-lbl">Lunch Break:</span>{' '}
                                        <span>
                                          {log.deductLunchBreak
                                            ? 'Auto-deducted 1h unpaid lunch'
                                            : isBusiness24h
                                            ? 'None (Official Business)'
                                            : isFullDay
                                            ? 'No lunch deduction'
                                            : 'No lunch deduction (Half Day)'}
                                        </span>
                                      </div>
                                    </>
                                  )}
                                  <div className="log-action-buttons-right">
                                    <button
                                      type="button"
                                      className="edit-inline-btn"
                                      onClick={() => startEditLog(log)}
                                    >
                                      Edit Log
                                    </button>
                                    <button
                                      type="button"
                                      className="delete-inline-btn"
                                      onClick={() => setLogToDelete(log)}
                                    >
                                      Delete Log
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>

                  {/* PAGINATION CONTROLS (10 PER PAGE) */}
                  {totalPages > 1 && (
                    <div className="pagination-bar">
                      <span className="pagination-info">
                        Showing {startIndex + 1}–{Math.min(startIndex + visibleLogs.length, totalLogsCount)} of {totalLogsCount} sessions
                      </span>
                      <div className="pagination-buttons">
                        <button
                          type="button"
                          className="page-btn"
                          disabled={safePage === 1}
                          onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                        >
                          ‹ Prev
                        </button>
                        {Array.from({ length: totalPages }, (_, i) => i + 1).map(pageNum => (
                          <button
                            key={pageNum}
                            type="button"
                            className={`page-btn ${safePage === pageNum ? 'active' : ''}`}
                            onClick={() => setCurrentPage(pageNum)}
                          >
                            {pageNum}
                          </button>
                        ))}
                        <button
                          type="button"
                          className="page-btn"
                          disabled={safePage === totalPages}
                          onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                        >
                          Next ›
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </section>
          </div>
        )}

        {/* ==========================================
            TAB 2: PROFILE VIEW
            ========================================== */}
        {activeNav === 'profile' && (
          <div key="profile" className="tab-page-transition subpage-container">
            <h1 className="subpage-title">My Profile</h1>

            <div className="card profile-hero-card">
              <div className="profile-hero-left">
                <div className="avatar-circle">
                  {user.profilePicture ? (
                    <img
                      src={user.profilePicture}
                      alt={displayFullName}
                      className="avatar-img"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <span role="img" aria-label="Developer Avatar" className="avatar-emoji">👨‍💻</span>
                  )}
                </div>
                <div className="profile-identity">
                  <h2>{displayFullName}</h2>
                  <span className="username-pill">{displayHandle}</span>
                  <div className="profile-email-row">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect width="20" height="16" x="2" y="4" rx="2" />
                      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                    </svg>
                    <span>{displayEmail}</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                className="edit-profile-btn"
                onClick={() => setIsEditingProfile(v => !v)}
              >
                {isEditingProfile ? 'Cancel' : 'Edit Profile'}
              </button>
            </div>

            {isEditingProfile && (
              <form className="card edit-profile-card" onSubmit={handleSaveProfile}>
                <h3>Edit Profile Details</h3>
                <div className="manual-form" style={{ marginTop: '0.75rem' }}>
                  <div>
                    <label>Full Name</label>
                    <input
                      type="text"
                      required
                      value={editFullName}
                      onChange={e => setEditFullName(e.target.value)}
                    />
                  </div>
                  <div>
                    <label>Email Address</label>
                    <input
                      type="email"
                      required
                      value={editEmail}
                      onChange={e => setEditEmail(e.target.value)}
                    />
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <label>Target Internship Hours Requirement</label>
                    <input
                      type="number"
                      required
                      value={editTargetHours}
                      onChange={e => setEditTargetHours(e.target.value)}
                    />
                  </div>
                  <div>
                    <label>Company Start Time (Hours count from)</label>
                    <input
                      type="time"
                      required
                      value={editWorkStart}
                      onClick={e => e.target.showPicker && e.target.showPicker()}
                      onChange={e => setEditWorkStart(e.target.value)}
                    />
                  </div>
                  <div>
                    <label>Company End Time</label>
                    <input
                      type="time"
                      required
                      value={editWorkEnd}
                      onClick={e => e.target.showPicker && e.target.showPicker()}
                      onChange={e => setEditWorkEnd(e.target.value)}
                    />
                  </div>
                </div>
                <button type="submit" className="edit-profile-btn" style={{ marginTop: '1rem' }}>
                  Save Changes
                </button>
              </form>
            )}

            <div className="profile-info-grid">
              <div className="card profile-stat-card">
                <div className="profile-stat-icon green-icon-box">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10" />
                    <polyline points="12 6 12 12 16 14" />
                  </svg>
                </div>
                <div>
                  <div className="profile-stat-label">TARGET REQUIREMENT</div>
                  <div className="profile-stat-value">{goalHrs} Hours</div>
                </div>
              </div>

              <div className="card profile-stat-card">
                <div className="profile-stat-icon blue-icon-box">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
                    <line x1="16" x2="16" y1="2" y2="6" />
                    <line x1="8" x2="8" y1="2" y2="6" />
                    <line x1="3" x2="21" y1="10" y2="10" />
                  </svg>
                </div>
                <div>
                  <div className="profile-stat-label">COMPANY WORKING HOURS</div>
                  <div className="profile-stat-value">{user.workStartTime || '08:00'} – {user.workEndTime || '17:00'}</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==========================================
            TAB 3: SETTINGS VIEW
            ========================================== */}
        {activeNav === 'settings' && (
          <div key="settings" className="tab-page-transition subpage-container">
            <h1 className="subpage-title" style={{ marginBottom: '0.25rem' }}>Settings</h1>
            <p className="subpage-subtitle">Manage your account security and preferences.</p>

            {/* CHANGE PASSWORD PANEL */}
            <div className="card settings-panel">
              <div className="settings-panel-header">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                <span>CHANGE PASSWORD</span>
              </div>

              <form className="settings-panel-body" onSubmit={handleChangePassword}>
                <div>
                  <label style={{ marginTop: 0 }}>Current Password</label>
                  <input
                    type="password"
                    className="settings-input"
                    value={currentPassword}
                    onChange={e => setCurrentPassword(e.target.value)}
                    placeholder="••••••••"
                  />
                </div>

                <div className="settings-two-col">
                  <div>
                    <label>New Password</label>
                    <input
                      type="password"
                      className="settings-input"
                      value={newPassword}
                      onChange={e => setNewPassword(e.target.value)}
                      placeholder="••••••••"
                    />
                  </div>
                  <div>
                    <label>Confirm New Password</label>
                    <input
                      type="password"
                      className="settings-input"
                      value={confirmNewPassword}
                      onChange={e => setConfirmNewPassword(e.target.value)}
                      placeholder="••••••••"
                    />
                  </div>
                </div>

                <button type="submit" className="update-password-btn">
                  Update Password
                </button>
              </form>
            </div>

            {/* SYSTEM PREFERENCES PANEL */}
            <div className="card settings-panel">
              <div className="settings-panel-header">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
                </svg>
                <span>SYSTEM PREFERENCES</span>
              </div>

              <div className="settings-pref-list">
                <div className="settings-pref-row">
                  <div>
                    <div className="pref-title">Dark Mode</div>
                    <div className="pref-desc">Use the dark theme across the application</div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={darkMode}
                    className={`ios-switch ${darkMode ? 'on' : ''}`}
                    onClick={() => setDarkMode(v => !v)}
                  >
                    <span className="ios-switch-thumb" />
                  </button>
                </div>
              </div>
            </div>

            <div className="settings-logout-divider">
              <button type="button" className="danger-logout-btn" onClick={handleLogout}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" x2="9" y1="12" y2="12" />
                </svg>
                <span>Log Out of Account</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* DELETE CONFIRMATION WARNING MODAL */}
      {logToDelete && (
        <div className="modal-backdrop" onClick={() => !deletingLog && setLogToDelete(null)}>
          <div className="delete-warning-modal" onClick={e => e.stopPropagation()}>
            <div className="delete-warning-header">
              <div className="warning-icon-badge">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
              </div>
              <div>
                <h3 className="delete-warning-title">Delete Time Log Session?</h3>
                <span className="delete-warning-subtitle">Permanent action — cannot be undone</span>
              </div>
            </div>

            <div className="delete-warning-body">
              <p>
                Are you sure you want to permanently delete the time log for{' '}
                <strong>{formatDateShort(logToDelete.timeIn)}</strong> ({Number(logToDelete.hoursLogged || 0).toFixed(1)} hrs)?
              </p>
              <div className="delete-warning-box">
                <span className="warning-note">⚠️ Warning:</span> Logged hours ({Number(logToDelete.hoursLogged || 0).toFixed(1)} hrs) will be deducted from your total progress and internship completion targets.
              </div>
            </div>

            <div className="delete-warning-actions">
              <button
                type="button"
                className="cancel-btn-modal"
                onClick={() => setLogToDelete(null)}
                disabled={deletingLog}
              >
                Cancel
              </button>
              <button
                type="button"
                className="confirm-delete-btn"
                onClick={confirmDeleteLog}
                disabled={deletingLog}
              >
                {deletingLog ? 'Deleting...' : 'Yes, Delete Session'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
