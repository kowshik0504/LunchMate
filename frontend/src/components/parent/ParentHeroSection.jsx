import React from 'react';
import {
  Sparkles, User, ShieldCheck, Calendar, Clock, School, Compass, ExternalLink,
  ArrowRight, Bell, Navigation, Utensils, CheckCircle2, Home, Zap, BarChart3
} from 'lucide-react';
import { ParentHeroVisual } from '../ParentHeroVisual';
import { isParentProfileEnrolled } from '../../utils/enrollmentHelpers';
import { GRADE_OPTIONS, SECTION_OPTIONS } from './parentConstants';

const TAB_ITEMS = [
  { id: 'orders', label: 'Live Tracking & Active Lunch', icon: Navigation, color: '#F97316', hasLiveDot: true },
  { id: 'emergency', label: 'Emergency Lunch Request', icon: Zap, color: '#EA580C' },
  { id: 'subscription', label: 'Subscription Plans', icon: Sparkles, color: '#10B981' },
  { id: 'reports', label: 'Monthly Reports', icon: BarChart3, color: '#8B5CF6' },
  { id: 'parent-details', label: 'Parent Details & Pickup Hub', icon: Home, color: '#0D9488' },
];

/**
 * Top greeting hero, verified student profile card, quick Food Ready / Holiday toggle bar,
 * and dashboard tab navigation pills.
 */
