import { useState, useEffect } from 'react'

export default function LandingPage({ onNavigate }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const currentYear = new Date().getFullYear()

  useEffect(() => {
    if (!mobileMenuOpen) return
    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [mobileMenuOpen])

  function handleNavClick(e, path) {
    if (!onNavigate) return
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
    e.preventDefault()
    setMobileMenuOpen(false)
    onNavigate(path)
  }

  function handleFeaturesClick(e) {
    setMobileMenuOpen(false)
    if (typeof document === 'undefined') return
    const target = document.getElementById('features')
    if (target) {
      e.preventDefault()
      const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
      target.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' })
    }
  }

  return (
    <div className="landing-page">
      {/* NAVIGATION BAR */}
      <header className="landing-header">
        <div className="landing-container landing-nav-inner">
          <a
            href="/"
            className="landing-brand"
            onClick={e => handleNavClick(e, '/')}
            aria-label="Internship Hours Tracker home"
          >
            <img
              src="/brand-icon.png"
              alt="Internship Hours Tracker logo"
              width="34"
              height="34"
              className="landing-brand-icon"
            />
            <span className="landing-brand-name">Internship Hours Tracker</span>
          </a>

          <nav className="landing-nav-desktop" aria-label="Primary navigation">
            <a
              href="#features"
              className="landing-nav-link"
              onClick={handleFeaturesClick}
            >
              Features
            </a>
            <a
              href="/login"
              className="landing-nav-signin"
              onClick={e => handleNavClick(e, '/login')}
            >
              Sign In
            </a>
            <a
              href="/register"
              className="landing-btn landing-btn-primary landing-btn-nav"
              onClick={e => handleNavClick(e, '/register')}
            >
              Get Started
            </a>
          </nav>

          <button
            type="button"
            className="landing-mobile-toggle"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="landing-mobile-nav"
            onClick={() => setMobileMenuOpen(v => !v)}
          >
            {mobileMenuOpen ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="4" y1="7" x2="20" y2="7" />
                <line x1="4" y1="12" x2="20" y2="12" />
                <line x1="4" y1="17" x2="20" y2="17" />
              </svg>
            )}
          </button>
        </div>

        {/* RESPONSIVE MOBILE NAVIGATION */}
        <nav
          id="landing-mobile-nav"
          className={`landing-nav-mobile ${mobileMenuOpen ? 'open' : ''}`}
          aria-label="Mobile navigation"
        >
          <div className="landing-nav-mobile-inner">
            <a
              href="#features"
              className="landing-mobile-link"
              onClick={handleFeaturesClick}
            >
              Features
            </a>
            <div className="landing-mobile-actions">
              <a
                href="/login"
                className="landing-btn landing-btn-secondary landing-btn-block"
                onClick={e => handleNavClick(e, '/login')}
              >
                Sign In
              </a>
              <a
                href="/register"
                className="landing-btn landing-btn-primary landing-btn-block"
                onClick={e => handleNavClick(e, '/register')}
              >
                Get Started
              </a>
            </div>
          </div>
        </nav>
      </header>

      <main>
        {/* HERO SECTION */}
        <section className="landing-hero" aria-labelledby="hero-heading">
          <div className="landing-container landing-hero-inner">
            <div className="landing-pill-badge landing-reveal landing-reveal-1">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                <path d="M6 12v5c0 1.66 2.69 3 6 3s6-1.34 6-3v-5" />
              </svg>
              <span>Designed for interns and OJT students</span>
            </div>

            <h1 id="hero-heading" className="landing-hero-title landing-reveal landing-reveal-2">
              Focus on your internship.
              <span className="landing-hero-accent">We&apos;ll help you track the hours.</span>
            </h1>

            <p className="landing-hero-description landing-reveal landing-reveal-3">
              A simpler way to record your internship hours, organize your daily records, and stay on track toward completing your training requirements.
            </p>

            <div className="landing-hero-ctas landing-reveal landing-reveal-4">
              <a
                href="/register"
                className="landing-btn landing-btn-primary landing-btn-lg"
                onClick={e => handleNavClick(e, '/register')}
              >
                <span>Get Started</span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              </a>
              <a
                href="/login"
                className="landing-btn landing-btn-secondary landing-btn-lg"
                onClick={e => handleNavClick(e, '/login')}
              >
                Sign In
              </a>
            </div>

            <p className="landing-privacy-statement landing-reveal landing-reveal-4">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                <polyline points="9 12 11 14 15 10" />
              </svg>
              <span>Your personal internship records stay private to your account.</span>
            </p>
          </div>
        </section>

        {/* FEATURES SECTION */}
        <section id="features" className="landing-features" aria-labelledby="features-heading">
          <div className="landing-container">
            <div className="landing-section-header">
              <p className="landing-section-eyebrow">SIMPLIFY YOUR INTERNSHIP</p>
              <h2 id="features-heading" className="landing-section-title">
                Less paperwork. More progress.
              </h2>
              <p className="landing-section-subtitle">
                Everything you need to manage your daily internship and OJT attendance records.
              </p>
            </div>

            <div className="landing-features-grid">
              <article className="landing-feature-card">
                <div className="landing-feature-icon" aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="9" />
                    <polyline points="12 7 12 12 15.5 14" />
                  </svg>
                </div>
                <h3 className="landing-feature-title">Track Your Hours</h3>
                <p className="landing-feature-desc">
                  Record your daily internship hours in one place.
                </p>
              </article>

              <article className="landing-feature-card">
                <div className="landing-feature-icon" aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
                    <polyline points="16 7 22 7 22 13" />
                  </svg>
                </div>
                <h3 className="landing-feature-title">Monitor Your Progress</h3>
                <p className="landing-feature-desc">
                  Stay informed about your internship training requirements.
                </p>
              </article>

              <article className="landing-feature-card">
                <div className="landing-feature-icon" aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                    <line x1="16" y1="2" x2="16" y2="6" />
                    <line x1="8" y1="2" x2="8" y2="6" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                    <line x1="8" y1="14" x2="16" y2="14" />
                    <line x1="8" y1="18" x2="13" y2="18" />
                  </svg>
                </div>
                <h3 className="landing-feature-title">Stay Organized</h3>
                <p className="landing-feature-desc">
                  Keep your daily internship records organized and accessible.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* FINAL CALL-TO-ACTION SECTION */}
        <section className="landing-final-cta" aria-labelledby="final-cta-heading">
          <div className="landing-container landing-final-cta-inner">
            <h2 id="final-cta-heading" className="landing-final-cta-title">
              Make every internship hour count.
            </h2>
            <p className="landing-final-cta-desc">
              Start organizing your internship journey today.
            </p>
            <div className="landing-final-cta-action">
              <a
                href="/register"
                className="landing-btn landing-btn-primary landing-btn-lg"
                onClick={e => handleNavClick(e, '/register')}
              >
                <span>Create an Account</span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="landing-footer">
        <div className="landing-container landing-footer-inner">
          <div className="landing-footer-brand">
            <img
              src="/brand-icon.png"
              alt=""
              width="22"
              height="22"
              className="landing-footer-icon"
              aria-hidden="true"
            />
            <span>&copy; {currentYear} Internship Hours Tracker</span>
          </div>

          <nav className="landing-footer-links" aria-label="Footer navigation">
            <a href="#features" onClick={handleFeaturesClick}>Features</a>
            <a href="/login" onClick={e => handleNavClick(e, '/login')}>Sign In</a>
            <a href="/register" onClick={e => handleNavClick(e, '/register')}>Get Started</a>
          </nav>
        </div>
      </footer>
    </div>
  )
}

