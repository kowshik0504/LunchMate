import React, { useState, useEffect, useRef } from 'react';
import { useAppState } from '../context/AppStateContext';
import {
  Bot, MapPin, Home, User, LogOut, Sun, Moon,
  CreditCard, Wallet, History, FileText, Bike,
  ShieldCheck, BarChart3, Sparkles, Sliders, Menu, X,
  Bell, CheckCircle2, CalendarOff, CheckCheck, GraduationCap
} from 'lucide-react';
import logoIcon from '../assets/logo_icon.jpg';
import { WhyLunchMateModal } from './WhyLunchMateModal';

export const Navbar = ({ onOpenAIChat }) => {
  const {
    darkMode,
    toggleDarkMode,
    activeRole,
    setActiveRole,
    openLogin,
    logout,
    showWhyModal,
    openWhyModal,
    closeWhyModal,
    notifications = [],
    unreadNotificationCount = 0,
    markNotificationRead,
    markAllNotificationsRead,
    dailyAttendancePrompt,
    respondDailyAttendance,
  } = useAppState();

  const [scrolled, setScrolled] = useState(false);
  const [activeLink, setActiveLink] = useState('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [attendanceBannerDismissed, setAttendanceBannerDismissed] = useState(false);
  const [bgAnimEnabled, setBgAnimEnabled] = useState(() => {
    try {
      const saved = localStorage.getItem('lm-bg-anim');
      return saved === null ? true : saved === 'on';
    } catch {
      return true;
    }
  });
  const notifContainerRef = useRef(null);

  useEffect(() => {
    try {
      document.documentElement.setAttribute('data-bg-anim', bgAnimEnabled ? 'on' : 'off');
      localStorage.setItem('lm-bg-anim', bgAnimEnabled ? 'on' : 'off');
    } catch {
      // ignore
    }
  }, [bgAnimEnabled]);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 20);

      if (activeRole === 'landing') {
        const sections = ['home', 'workflow', 'features', 'pricing', 'start'];
        let current = 'home';
        for (const section of sections) {
          const el = document.getElementById(section);
          if (el) {
            const rect = el.getBoundingClientRect();
            if (rect.top <= window.innerHeight / 3) {
              current = section;
            }
          }
        }
        setActiveLink(current);
      }
    };
    window.addEventListener('scroll', onScroll);
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, [activeRole]);

  // Synchronize Navbar active link with hash in Parent/Driver/Admin roles
  useEffect(() => {
    const syncActiveHash = () => {
      if (activeRole === 'parent') {
        const rawHash = window.location.hash ? window.location.hash.replace('#', '') : '';
        const validParentTabs = ['orders', 'emergency', 'subscription', 'payments', 'reports', 'parent-details'];
        const currentHash = validParentTabs.includes(rawHash) ? rawHash : 'orders';
        setActiveLink(currentHash);
      } else if (activeRole === 'driver') {
        const rawHash = window.location.hash ? window.location.hash.replace('#', '') : '';
        const validDriverTabs = ['home', 'earnings', 'history'];
        const currentHash = validDriverTabs.includes(rawHash) ? rawHash : 'home';
        setActiveLink(currentHash);
      } else if (activeRole === 'admin') {
        const rawHash = window.location.hash ? window.location.hash.replace('#', '') : '';
        const validAdminTabs = ['verification', 'schoolApprovals', 'orders', 'support', 'finances'];
        const currentHash = validAdminTabs.includes(rawHash) ? rawHash : 'verification';
        setActiveLink(currentHash);
      }
    };

    syncActiveHash();
    window.addEventListener('hashchange', syncActiveHash);
    return () => window.removeEventListener('hashchange', syncActiveHash);
  }, [activeRole]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setMobileMenuOpen(false);
      }
    };
    const handleOutsideClick = (e) => {
      if (notifContainerRef.current && !notifContainerRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleOutsideClick);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, []);

  const roleNotifications = notifications.filter(
    (n) => n.targetRole === 'all' || n.targetRole === activeRole
  );
  const pendingAttendanceAction =
    activeRole === 'parent' && dailyAttendancePrompt && !dailyAttendancePrompt.responded;
  const totalBadgeCount = unreadNotificationCount + (pendingAttendanceAction ? 1 : 0);

  const handleAttendanceAction = (choice) => {
    respondDailyAttendance(choice);
    setAttendanceBannerDismissed(true);
    if (choice === 'leave') {
      setNotifOpen(false);
      setActiveLink('subscription');
      window.location.hash = 'subscription';
      window.dispatchEvent(new Event('hashchange'));
    }
  };

  let navLinks = [];
  if (activeRole === 'landing') {
    navLinks = [
      { id: 'home',       icon: <Home size={15} />,        label: 'Home',               shortLabel: 'Home' },
      { id: 'workflow',   icon: <Sliders size={15} />,     label: 'Simple Workflow',    shortLabel: 'Workflow' },
      { id: 'features',   icon: <ShieldCheck size={15} />, label: 'Platform Features',  shortLabel: 'Features' },
      { id: 'pricing',    icon: <CreditCard size={15} />,  label: 'Subscription Plans', shortLabel: 'Plans' },
      { id: 'start',      icon: <Sparkles size={15} />,    label: 'Start Today',        shortLabel: 'Start' },
    ];
  } else if (activeRole === 'parent') {
    navLinks = [
      { id: 'orders',         icon: <Home size={15} />,       label: 'Dashboard',          shortLabel: 'Home' },
      { id: 'emergency',      icon: <MapPin size={15} />,     label: 'Emergency Delivery', shortLabel: 'Emergency' },
      { id: 'subscription',   icon: <CreditCard size={15} />, label: 'Subscription',      shortLabel: 'Plans' },
      { id: 'payments',       icon: <Wallet size={15} />,     label: 'Payments',          shortLabel: 'Pay' },
      { id: 'reports',        icon: <FileText size={15} />,   label: 'History',           shortLabel: 'History' },
      { id: 'parent-details', icon: <User size={15} />,       label: 'Parent Details',     shortLabel: 'Profile' },
    ];
  } else if (activeRole === 'driver') {
    navLinks = [
      { id: 'home',        icon: <Home size={15} />,            label: 'Route Dashboard', shortLabel: 'Routes' },
      { id: 'earnings',    icon: <Wallet size={15} />,          label: 'Earnings',        shortLabel: 'Earnings' },
      { id: 'history',     icon: <History size={15} />,         label: 'History',         shortLabel: 'History' },
    ];
  } else if (activeRole === 'admin') {
    navLinks = [
      { id: 'verification',    icon: <ShieldCheck size={15} />,   label: 'Verification',    shortLabel: 'Verify' },
      { id: 'schoolApprovals', icon: <GraduationCap size={15} />, label: 'Schools',         shortLabel: 'Schools' },
      { id: 'orders',          icon: <Bike size={15} />,          label: 'Live Tracking',   shortLabel: 'Live' },
      { id: 'support',         icon: <Bot size={15} />,           label: 'Support Center',  shortLabel: 'Support' },
      { id: 'finances',        icon: <BarChart3 size={15} />,     label: 'Finances',        shortLabel: 'Finances' },
    ];
  }

  const handleNav = (id) => {
    setActiveLink(id);
    setMobileMenuOpen(false);
    if (activeRole === 'landing') {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    } else {
      window.location.hash = id;
      window.dispatchEvent(new Event('hashchange'));
      if (id === 'orders' || id === 'home' || id === 'verification') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        setTimeout(() => {
          const panel = document.getElementById('lm-tab-panel');
          if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
          else window.scrollTo({ top: 0, behavior: 'smooth' });
        }, 80);
      }
    }
  };

  return (
    <>
    <header className="lm-header">
      <div 
        className={`lm-nav-pill ${scrolled ? 'scrolled' : ''}`}
        style={{
          background: darkMode
            ? 'rgba(12, 15, 26, 0.72)'
            : 'rgba(255, 255, 255, 0.82)',
          border: darkMode
            ? '1px solid rgba(255, 255, 255, 0.12)'
            : '1.5px solid rgba(255, 255, 255, 0.88)',
          boxShadow: darkMode
            ? '0 16px 40px rgba(0,0,0,0.6), inset 0 1px 1px rgba(255,255,255,0.1)'
            : scrolled 
              ? '0 16px 40px rgba(0,0,0,0.08), inset 0 1px 2px rgba(255,255,255,0.9)' 
              : '0 8px 24px rgba(0,0,0,0.04), inset 0 1px 1px rgba(255,255,255,0.8)',
        }}
      >

        {/* ── Brand / Logo ── */}
        <button
          type="button"
          className="lm-nav-brand"
          aria-label="LunchMate Home"
          onClick={() => { window.location.hash = ''; setActiveRole('landing'); setActiveLink('home'); }}
          style={{ background: 'transparent', border: 'none', padding: 0, textAlign: 'left' }}
        >
          <div className="lm-nav-logo-box">
            <img
              src={logoIcon}
              alt="LunchMate Icon"
              style={{ width: '100%', height: '100%', objectFit: 'contain', borderRadius: 8 }}
            />
          </div>
          <span
            className="lm-nav-title"
            style={{ color: darkMode ? '#F0EBE3' : '#1A120B' }}
          >
            Lunch<span style={{ color: '#F97316' }}>Mate</span>
          </span>
        </button>

        {/* ── Nav Links (Fluid & Zoom Adaptive) ── */}
        <nav className="lm-nav-links">
          {navLinks.map(link => {
            const isActive = activeLink === link.id;
            return (
              <button
                key={link.id}
                onClick={() => handleNav(link.id)}
                className="lm-nav-btn"
                style={{
                  background: isActive ? (darkMode ? 'rgba(249,115,22,0.18)' : 'rgba(249,115,22,0.12)') : 'transparent',
                  border: isActive ? `1px solid ${darkMode ? 'rgba(249,115,22,0.45)' : 'rgba(249,115,22,0.35)'}` : '1px solid transparent',
                  color: isActive ? '#F97316' : (darkMode ? 'rgba(255,255,255,0.8)' : 'rgba(26,18,11,0.72)'),
                  boxShadow: isActive ? (darkMode ? '0 4px 12px rgba(249,115,22,0.2)' : '0 4px 12px rgba(249,115,22,0.12)') : 'none',
                }}
                onMouseEnter={e => {
                  if (!isActive) {
                    e.currentTarget.style.background = darkMode ? 'rgba(255,255,255,0.07)' : 'rgba(26,18,11,0.05)';
                    e.currentTarget.style.color = darkMode ? '#F0EBE3' : '#1A120B';
                  }
                }}
                onMouseLeave={e => {
                  if (!isActive) {
                    e.currentTarget.style.background = 'transparent';
                    e.currentTarget.style.color = darkMode ? 'rgba(176,168,160,0.8)' : 'rgba(74,63,53,0.7)';
                  }
                }}
              >
                {link.icon} 
                <span className="lm-nav-full-label">{link.label}</span>
                <span className="lm-nav-short-label">{link.shortLabel}</span>
              </button>
            );
          })}
        </nav>

        {/* ── Right side Actions ── */}
        <div className="lm-nav-right">

          {/* Why LunchMate? Modal Trigger */}
          <div className="lm-why-btn-container">
            <button
              type="button"
              onClick={openWhyModal}
              className="lm-nav-action-btn"
              style={{
                background: darkMode ? 'rgba(249,115,22,0.14)' : 'rgba(249,115,22,0.08)',
                border: darkMode ? '1.5px solid rgba(249,115,22,0.35)' : '1.5px solid rgba(249,115,22,0.3)',
                color: '#F97316',
                fontWeight: 800,
              }}
              onMouseEnter={e => { e.currentTarget.style.background = 'rgba(249,115,22,0.22)'; }}
              onMouseLeave={e => { e.currentTarget.style.background = darkMode ? 'rgba(249,115,22,0.14)' : 'rgba(249,115,22,0.08)'; }}
              title="Learn Why Parents & Schools Trust LunchMate"
            >
              <Sparkles size={14} color="#F97316" />
              <span className="lm-why-full">Why LunchMate?</span>
              <span className="lm-why-short">Why?</span>
            </button>
          </div>

          {/* Portal Switcher / Sign In */}
          {activeRole === 'landing' ? (
            <button
              onClick={() => openLogin('parent')}
              className="lm-nav-action-btn"
              style={{
                background: darkMode ? 'rgba(249,115,22,0.18)' : 'rgba(249,115,22,0.12)',
                border: darkMode ? '1.5px solid rgba(249,115,22,0.38)' : '1.5px solid rgba(249,115,22,0.3)',
                boxShadow: darkMode ? '0 4px 12px rgba(249,115,22,0.18)' : '0 4px 12px rgba(249,115,22,0.1), inset 0 1px 1px rgba(255,255,255,0.7)',
                color: '#F97316',
              }}
              onMouseEnter={e => { e.currentTarget.style.background = '#F97316'; e.currentTarget.style.color = '#fff'; }}
              onMouseLeave={e => { e.currentTarget.style.background = 'rgba(249,115,22,0.12)'; e.currentTarget.style.color = '#F97316'; }}
            >
              <User size={14} /> Sign In
            </button>
          ) : (
            <div className="lm-role-group">
              <div className="lm-role-pill" style={{
                background: activeRole === 'parent' 
                  ? (darkMode ? 'linear-gradient(135deg, rgba(249,115,22,0.18) 0%, rgba(234,88,12,0.10) 100%)' : 'linear-gradient(135deg, #FFF7ED 0%, #FFFFFF 100%)')
                  : activeRole === 'driver' 
                    ? (darkMode ? 'linear-gradient(135deg, rgba(13,148,136,0.18) 0%, rgba(15,118,110,0.10) 100%)' : 'linear-gradient(135deg, #F0FDFA 0%, #FFFFFF 100%)')
                    : (darkMode ? 'linear-gradient(135deg, rgba(217,119,6,0.18) 0%, rgba(180,83,9,0.10) 100%)' : 'linear-gradient(135deg, #FEF3C7 0%, #FFFFFF 100%)'),
                color: activeRole === 'parent' ? '#F97316' : activeRole === 'driver' ? '#0D9488' : '#D97706',
                border: activeRole === 'parent' 
                  ? '1.5px solid rgba(249,115,22,0.45)' 
                  : activeRole === 'driver' 
                    ? '1.5px solid rgba(13,148,136,0.45)' 
                    : '1.5px solid rgba(217,119,6,0.45)',
                boxShadow: darkMode 
                  ? '0 4px 16px rgba(0,0,0,0.3), inset 0 1px 1px rgba(255,255,255,0.15)' 
                  : '0 4px 14px rgba(0,0,0,0.06), inset 0 1px 1px #FFFFFF',
              }}>
                {activeRole === 'parent' && (
                  <>
                    <div className="lm-role-icon-box" style={{
                      background: 'linear-gradient(135deg, #F97316 0%, #EA580C 100%)',
                    }}>
                      <User size={11} strokeWidth={2.8} />
                    </div>
                    <span className="lm-role-badge-full">Parent Portal</span>
                    <span className="lm-role-badge-short">Parent</span>
                    <span className="lm-role-status-dot" />
                  </>
                )}
                {activeRole === 'driver' && (
                  <>
                    <div className="lm-role-icon-box" style={{
                      background: 'linear-gradient(135deg, #0D9488 0%, #0F766E 100%)',
                    }}>
                      <Bike size={11} strokeWidth={2.6} />
                    </div>
                    <span className="lm-role-badge-full">Driver Portal</span>
                    <span className="lm-role-badge-short">Driver</span>
                    <span className="lm-role-status-dot" />
                  </>
                )}
                {activeRole === 'admin' && (
                  <>
                    <div className="lm-role-icon-box" style={{
                      background: 'linear-gradient(135deg, #D97706 0%, #B45309 100%)',
                    }}>
                      <ShieldCheck size={11} strokeWidth={2.6} />
                    </div>
                    <span className="lm-role-badge-full">Admin Master</span>
                    <span className="lm-role-badge-short">Admin</span>
                    <span className="lm-role-status-dot" />
                  </>
                )}
              </div>
              <button
                onClick={logout}
                className="lm-nav-exit-btn"
                style={{
                  background: 'rgba(239,68,68,0.08)',
                  border: '1px solid rgba(239,68,68,0.25)',
                  color: '#EF4444',
                }}
                onMouseEnter={e => { e.currentTarget.style.background = '#EF4444'; e.currentTarget.style.color = '#fff'; }}
                onMouseLeave={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.08)'; e.currentTarget.style.color = '#EF4444'; }}
                aria-label="Exit portal"
                title="Exit portal"
              >
                <LogOut size={12} /> <span className="lm-exit-label">Exit</span>
              </button>
            </div>
          )}

          {/* ── Notification Bell & Attendance Bar (Authenticated Portals) ── */}
          {activeRole !== 'landing' && (
            <div ref={notifContainerRef} style={{ position: 'relative' }}>
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                className="lm-nav-icon-btn"
                aria-label={`Notifications${totalBadgeCount > 0 ? ` (${totalBadgeCount} unread)` : ''}`}
                aria-expanded={notifOpen}
                aria-haspopup="true"
                title="Notifications & Daily Attendance Check"
                style={{
                  position: 'relative',
                  background: darkMode ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.72)',
                  border: notifOpen
                    ? '1.5px solid #F97316'
                    : darkMode
                      ? '1.5px solid rgba(255,255,255,0.16)'
                      : '1.5px solid rgba(0,0,0,0.09)',
                  color: darkMode ? '#F0EBE3' : '#1A120B',
                }}
              >
                <Bell size={16} />
                {totalBadgeCount > 0 && (
                  <span
                    className="lm-notif-badge"
                    aria-hidden="true"
                  >
                    {totalBadgeCount > 9 ? '9+' : totalBadgeCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div
                  role="region"
                  aria-label="Notifications"
                  className="lm-notif-popover"
                  style={{
                    background: darkMode ? '#111622' : '#FFFFFF',
                    border: darkMode ? '1px solid rgba(255,255,255,0.14)' : '1px solid rgba(0,0,0,0.1)',
                    color: darkMode ? '#F0EBE3' : '#1A120B',
                  }}
                >
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingBottom: 10,
                    marginBottom: 10,
                    borderBottom: darkMode ? '1px solid rgba(255,255,255,0.1)' : '1px solid rgba(0,0,0,0.08)',
                  }}>
                    <span style={{ fontWeight: 800, fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Bell size={14} color="#F97316" /> Live Alerts ({roleNotifications.length})
                    </span>
                    {unreadNotificationCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: '#0D9488',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        <CheckCheck size={13} /> Mark all read
                      </button>
                    )}
                  </div>

                  {activeRole === 'parent' && dailyAttendancePrompt && (
                    <div
                      style={{
                        background: darkMode ? 'rgba(249,115,22,0.12)' : '#FFF7ED',
                        border: '1px solid rgba(249,115,22,0.35)',
                        borderRadius: 12,
                        padding: '10px 12px',
                        marginBottom: 10,
                      }}
                    >
                      <div style={{ fontWeight: 800, fontSize: '0.78rem', color: '#F97316', marginBottom: 4 }}>
                        Evening School Attendance Check
                      </div>
                      <div style={{ fontSize: '0.82rem', fontWeight: 700, lineHeight: 1.4 }}>
                        {dailyAttendancePrompt.promptText}
                      </div>
                      <div style={{ fontSize: '0.72rem', opacity: 0.78, marginTop: 3 }}>
                        {dailyAttendancePrompt.cutoffNote}
                      </div>
                      {!dailyAttendancePrompt.responded && !dailyAttendancePrompt.cutoffPassed && (
                        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                          <button
                            type="button"
                            onClick={() => handleAttendanceAction('going')}
                            style={{
                              flex: 1,
                              background: '#059669',
                              color: '#FFFFFF',
                              border: 'none',
                              borderRadius: 8,
                              padding: '6px 10px',
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 4,
                            }}
                          >
                            <CheckCircle2 size={13} /> Yes, Going
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAttendanceAction('leave')}
                            style={{
                              flex: 1,
                              background: darkMode ? 'rgba(245,158,11,0.18)' : '#FEF3C7',
                              color: darkMode ? '#FBBF24' : '#B45309',
                              border: '1px solid rgba(245,158,11,0.4)',
                              borderRadius: 8,
                              padding: '6px 10px',
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 4,
                            }}
                          >
                            <CalendarOff size={13} /> Apply Leave →
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {roleNotifications.length === 0 ? (
                    <div style={{ padding: '14px 8px', textAlign: 'center', fontSize: '0.8rem', opacity: 0.65 }}>
                      No alerts right now. Live OTP, off-route safety, and route updates appear here.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 260, overflowY: 'auto' }}>
                      {roleNotifications.slice(0, 12).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            markNotificationRead(n.id);
                            if (n.actionHref && n.actionHref.startsWith('#')) {
                              const nextTab = n.actionHref.slice(1);
                              setActiveLink(nextTab);
                              window.location.hash = nextTab;
                              window.dispatchEvent(new Event('hashchange'));
                              setNotifOpen(false);
                            }
                          }}
                          style={{
                            width: '100%',
                            textAlign: 'left',
                            padding: '8px 10px',
                            borderRadius: 10,
                            border: 'none',
                            cursor: 'pointer',
                            background: n.read
                              ? 'transparent'
                              : darkMode
                                ? 'rgba(13,148,136,0.14)'
                                : '#F0FDFA',
                            color: 'inherit',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                            <span style={{ fontWeight: 700, fontSize: '0.78rem' }}>{n.title}</span>
                            {!n.read && (
                              <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#F97316', flexShrink: 0 }} />
                            )}
                          </div>
                          <div style={{ fontSize: '0.74rem', opacity: 0.78, marginTop: 2, lineHeight: 1.35 }}>
                            {n.message}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ── Background Aurora Animation Toggle ── */}
          <button
            type="button"
            onClick={() => setBgAnimEnabled((v) => !v)}
            aria-label={bgAnimEnabled ? 'Pause background animation' : 'Enable background animation'}
            title={bgAnimEnabled ? 'Background Animation: On (Click to pause)' : 'Background Animation: Off (Click to enable)'}
            className="lm-nav-icon-btn"
            style={{
              background: bgAnimEnabled
                ? (darkMode ? 'rgba(13,148,136,0.2)' : 'rgba(13,148,136,0.12)')
                : (darkMode ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.65)'),
              border: bgAnimEnabled
                ? '1.5px solid rgba(13,148,136,0.45)'
                : (darkMode ? '1.5px solid rgba(255,255,255,0.14)' : '1.5px solid rgba(0,0,0,0.08)'),
              color: bgAnimEnabled ? '#0D9488' : 'var(--text-muted)',
            }}
          >
            <Sparkles size={15} />
          </button>

          {/* ── Dark / Light Mode Toggle ── */}
          <button
            type="button"
            onClick={toggleDarkMode}
            aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="lm-nav-icon-btn"
            style={{
              background: darkMode
                ? 'rgba(249,115,22,0.15)'
                : 'rgba(255, 255, 255, 0.65)',
              border: darkMode
                ? '1.5px solid rgba(249,115,22,0.3)'
                : '1.5px solid rgba(255, 255, 255, 0.9)',
              color: darkMode ? '#F97316' : '#0D9488',
            }}
          >
            {darkMode ? <Sun size={16} /> : <Moon size={16} />}
          </button>

          {/* AI Help button */}
          <button
            onClick={onOpenAIChat}
            className="lm-nav-action-btn"
            style={{
              background: 'linear-gradient(135deg, #0D9488, #115E59)',
              border: '1px solid rgba(255,255,255,0.2)',
              color: 'white',
              boxShadow: '0 4px 14px rgba(13,148,136,0.35)',
            }}
            aria-label="AI Help"
            title="AI Help"
          >
            <Bot size={15} /> <span>AI<span className="lm-ai-help-suffix"> Help</span></span>
          </button>

          {/* Mobile hamburger toggle (shows only on narrow screens / high zoom) */}
          <button
            type="button"
            className="lm-hamburger-btn"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            style={{ color: darkMode ? '#FFFFFF' : '#1A120B' }}
            aria-label="Toggle Menu"
            aria-expanded={mobileMenuOpen}
            title="Toggle Menu"
          >
            {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>

        {/* Mobile Dropdown Drawer */}
        {mobileMenuOpen && (
          <div 
            className="lm-mobile-drawer"
            style={{
              background: darkMode ? 'rgba(12, 15, 26, 0.96)' : 'rgba(255, 255, 255, 0.96)',
              border: darkMode ? '1px solid rgba(255, 255, 255, 0.15)' : '1px solid rgba(0, 0, 0, 0.1)',
            }}
          >
            {navLinks.map(link => {
              const isActive = activeLink === link.id;
              return (
                <button
                  key={link.id}
                  onClick={() => handleNav(link.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '10px 14px',
                    borderRadius: 12,
                    border: 'none',
                    background: isActive ? 'rgba(249,115,22,0.15)' : 'transparent',
                    color: isActive ? '#F97316' : (darkMode ? '#F0EBE3' : '#1A120B'),
                    fontWeight: isActive ? 700 : 500,
                    fontSize: '0.9rem',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  {link.icon} {link.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => { setMobileMenuOpen(false); openWhyModal(); }}
              className="lm-mobile-why-btn"
              style={{
                padding: '10px 14px',
                borderRadius: 12,
                border: '1px solid rgba(249,115,22,0.28)',
                background: darkMode ? 'rgba(249,115,22,0.12)' : 'rgba(249,115,22,0.08)',
                color: '#F97316',
                fontWeight: 700,
                fontSize: '0.9rem',
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <Sparkles size={15} /> Why LunchMate?
            </button>
          </div>
        )}

      </div>

      {activeRole === 'parent' &&
        dailyAttendancePrompt &&
        dailyAttendancePrompt.isEveningWindow &&
        !dailyAttendancePrompt.responded &&
        !dailyAttendancePrompt.cutoffPassed &&
        !attendanceBannerDismissed && (
          <div
            role="status"
            className="lm-attendance-strip"
            style={{
              background: darkMode ? 'rgba(17, 22, 34, 0.94)' : 'rgba(255, 247, 237, 0.96)',
              border: '1px solid rgba(249,115,22,0.4)',
              color: darkMode ? '#F0EBE3' : '#1A120B',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: '0.8rem', fontWeight: 600 }}>
              <Bell size={14} color="#F97316" />
              <span>{dailyAttendancePrompt.promptText}</span>
              <span style={{ opacity: 0.72, fontSize: '0.74rem' }}>(9:00 PM leave cutoff)</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button
                type="button"
                onClick={() => handleAttendanceAction('going')}
                style={{
                  background: '#059669',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: 8,
                  padding: '5px 10px',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Yes, Going
              </button>
              <button
                type="button"
                onClick={() => handleAttendanceAction('leave')}
                style={{
                  background: '#F97316',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: 8,
                  padding: '5px 10px',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Apply Leave →
              </button>
              <button
                type="button"
                aria-label="Dismiss evening attendance reminder"
                onClick={() => setAttendanceBannerDismissed(true)}
                style={{ background: 'transparent', border: 'none', color: 'inherit', cursor: 'pointer', padding: 4 }}
              >
                <X size={14} />
              </button>
            </div>
          </div>
        )}
    </header>

    <WhyLunchMateModal
      isOpen={showWhyModal}
      onClose={closeWhyModal}
      onExplorePlans={() => {
        if (activeRole === 'landing') {
          openLogin('parent');
        } else {
          window.location.hash = 'subscription';
        }
      }}
    />
    </>
  );
};