export const ParentHeroSection = ({
  darkMode,
  parentProfile,
  hasActiveSubscription,
  activeOrder,
  activeTab,
  setActiveTab,
  setIsTrackingActive,
  setShowTour,
  setEditSchoolForm,
  setShowSchoolModal,
  openLogin,
  handleQuickFoodReady,
  holidayPauseConfig,
  handleToggleHolidayPause,
  hubVillage,
}) => (
  <>
    <div className="lm-hero-grid" style={{ marginBottom: 'clamp(32px, 5vw, 60px)', marginTop: 16 }}>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
          <div className="section-badge reveal" style={{ margin: 0 }}>
            Parent Portal
          </div>
          <button
            type="button"
            onClick={() => setShowTour(true)}
            className="card-lift"
            style={{
              background: darkMode ? 'rgba(249,115,22,0.15)' : '#FFF7ED',
              border: '1.5px solid rgba(249,115,22,0.4)',
              color: '#F97316',
              borderRadius: 20,
              padding: '5px 14px',
              fontSize: '0.78rem',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              boxShadow: '0 2px 8px rgba(249,115,22,0.15)',
            }}
          >
            <Sparkles size={13} />
            <span>Platform Tour &amp; Guide</span>
          </button>
        </div>

        <h1 className="reveal reveal-delay-1" style={{ fontSize: '3.6rem', marginBottom: 16, lineHeight: 1.05 }}>
          Welcome back,<br />
          <span className="grad-saffron italic-serif">{parentProfile?.parentName || 'Parent'}.</span>
        </h1>

        <div
          id="student-school-record-card"
          className="reveal reveal-delay-2"
          style={{
            maxWidth: 520,
            marginBottom: 24,
            background: darkMode
              ? 'linear-gradient(145deg, rgba(26, 18, 12, 0.88) 0%, rgba(15, 10, 6, 0.95) 100%)'
              : 'linear-gradient(145deg, rgba(255, 255, 255, 0.95) 0%, rgba(255, 247, 237, 0.88) 100%)',
            border: darkMode ? '1.5px solid rgba(249, 115, 22, 0.35)' : '1.5px solid rgba(249, 115, 22, 0.45)',
            borderRadius: 22,
            padding: '20px 22px 18px',
            boxShadow: darkMode
              ? '0 16px 44px rgba(0,0,0,0.45), inset 0 1px 1px rgba(255,255,255,0.15)'
              : '0 12px 36px rgba(234, 88, 12, 0.12), inset 0 1px 2px #FFFFFF',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            borderBottom: darkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(0,0,0,0.06)',
            paddingBottom: 12,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{
                width: 44,
                height: 44,
                borderRadius: 14,
                background: 'linear-gradient(135deg, #F97316 0%, #EA580C 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#FFF',
                boxShadow: '0 6px 18px rgba(249,115,22,0.4)',
                flexShrink: 0,
              }}>
                <User size={22} strokeWidth={2.6} />
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '1.25rem', fontWeight: 900, color: darkMode ? '#FEFEFE' : '#0F172A', letterSpacing: '-0.01em' }}>
                    {parentProfile?.studentName || 'Not Enrolled'}
                  </span>
                  <span style={{
                    background: 'rgba(249,115,22,0.14)',
                    border: '1px solid rgba(249,115,22,0.35)',
                    color: '#F97316',
                    fontSize: '0.74rem',
                    fontWeight: 900,
                    padding: '2px 8px',
                    borderRadius: 8,
                    letterSpacing: '0.04em',
                  }}>
                    {parentProfile?.studentClass || 'Not Set'}
                  </span>
                </div>
                <div style={{ fontSize: '0.72rem', color: darkMode ? 'rgba(255,255,255,0.5)' : '#64748B', marginTop: 2 }}>
                  Registered Child &amp; Daily Lunch Recipient
                </div>
              </div>
            </div>

            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              background: 'rgba(16,185,129,0.12)',
              border: '1.5px solid rgba(16,185,129,0.35)',
              padding: '4px 10px',
              borderRadius: 20,
              color: '#10B981',
              fontSize: '0.68rem',
              fontWeight: 900,
              letterSpacing: '0.05em',
              boxShadow: '0 2px 8px rgba(16,185,129,0.15)',
            }}>
              <ShieldCheck size={13} strokeWidth={2.8} />
              <span>PERMANENT RECORD</span>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
            <div style={{
              background: darkMode ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.75)',
              border: darkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(0,0,0,0.06)',
              borderRadius: 12,
              padding: '10px 12px',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
            }}>
              <div style={{ width: 32, height: 32, borderRadius: 10, background: 'rgba(249,115,22,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#F97316', flexShrink: 0 }}>
                <Calendar size={16} strokeWidth={2.4} />
              </div>
              <div>
                <div style={{ fontSize: '0.64rem', color: darkMode ? 'rgba(255,255,255,0.5)' : '#64748B', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  Date of Birth (DOB)
                </div>
                <div style={{ fontSize: '0.86rem', fontWeight: 800, color: darkMode ? '#FFF' : '#0F172A', fontFamily: 'monospace', letterSpacing: '0.04em' }}>
                  {parentProfile?.studentDob || 'Not Provided'}
                </div>
              </div>
            </div>

            <div style={{
              background: darkMode ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.75)',
              border: darkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(0,0,0,0.06)',
              borderRadius: 12,
              padding: '10px 12px',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
            }}>
              <div style={{ width: 32, height: 32, borderRadius: 10, background: 'rgba(234,88,12,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#EA580C', flexShrink: 0 }}>
                <Clock size={16} strokeWidth={2.4} />
              </div>
              <div>
                <div style={{ fontSize: '0.64rem', color: darkMode ? 'rgba(255,255,255,0.5)' : '#64748B', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  Delivery Bell Window
                </div>
                <div style={{ fontSize: '0.88rem', fontWeight: 900, color: '#F97316' }}>
                  {parentProfile?.lunchTime || '12:30 PM'}
                </div>
              </div>
            </div>

            <div style={{
              gridColumn: '1 / -1',
              background: darkMode ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.75)',
              border: darkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(0,0,0,0.06)',
              borderRadius: 12,
              padding: '11px 14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 8,
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
                <div style={{ width: 34, height: 34, borderRadius: 10, background: 'rgba(13,148,136,0.14)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#0D9488', flexShrink: 0 }}>
                  <School size={17} strokeWidth={2.4} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '0.64rem', color: darkMode ? 'rgba(255,255,255,0.5)' : '#64748B', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    School Campus Destination
                  </div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 800, color: darkMode ? '#FFF' : '#0F172A', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {parentProfile?.schoolName || 'Partner School'}
                  </div>
                </div>
              </div>

              <a
                href={parentProfile?.schoolMapsLink || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent((parentProfile?.schoolName || 'School') + ', Tamil Nadu')}`}
                target="_blank"
                rel="noreferrer"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: '0.74rem',
                  fontWeight: 800,
                  color: '#0D9488',
                  background: 'rgba(13,148,136,0.12)',
                  border: '1.5px solid rgba(13,148,136,0.3)',
                  padding: '5px 11px',
                  borderRadius: 10,
                  textDecoration: 'none',
                  transition: 'all 0.2s ease',
                  boxShadow: '0 2px 8px rgba(13,148,136,0.12)',
                }}
              >
                <Compass size={13} strokeWidth={2.5} />
                <span>Gate GPS Map</span>
                <ExternalLink size={11} strokeWidth={2.5} />
              </a>
            </div>

            <div style={{
              gridColumn: '1 / -1',
              background: darkMode ? 'rgba(16,185,129,0.06)' : 'rgba(16,185,129,0.08)',
              border: '1px solid rgba(16,185,129,0.25)',
              borderRadius: 12,
              padding: '10px 14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 8,
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                <div style={{ width: 28, height: 28, borderRadius: 8, background: 'rgba(16,185,129,0.18)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#10B981', flexShrink: 0 }}>
                  <Sparkles size={14} strokeWidth={2.4} />
                </div>
                <div>
                  <div style={{ fontSize: '0.64rem', color: darkMode ? 'rgba(255,255,255,0.5)' : '#64748B', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    Active Subscription Pass
                  </div>
                  <div style={{ fontSize: '0.84rem', fontWeight: 900, color: '#10B981' }}>
                    {parentProfile?.subscriptionPlan || 'No Active Pass'}
                  </div>
                </div>
              </div>
              <span style={{
                fontSize: '0.66rem',
                fontWeight: 800,
                color: hasActiveSubscription ? '#10B981' : '#F59E0B',
                background: hasActiveSubscription ? 'rgba(16,185,129,0.15)' : 'rgba(245,158,11,0.15)',
                padding: '2px 8px',
                borderRadius: 6,
              }}>
                {hasActiveSubscription ? '✓ 100% COVERED' : 'SELECT A PASS'}
              </span>
            </div>
          </div>

          {!isParentProfileEnrolled(parentProfile) && (
            <button
              type="button"
              data-testid="complete-enrollment-btn"
              onClick={() => openLogin('parent')}
              style={{
                width: '100%',
                background: 'linear-gradient(135deg, #F97316 0%, #EA580C 100%)',
                border: 'none',
                borderRadius: 14,
                padding: '12px 16px',
                color: '#FFFFFF',
                fontSize: '0.84rem',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                boxShadow: '0 8px 22px rgba(249, 115, 22, 0.35)',
                marginTop: 4,
              }}
            >
              <span>📝 Complete Child, Mobile &amp; School Enrollment</span>
              <ArrowRight size={16} />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              const currentClass = parentProfile?.studentClass || '';
              const parts = currentClass.split('-');
              const grade = parts[0] || 'Class 6';
              const sec = parts[1] || 'A';
              setEditSchoolForm({
                studentGrade: GRADE_OPTIONS.includes(grade) ? grade : 'Class 6',
                studentSection: SECTION_OPTIONS.includes(sec) ? sec : 'Other / Custom',
                customSection: SECTION_OPTIONS.includes(sec) ? '' : sec,
                schoolName: parentProfile?.schoolName || '',
                lunchTime: parentProfile?.lunchTime || '12:30 PM',
              });
              setShowSchoolModal(true);
            }}
            style={{
              background: darkMode
                ? 'linear-gradient(135deg, rgba(249, 115, 22, 0.22) 0%, rgba(234, 88, 12, 0.12) 100%)'
                : 'linear-gradient(135deg, #FFF7ED 0%, #FFFFFF 100%)',
              border: darkMode ? '1.5px solid rgba(249, 115, 22, 0.45)' : '1.5px solid rgba(249, 115, 22, 0.55)',
              borderRadius: 14,
              padding: '11px 18px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              cursor: 'pointer',
              boxShadow: darkMode
                ? '0 6px 20px rgba(249, 115, 22, 0.22), inset 0 1px 1px rgba(255, 255, 255, 0.2)'
                : '0 4px 16px rgba(234, 88, 12, 0.12), inset 0 1px 1px #FFFFFF',
              backdropFilter: 'blur(10px)',
              WebkitBackdropFilter: 'blur(10px)',
              transition: 'all 0.25s cubic-bezier(0.34, 1.56, 0.64, 1)',
              marginTop: 4,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{
                width: 28,
                height: 28,
                borderRadius: 8,
                background: 'linear-gradient(135deg, #F97316 0%, #EA580C 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#FFFFFF',
                boxShadow: '0 2px 8px rgba(249, 115, 22, 0.4)',
                flexShrink: 0,
              }}>
                <School size={14} strokeWidth={2.4} />
              </div>
              <span style={{ color: darkMode ? '#FEFEFE' : '#1A120B', fontSize: '0.84rem', fontWeight: 800, fontFamily: 'var(--font-ui)', letterSpacing: '0.01em' }}>
                School Transfer / Update Class
              </span>
            </div>
            <div style={{
              background: 'linear-gradient(135deg, #F97316, #EA580C)',
              color: '#FFFFFF',
              fontSize: '0.72rem',
              fontWeight: 900,
              padding: '4px 12px',
              borderRadius: 8,
              letterSpacing: '0.04em',
              boxShadow: '0 2px 8px rgba(249,115,22,0.3)',
              display: 'flex',
              alignItems: 'center',
              gap: 4,
            }}>
              <span>EDIT</span>
              <ArrowRight size={12} strokeWidth={3} />
            </div>
          </button>
        </div>

        <div id="hero-food-ready-row" className="reveal reveal-delay-3" style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center' }}>
          {activeOrder ? (
            <button
              className="btn-primary"
              onClick={() => {
                setIsTrackingActive(true);
                setActiveTab('orders');
              }}
              style={{
                background: activeOrder.status === 'Arrived at Pickup' ? '#10B981' : '#EA580C',
                boxShadow: '0 4px 16px rgba(234,88,12,0.4)',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
              title="View active delivery status"
            >
              {activeOrder.status === 'Notified to Driver' ? (
                <>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#FFF', animation: 'ping 1.2s infinite', display: 'inline-block' }} />
                  <span>Notified to Driver...</span>
                </>
              ) : activeOrder.status === 'Arrived at Pickup' ? (
                <>
                  <Bell size={18} />
                  <span>Driver Arrived! (OTP: {activeOrder.pickupOtp})</span>
                </>
              ) : activeOrder.status === 'Driver Assigned' || activeOrder.status === 'Driver Nearing' ? (
                <>
                  <Navigation size={18} />
                  <span>Driver Assigned: En Route</span>
                </>
              ) : (
                <>
                  <Navigation size={18} />
                  <span>En Route to School</span>
                </>
              )}
              <ArrowRight size={17} />
            </button>
          ) : (
            <button className="btn-primary" onClick={handleQuickFoodReady} title="Summon verified driver for pickup">
              <Utensils size={18} /> Food Ready <ArrowRight size={17} />
            </button>
          )}

          <div
            id="hero-holiday-pause-toggle"
            style={{
              background: holidayPauseConfig.enabled
                ? (darkMode ? 'rgba(234,88,12,0.18)' : '#FFF7ED')
                : (darkMode ? 'rgba(255,255,255,0.06)' : '#F8FAFC'),
              border: holidayPauseConfig.enabled ? '1.5px solid #EA580C' : (darkMode ? '1px solid rgba(255,255,255,0.12)' : '1px solid #CBD5E1'),
              borderRadius: 14,
              padding: '7px 14px',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              boxShadow: holidayPauseConfig.enabled ? '0 4px 14px rgba(234,88,12,0.18)' : 'var(--shadow-sm)',
              transition: 'all 0.2s ease',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Calendar size={16} color={holidayPauseConfig.enabled ? '#EA580C' : 'var(--text-muted)'} />
              <div>
                <div style={{ fontSize: '0.82rem', fontWeight: 800, color: holidayPauseConfig.enabled ? '#EA580C' : 'var(--text-heading)' }}>
                  {holidayPauseConfig.enabled ? holidayPauseConfig.holidayName : 'Holiday Auto-Pause'}
                </div>
                <div style={{ fontSize: '0.70rem', color: 'var(--text-muted)' }}>
                  {holidayPauseConfig.enabled ? `${holidayPauseConfig.days} Days • Rollover Active` : 'Pause tomorrow, weekend, or custom'}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleToggleHolidayPause}
              className="card-lift"
              style={{
                width: 48,
                height: 26,
                borderRadius: 99,
                background: holidayPauseConfig.enabled ? '#EA580C' : (darkMode ? 'rgba(255,255,255,0.2)' : '#CBD5E1'),
                border: 'none',
                cursor: 'pointer',
                position: 'relative',
                padding: 2,
                transition: 'all 0.25s ease',
              }}
              title={holidayPauseConfig.enabled ? 'Click to resume deliveries' : 'Click to pause for holidays'}
            >
              <div style={{
                width: 22,
                height: 22,
                borderRadius: '50%',
                background: '#FFFFFF',
                transform: holidayPauseConfig.enabled ? 'translateX(22px)' : 'translateX(0)',
                transition: 'all 0.25s cubic-bezier(0.34, 1.56, 0.64, 1)',
                boxShadow: '0 2px 4px rgba(0,0,0,0.25)',
              }} />
            </button>
          </div>
        </div>

        <div className="reveal reveal-delay-4" style={{ marginTop: 24, display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            background: 'rgba(13,148,136,0.12)',
            color: '#0D9488',
            border: '1.5px solid rgba(13,148,136,0.3)',
            fontSize: '0.72rem',
            padding: '5px 12px',
            borderRadius: 99,
            fontWeight: 800,
            letterSpacing: '0.06em',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
          }}>
            <CheckCircle2 size={13} color="#0D9488" strokeWidth={2.8} />
            <span>MOBILE VERIFIED</span>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('parent-details')}
            style={{
              background: darkMode ? 'rgba(249,115,22,0.12)' : '#FFF7ED',
              color: '#F97316',
              border: '1.5px solid rgba(249,115,22,0.35)',
              fontSize: '0.74rem',
              padding: '5px 14px',
              borderRadius: 99,
              fontWeight: 800,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              transition: 'all 0.2s ease',
              boxShadow: '0 2px 8px rgba(249,115,22,0.1)',
            }}
            title="View & Edit Verified Parent Details & Doorstep Pickup Address"
          >
            <Home size={13} color="#F97316" strokeWidth={2.4} />
            <span>Pickup Hub:</span>
            <span style={{ textDecoration: 'underline', color: darkMode ? '#FFF' : '#0F172A' }}>
              {hubVillage || parentProfile?.addressDetails?.areaVillage || 'Add Pickup Address'}{parentProfile?.distanceKm ? ` (${parentProfile.distanceKm} km)` : ''}
            </span>
            <ArrowRight size={12} strokeWidth={2.6} />
          </button>
        </div>
      </div>

      <div className="reveal-scale">
        <ParentHeroVisual />
      </div>
    </div>

    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginBottom: 30 }}>
      {TAB_ITEMS.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            style={{
              background: isActive
                ? (darkMode ? 'linear-gradient(135deg, #F97316 0%, #EA580C 100%)' : '#1A120B')
                : (darkMode ? 'rgba(255, 255, 255, 0.04)' : '#FFFFFF'),
              border: isActive
                ? (darkMode ? '1.5px solid #F97316' : '1.5px solid #1A120B')
                : (darkMode ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid rgba(0,0,0,0.08)'),
              color: isActive ? '#FFFFFF' : (darkMode ? 'rgba(255,255,255,0.7)' : '#475569'),
              padding: '10px 20px',
              borderRadius: 18,
              fontSize: '0.88rem',
              fontFamily: 'var(--font-ui)',
              fontWeight: isActive ? 800 : 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 9,
              whiteSpace: 'nowrap',
              transition: 'all 0.2s cubic-bezier(0.34, 1.56, 0.64, 1)',
              transform: isActive ? 'translateY(-2px)' : 'translateY(0)',
              boxShadow: isActive
                ? (darkMode ? '0 8px 24px rgba(249, 115, 22, 0.4), inset 0 1px 1px rgba(255,255,255,0.3)' : '0 8px 24px rgba(26,18,11,0.25), inset 0 1px 1px #FFFFFF')
                : (darkMode ? 'none' : '0 2px 8px rgba(0,0,0,0.04)'),
            }}
          >
            <div style={{
              width: 24,
              height: 24,
              borderRadius: 8,
              background: isActive
                ? (darkMode ? 'rgba(255,255,255,0.2)' : 'rgba(249,115,22,0.25)')
                : (darkMode ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)'),
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: isActive ? '#FFFFFF' : tab.color,
              transition: 'all 0.25s ease',
              flexShrink: 0,
            }}>
              <Icon size={14} strokeWidth={2.4} />
            </div>
            <span>{tab.label}</span>
            {tab.hasLiveDot && (
              <span style={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                background: '#10B981',
                boxShadow: '0 0 8px #10B981',
                display: 'inline-block',
                animation: 'pulse 1.8s infinite',
              }} />
            )}
          </button>
        );
      })}
    </div>
  </>
);
