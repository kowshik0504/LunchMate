import React, { useState } from 'react';
import { Calendar, School, ArrowRight, Clock, Navigation, Utensils, ShieldCheck, Star, Phone, AlertTriangle } from 'lucide-react';
import { DeliveryProcedureLifecycle } from '../DeliveryProcedureLifecycle';

/**
 * Live orders & tracking view: holiday auto-pause banner, live 5-step rider tracker
 * or standby dispatch panel, plus Student/School and Security Shield sidebar cards.
 */
export const ParentOrdersTab = ({
  darkMode,
  parentProfile,
  holidayPauseConfig,
  setShowHolidayModal,
  handleToggleHolidayPause,
  activeOrder,
  hasActiveSubscription,
  pendingCharge,
  setActiveTab,
  setShowTour,
  targetSchoolCoords,
  autoDistance,
  selectedSchool,
  updateOrderStatus,
  setIsTrackingActive,
  showToast,
  handleQuickFoodReady,
  pendingRatingOrder,
  submitDailyDriverRating,
}) => {
  const [ratingStars, setRatingStars] = useState(5);
  const [ratingFeedback, setRatingFeedback] = useState('');
  const [postTrialChoice, setPostTrialChoice] = useState('continue');

  const trialDay = Math.min(7, Math.max(1, Number(parentProfile?.trialDay) || 1));
  const isRouteConfirmed = Boolean(parentProfile?.routeConfirmedByDriver && parentProfile?.assignedDriverName);
  const isUsingBackup = Boolean(parentProfile?.isUsingBackupDriver && parentProfile?.backupDriver);
  const activeDriverName = isUsingBackup
    ? parentProfile.backupDriver.name
    : (parentProfile?.assignedDriverName || activeOrder?.driverName || '');
  const activeDriverPhone = isUsingBackup
    ? parentProfile.backupDriver.phone
    : (parentProfile?.assignedDriverPhone || activeOrder?.driverPhone || '');
  const activeDriverVehicle = isUsingBackup
    ? parentProfile.backupDriver.vehicle
    : (parentProfile?.assignedDriverVehicle || activeOrder?.driverVehicle || '');

  const handleRatingSubmit = (e) => {
    e.preventDefault();
    if (!pendingRatingOrder || typeof submitDailyDriverRating !== 'function') return;
    submitDailyDriverRating({
      orderId: pendingRatingOrder.id,
      driverId: pendingRatingOrder.driverId || parentProfile?.assignedDriverId,
      rating: ratingStars,
      feedback: ratingFeedback.trim(),
      postTrialDecision: trialDay >= 7 ? postTrialChoice : undefined,
    });
    setRatingFeedback('');
  };
  const studentRows = [
    {
      emoji: '👦',
      label: 'Student Name',
      value: parentProfile?.studentName || 'Not Enrolled',
      labelColor: darkMode ? '#93C5FD' : '#2563EB',
      iconBg: darkMode ? 'rgba(59,130,246,0.15)' : '#EFF6FF',
      borderClr: darkMode ? 'rgba(59,130,246,0.25)' : 'rgba(59,130,246,0.2)',
      valColor: darkMode ? '#F8FAFC' : '#0F172A',
    },
    {
      emoji: '🏫',
      label: 'School Destination',
      value: parentProfile?.schoolName || 'Not Set',
      labelColor: darkMode ? '#6EE7B7' : '#059669',
      iconBg: darkMode ? 'rgba(16,185,129,0.15)' : '#ECFDF5',
      borderClr: darkMode ? 'rgba(16,185,129,0.25)' : 'rgba(16,185,129,0.2)',
      valColor: darkMode ? '#F8FAFC' : '#0F172A',
    },
    {
      emoji: '📚',
      label: 'Class & Roll No',
      value: `${parentProfile?.studentClass || 'Not Set'}${parentProfile?.rollNo ? ` • Roll No: ${parentProfile.rollNo}` : ''}`,
      labelColor: darkMode ? '#D8B4FE' : '#7C3AED',
      iconBg: darkMode ? 'rgba(168,85,247,0.15)' : '#FAF5FF',
      borderClr: darkMode ? 'rgba(168,85,247,0.25)' : 'rgba(168,85,247,0.2)',
      valColor: darkMode ? '#F8FAFC' : '#0F172A',
    },
    {
      emoji: '🕐',
      label: 'Target Lunch Time',
      value: `${parentProfile?.lunchTime || '12:30 PM'} sharp`,
      labelColor: darkMode ? '#FDBA74' : '#EA580C',
      iconBg: darkMode ? 'rgba(249,115,22,0.18)' : '#FFF7ED',
      borderClr: darkMode ? 'rgba(249,115,22,0.35)' : 'rgba(249,115,22,0.3)',
      valColor: '#EA580C',
      badge: '🔥 Hot Serve',
    },
    {
      emoji: '🚪',
      label: 'Gate / Reception',
      value: parentProfile?.receptionGate || 'School Gate / Reception Desk',
      labelColor: darkMode ? '#F472B6' : '#E11D48',
      iconBg: darkMode ? 'rgba(244,63,94,0.15)' : '#FFF1F2',
      borderClr: darkMode ? 'rgba(244,63,94,0.25)' : 'rgba(244,63,94,0.2)',
      valColor: darkMode ? '#F8FAFC' : '#0F172A',
    },
  ];

  const securityRows = [
    {
      emoji: '🔑',
      title: 'Double OTP Handshake',
      desc: 'Pickup OTP at home + Gate delivery OTP',
      badge: '2FA SECURED',
      badgeBg: darkMode ? 'rgba(249,115,22,0.2)' : '#FFF7ED',
      badgeColor: '#EA580C',
      bg: darkMode ? 'rgba(249,115,22,0.08)' : '#FFFFFF',
      border: 'rgba(249,115,22,0.2)',
    },
    {
      emoji: '📡',
      title: 'Live GPS Satellite Ping',
      desc: 'Real-time telemetry every 3 seconds',
      badge: 'ACTIVE 🟢',
      badgeBg: darkMode ? 'rgba(16,185,129,0.2)' : '#ECFDF5',
      badgeColor: '#059669',
      bg: darkMode ? 'rgba(16,185,129,0.08)' : '#FFFFFF',
      border: 'rgba(16,185,129,0.2)',
    },
    {
      emoji: '🛡️',
      title: '100% KYC Verified Partner',
      desc: 'Aadhaar, background & police checked',
      badge: 'VERIFIED ✓',
      badgeBg: darkMode ? 'rgba(59,130,246,0.2)' : '#EFF6FF',
      badgeColor: '#2563EB',
      bg: darkMode ? 'rgba(59,130,246,0.08)' : '#FFFFFF',
      border: 'rgba(59,130,246,0.2)',
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
      {/* Waiting for Verified Driver Confirmation Banner */}
      {hasActiveSubscription && !isRouteConfirmed && (
        <div
          data-testid="waiting-driver-confirmation-banner"
          style={{
            background: darkMode ? 'linear-gradient(135deg, rgba(245,158,11,0.16) 0%, rgba(26,18,11,0.85) 100%)' : 'linear-gradient(135deg, #FFFBEB 0%, #FFF7ED 100%)',
            border: '1.5px solid #F59E0B',
            borderRadius: 18,
            padding: '16px 22px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 14,
            boxShadow: '0 6px 20px rgba(245,158,11,0.15)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flex: '1 1 280px', minWidth: 0 }}>
            <div style={{ width: 42, height: 42, borderRadius: 12, background: '#F59E0B', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FFF', flexShrink: 0 }}>
              <Clock size={22} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 900, color: '#D97706' }}>
                  Searching for Main Driver
                </h4>
                <span style={{ background: 'rgba(245,158,11,0.2)', color: '#D97706', padding: '2px 9px', borderRadius: 99, fontSize: '0.7rem', fontWeight: 800 }}>
                  1-Week Driver Trial (Day {trialDay}/7)
                </span>
              </div>
              <p style={{ margin: '3px 0 0 0', fontSize: '0.82rem', color: darkMode ? '#E2E8F0' : '#475569' }}>
                Your paid pass is verified! Nearby verified drivers for {parentProfile?.schoolName || 'your school'} have received your route request. Food Ready unlocks as soon as your Main Driver confirms.
              </p>
            </div>
          </div>
          <span style={{ fontSize: '0.76rem', fontWeight: 800, color: '#D97706', background: 'rgba(245,158,11,0.14)', padding: '6px 12px', borderRadius: 10, maxWidth: '100%' }}>
            ⏳ Pending Main Driver Acceptance
          </span>
        </div>
      )}

      {/* Assigned Daily Driver Lock & 1-Week Trial Banner + Backup Notice */}
      {hasActiveSubscription && isRouteConfirmed && (
        <div style={{
          background: darkMode ? 'linear-gradient(135deg, rgba(16,185,129,0.12) 0%, rgba(12,18,26,0.9) 100%)' : '#ECFDF5',
          border: `1.5px solid ${isUsingBackup ? '#F97316' : 'rgba(16,185,129,0.4)'}`,
          borderRadius: 18,
          padding: '16px 22px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 14,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ width: 44, height: 44, borderRadius: 12, background: isUsingBackup ? '#F97316' : '#10B981', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FFF', fontWeight: 900, flexShrink: 0 }}>
              <ShieldCheck size={22} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.96rem', fontWeight: 900, color: 'var(--text-heading)' }}>
                  {isUsingBackup ? `Verified Backup Driver: ${activeDriverName}` : `Locked Daily Driver: ${activeDriverName}`}
                </span>
                <span
                  data-testid="parent-trial-badge"
                  style={{ background: 'rgba(13,148,136,0.15)', color: '#0D9488', padding: '3px 10px', borderRadius: 99, fontSize: '0.72rem', fontWeight: 800 }}
                >
                  1-Week Driver Trial (Day {trialDay}/7) — Evaluate daily &amp; Continue or Switch Driver
                </span>
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 3 }}>
                {activeDriverVehicle || 'Verified Two-Wheeler'} • ⭐ {parentProfile?.assignedDriverRating || 4.9}
                {isUsingBackup && (
                  <span style={{ color: '#EA580C', fontWeight: 800, marginLeft: 8 }}>
                    <AlertTriangle size={12} style={{ verticalAlign: 'middle', marginRight: 3 }} />
                    Backup assigned ({parentProfile?.driverUnavailableReason || 'Regular driver unavailable today'})
                  </span>
                )}
              </div>
            </div>
          </div>
          {activeDriverPhone && (
            <a
              href={`tel:${activeDriverPhone.replace(/\s+/g, '')}`}
              style={{
                background: darkMode ? 'rgba(255,255,255,0.08)' : '#FFFFFF',
                border: '1px solid rgba(16,185,129,0.35)',
                color: '#059669',
                padding: '8px 14px',
                borderRadius: 10,
                fontSize: '0.78rem',
                fontWeight: 800,
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <Phone size={14} /> Call Driver
            </a>
          )}
        </div>
      )}

      {/* Daily Driver Rating & Feedback Card (Post Gate Delivery) */}
      {pendingRatingOrder && (
        <form
          onSubmit={handleRatingSubmit}
          data-testid="daily-driver-rating-card"
          style={{
            background: darkMode ? 'linear-gradient(135deg, #1E1B2E 0%, #111827 100%)' : 'linear-gradient(135deg, #FFFBEB 0%, #FFFFFF 100%)',
            border: '2px solid #F59E0B',
            borderRadius: 20,
            padding: '20px 24px',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
            boxShadow: '0 12px 32px rgba(245,158,11,0.18)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <div style={{ fontSize: '0.72rem', fontWeight: 900, color: '#D97706', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                DAILY DELIVERY FEEDBACK • ORDER {pendingRatingOrder.id}
              </div>
              <h4 style={{ margin: '2px 0 0 0', fontSize: '1.15rem', fontWeight: 900, color: 'var(--text-heading)' }}>
                How was {pendingRatingOrder.driverName || activeDriverName || 'your driver'} today?
              </h4>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              {[1, 2, 3, 4, 5].map((starVal) => (
                <button
                  key={starVal}
                  type="button"
                  onClick={() => setRatingStars(starVal)}
                  aria-label={`Rate ${starVal} star${starVal > 1 ? 's' : ''}`}
                  style={{
                    background: starVal <= ratingStars ? '#F59E0B' : (darkMode ? 'rgba(255,255,255,0.08)' : '#F1F5F9'),
                    color: starVal <= ratingStars ? '#FFF' : 'var(--text-muted)',
                    border: 'none',
                    borderRadius: 10,
                    width: 36,
                    height: 36,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Star size={18} fill={starVal <= ratingStars ? '#FFF' : 'none'} />
                </button>
              ))}
            </div>
          </div>

          <input
            type="text"
            value={ratingFeedback}
            onChange={(e) => setRatingFeedback(e.target.value)}
            placeholder="Share punctuality, tiffin care, or gate handover feedback (optional)..."
            className="field-input"
            style={{ width: '100%', padding: '10px 14px', borderRadius: 12 }}
          />

          {trialDay >= 7 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-heading)' }}>
                7-Day Trial Complete — Choose Driver Preference:
              </span>
              {[
                { id: 'continue', label: `Continue with ${pendingRatingOrder.driverName || activeDriverName || 'Same Driver'}` },
                { id: 'switch', label: 'Switch to Another Verified Driver' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPostTrialChoice(opt.id)}
                  style={{
                    padding: '7px 14px',
                    borderRadius: 10,
                    fontSize: '0.78rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                    background: postTrialChoice === opt.id ? '#EA580C' : 'transparent',
                    color: postTrialChoice === opt.id ? '#FFF' : 'var(--text-heading)',
                    border: postTrialChoice === opt.id ? '1.5px solid #EA580C' : '1px solid var(--border-medium)',
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" className="btn-saffron card-lift" style={{ padding: '10px 22px', borderRadius: 12, fontWeight: 900, fontSize: '0.86rem' }}>
              Submit Daily Rating ({ratingStars} ★)
            </button>
          </div>
        </form>
      )}

      {holidayPauseConfig.enabled && (
        <div style={{
          background: darkMode ? 'rgba(234,88,12,0.12)' : '#FFF7ED',
          border: '1.5px solid #EA580C',
          borderRadius: 18,
          padding: '16px 22px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 14,
          boxShadow: '0 4px 16px rgba(234,88,12,0.12)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ width: 42, height: 42, borderRadius: 12, background: '#EA580C', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FFF' }}>
              <Calendar size={20} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <h4 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: '#EA580C' }}>
                  Holiday Auto-Pause Active: {holidayPauseConfig.holidayName}
                </h4>
                <span style={{ background: '#EA580C', color: '#FFF', padding: '2px 9px', borderRadius: 99, fontSize: '0.72rem', fontWeight: 800 }}>
                  {holidayPauseConfig.days} Days Paused
                </span>
              </div>
              <p style={{ margin: '3px 0 0 0', fontSize: '0.82rem', color: darkMode ? '#E2E8F0' : '#475569' }}>
                Lunch delivery paused for {holidayPauseConfig.dates}. Resumes on <strong>{holidayPauseConfig.resumes}</strong>. Unused days roll over automatically!
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              type="button"
              onClick={() => setShowHolidayModal(true)}
              style={{ background: 'transparent', border: '1px solid #EA580C', color: '#EA580C', padding: '8px 14px', borderRadius: 10, fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer' }}
            >
              Change Dates
            </button>
            <button
              type="button"
              onClick={handleToggleHolidayPause}
              style={{ background: '#EA580C', border: 'none', color: '#FFF', padding: '8px 16px', borderRadius: 10, fontSize: '0.8rem', fontWeight: 800, cursor: 'pointer' }}
            >
              Resume Deliveries
            </button>
          </div>
        </div>
      )}

      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        background: darkMode ? 'linear-gradient(135deg, #060D1F 0%, #0D1B30 100%)' : 'linear-gradient(135deg, #FFFFFF 0%, #FFF7ED 100%)',
        borderRadius: 22,
        padding: '18px 24px',
        border: darkMode ? '1px solid rgba(46,196,182,0.25)' : '1.5px solid rgba(249,115,22,0.25)',
        boxShadow: darkMode ? '0 8px 32px rgba(0,0,0,0.4)' : '0 10px 30px rgba(249,115,22,0.1)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{
            width: 48,
            height: 48,
            borderRadius: 16,
            background: 'linear-gradient(135deg, #F97316 0%, #EA580C 100%)',
            boxShadow: '0 6px 18px rgba(249,115,22,0.35)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 24,
            color: 'white',
          }}>📍</div>
          <div>
            <div style={{ color: darkMode ? '#FEFEFE' : '#1A120B', fontWeight: 800, fontSize: '1.2rem', letterSpacing: '-0.01em', fontFamily: 'var(--font-display)' }}>
              Active Delivery Tracking
            </div>
            <div style={{ color: darkMode ? 'rgba(255,255,255,0.55)' : '#C2410C', fontSize: '0.84rem', marginTop: 3, fontFamily: 'var(--font-ui)', fontWeight: 600 }}>
              Order ID: <span style={{ color: '#F97316', fontWeight: 800 }}>{activeOrder ? activeOrder.id : '—'}</span> • {activeOrder ? (activeOrder.status || 'Notified to Driver') : 'Standby'}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            background: darkMode ? 'rgba(249,115,22,0.12)' : '#FFF7ED',
            border: '1.5px solid rgba(249,115,22,0.3)',
            padding: '7px 14px',
            borderRadius: 14,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: '0.84rem',
            fontWeight: 800,
            color: 'var(--text-heading)',
          }}>
            <School size={15} color="#EA580C" />
            <span>{parentProfile?.schoolName || 'Destination School'}</span>
          </div>

          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            background: darkMode ? 'rgba(16,185,129,0.15)' : '#ECFDF5',
            border: darkMode ? '1px solid rgba(16,185,129,0.4)' : '1.5px solid #A7F3D0',
            padding: '7px 16px',
            borderRadius: 20,
            boxShadow: '0 2px 8px rgba(16,185,129,0.15)',
          }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#10B981', boxShadow: '0 0 10px rgba(16,185,129,0.9)', display: 'inline-block', animation: 'ping 1.4s infinite' }} />
            <span style={{ color: '#059669', fontSize: '0.78rem', fontWeight: 800, letterSpacing: '0.08em' }}>LIVE GPS</span>
          </div>
        </div>
      </div>

      <div className="lm-split-2-1">
        <div id="live-orders-tracking-section" className="reveal-left">
          {!hasActiveSubscription ? (
            <div style={{
              background: darkMode ? 'linear-gradient(135deg, #18120E 0%, #0F0C0A 100%)' : '#FFFFFF',
              border: '1.5px solid rgba(249,115,22,0.35)',
              borderRadius: 24,
              padding: '48px 32px',
              textAlign: 'center',
              boxShadow: '0 12px 36px rgba(0,0,0,0.25)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 16,
            }}>
              <div style={{ width: 68, height: 68, borderRadius: '50%', background: 'rgba(249,115,22,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem' }}>
                🍱
              </div>
              <div>
                <h3 style={{ margin: '0 0 6px 0', fontSize: '1.4rem', fontWeight: 900, color: darkMode ? '#FFF' : '#0F172A', fontFamily: 'var(--font-display)' }}>
                  {pendingCharge ? 'Payment Pending (Not Paid Yet)' : 'No Active Lunch Pass Yet'}
                </h3>
                <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-muted)', maxWidth: 480, lineHeight: 1.55 }}>
                  {pendingCharge
                    ? `You selected ${pendingCharge.planName || 'a Lunch Pass'} (₹${pendingCharge.amount}). Complete payment to LunchMate Escrow Wallet via YouPI to unlock daily deliveries.`
                    : `Welcome, ${parentProfile?.parentName || 'Parent'}! Choose a 5-day trial, 20-day standard, or VIP lunch pass for ${parentProfile?.studentName || 'your child'} and complete YouPI payment to start delivery.`}
                </p>
              </div>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
                {pendingCharge ? (
                  <button
                    type="button"
                    onClick={() => setActiveTab('payments')}
                    className="btn-saffron card-lift"
                    style={{ padding: '12px 24px', borderRadius: 14, fontWeight: 900, fontSize: '0.92rem', display: 'flex', alignItems: 'center', gap: 8 }}
                  >
                    <span>Complete YouPI Payment (₹{pendingCharge.amount})</span>
                    <ArrowRight size={16} />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveTab('subscription')}
                    className="btn-saffron card-lift"
                    style={{ padding: '12px 24px', borderRadius: 14, fontWeight: 900, fontSize: '0.92rem', display: 'flex', alignItems: 'center', gap: 8 }}
                  >
                    <span>View Passes &amp; Dynamic Pricing</span>
                    <ArrowRight size={16} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowTour(true)}
                  style={{
                    background: darkMode ? 'rgba(255,255,255,0.06)' : '#F1F5F9',
                    border: darkMode ? '1px solid rgba(255,255,255,0.12)' : '1px solid #CBD5E1',
                    color: 'var(--text-heading)',
                    padding: '12px 20px',
                    borderRadius: 14,
                    fontWeight: 800,
                    fontSize: '0.9rem',
                    cursor: 'pointer',
                  }}
                >
                  🎓 Take Guided Tour
                </button>
              </div>
            </div>
          ) : holidayPauseConfig.enabled ? (
            <div style={{
              background: darkMode ? 'linear-gradient(135deg, rgba(234,88,12,0.14) 0%, rgba(26,18,11,0.6) 100%)' : '#FFF7ED',
              border: '1.5px solid #EA580C',
              borderRadius: 24,
              padding: '42px 32px',
              textAlign: 'center',
              boxShadow: '0 8px 30px rgba(234,88,12,0.15)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 14,
            }}>
              <div style={{ width: 64, height: 64, borderRadius: 20, background: '#EA580C', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FFF' }}>
                <Calendar size={32} />
              </div>
              <div>
                <h3 style={{ margin: '0 0 6px 0', fontSize: '1.35rem', fontWeight: 900, color: '#EA580C' }}>
                  Deliveries Paused: {holidayPauseConfig.holidayName}
                </h3>
                <p style={{ margin: 0, fontSize: '0.88rem', color: darkMode ? '#E2E8F0' : '#475569', maxWidth: 460, lineHeight: 1.55 }}>
                  Lunch deliveries are paused for <strong>{holidayPauseConfig.dates}</strong> ({holidayPauseConfig.days} days). No meals are packed and no driver is on the road. Deliveries resume automatically on <strong>{holidayPauseConfig.resumes}</strong>.
                </p>
              </div>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center', marginTop: 4 }}>
                <button
                  type="button"
                  onClick={handleToggleHolidayPause}
                  className="btn-saffron card-lift"
                  style={{ padding: '10px 22px', borderRadius: 12, fontWeight: 800, fontSize: '0.86rem' }}
                >
                  Resume Daily Deliveries Now
                </button>
                <button
                  type="button"
                  onClick={() => setShowHolidayModal(true)}
                  style={{ background: 'transparent', border: '1.5px solid #EA580C', color: '#EA580C', padding: '10px 20px', borderRadius: 12, fontWeight: 800, fontSize: '0.86rem', cursor: 'pointer' }}
                >
                  Change Holiday Dates
                </button>
              </div>
            </div>
          ) : activeOrder ? (
            <DeliveryProcedureLifecycle
              order={{
                ...activeOrder,
                pickupAddress: parentProfile?.deliveryAddress || activeOrder.pickupAddress,
                homeCoordinates: parentProfile?.homeCoordinates || parentProfile?.addressDetails?.coordinates || activeOrder.homeCoordinates,
                schoolName: parentProfile?.schoolName || activeOrder.schoolName,
                schoolCoordinates: parentProfile?.schoolCoordinates || targetSchoolCoords || activeOrder.schoolCoordinates,
                distanceKm: autoDistance || activeOrder.distanceKm,
                price: hasActiveSubscription
                  ? (parentProfile?.dailyRate || (40 + Math.round(Math.max(0, (autoDistance || 3.5) - 3) * 8)))
                  : (50 + Math.round(Math.max(0, (autoDistance || 3.5) - 3) * 10)),
              }}
              school={parentProfile?.schoolName || activeOrder?.schoolName || selectedSchool}
              onComplete={() => {
                if (typeof updateOrderStatus === 'function') updateOrderStatus(activeOrder.id, 'Delivered');
                setIsTrackingActive(false);
                showToast('Tiffin safely delivered at school gate! Delivery complete.', 'success');
              }}
              darkMode={darkMode}
            />
          ) : (
            <div style={{
              background: darkMode ? 'linear-gradient(135deg, #060D1F 0%, #0D1B30 100%)' : '#FFFFFF',
              border: darkMode ? '1px solid rgba(16,185,129,0.3)' : '1.5px solid #A7F3D0',
              borderRadius: 24,
              padding: '40px 32px',
              textAlign: 'center',
              boxShadow: darkMode ? '0 8px 32px rgba(0,0,0,0.35)' : '0 8px 28px rgba(0,0,0,0.06)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 14,
            }}>
              <div style={{ width: 60, height: 60, borderRadius: 18, background: 'rgba(16,185,129,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#10B981' }}>
                <Clock size={30} />
              </div>
              <div>
                <div style={{ color: darkMode ? 'white' : '#1A120B', fontWeight: 800, fontSize: '1.25rem', marginBottom: 6 }}>
                  {isRouteConfirmed
                    ? `Pass Active: ${parentProfile?.subscriptionPlan || 'Active Lunch Pass'}`
                    : `Searching for Verified Main Driver`}
                </div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.88rem', maxWidth: 500, lineHeight: 1.55 }}>
                  {isRouteConfirmed ? (
                    <>
                      Today&apos;s hot tiffin pickup is scheduled for <strong>{parentProfile?.lunchTime || '12:30 PM'}</strong> delivery to {parentProfile?.schoolName || 'your registered school'}.
                      <span style={{ display: 'block', color: '#EA580C', fontWeight: 700, marginTop: 4 }}>
                        ⏰ Food Ready Cutoff Reminder: Pack &amp; tap Food Ready at least 45 mins before bell time.
                      </span>
                    </>
                  ) : (
                    <>
                      Your payment for <strong>{parentProfile?.subscriptionPlan || 'LunchMate Pass'}</strong> is confirmed. We are matching a KYC-verified Main Driver near {parentProfile?.schoolName || 'your school'}. Once confirmed, your 1-Week Driver Trial &amp; daily &quot;Food Ready&quot; button will unlock here.
                    </>
                  )}
                </div>
              </div>

              {isRouteConfirmed ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', justifyContent: 'center', marginTop: 4 }}>
                  <button
                    type="button"
                    onClick={handleQuickFoodReady}
                    className="btn-saffron card-lift"
                    style={{ padding: '12px 26px', borderRadius: 14, fontWeight: 900, fontSize: '0.94rem', display: 'flex', alignItems: 'center', gap: 8 }}
                  >
                    <Utensils size={18} />
                    <span>Pack Tiffin &amp; Mark &quot;Food Ready&quot;</span>
                    <ArrowRight size={16} />
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleHolidayPause}
                    style={{
                      background: darkMode ? 'rgba(255,255,255,0.06)' : '#FFF7ED',
                      border: '1px solid #FDBA74',
                      color: '#EA580C',
                      borderRadius: 14,
                      padding: '11px 18px',
                      fontWeight: 800,
                      fontSize: '0.86rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      cursor: 'pointer',
                    }}
                    title="Pause deliveries for holidays or weekends"
                  >
                    <Calendar size={16} />
                    <span>Pause for Holidays</span>
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', justifyContent: 'center', marginTop: 4 }}>
                  <button
                    type="button"
                    onClick={() => setActiveTab('subscription')}
                    className="btn-teal"
                    style={{ padding: '11px 22px', borderRadius: 14, fontWeight: 800, fontSize: '0.88rem' }}
                  >
                    View Main &amp; Backup Driver Status →
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div style={{
            background: darkMode ? 'linear-gradient(135deg, rgba(217,119,6,0.14) 0%, rgba(26,18,11,0.6) 100%)' : 'linear-gradient(145deg, #FFFFFF 0%, #FFFDF8 100%)',
            border: darkMode ? '1.5px solid rgba(217,119,6,0.35)' : '1.5px solid rgba(217,119,6,0.22)',
            borderRadius: 24,
            padding: '24px',
            boxShadow: darkMode ? '0 12px 36px rgba(0,0,0,0.4)' : '0 12px 32px rgba(217,119,6,0.12), 0 2px 6px rgba(0,0,0,0.04)',
          }} className="reveal-right reveal-delay-1">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: 'linear-gradient(135deg, #F59E0B, #D97706)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', boxShadow: '0 4px 12px rgba(217,119,6,0.3)' }}>
                  <School size={19} />
                </div>
                <h4 style={{ color: darkMode ? '#FEFEFE' : '#1A120B', fontSize: '1.08rem', fontFamily: 'var(--font-display)', fontWeight: 800, margin: 0 }}>
                  Student &amp; School
                </h4>
              </div>
              <span style={{ background: darkMode ? 'rgba(245,158,11,0.18)' : '#FEF3C7', color: '#D97706', border: darkMode ? '1px solid rgba(245,158,11,0.3)' : '1px solid #FDE68A', fontSize: '0.7rem', fontWeight: 800, padding: '3px 9px', borderRadius: 20 }}>
                {(parentProfile?.studentClass || 'Not Set').toUpperCase()}
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {studentRows.map((item) => (
                <div
                  key={item.label}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    background: item.iconBg,
                    border: `1px solid ${item.borderClr}`,
                    borderRadius: 14,
                    padding: '10px 14px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                    <span style={{ fontSize: '1.25rem' }}>{item.emoji}</span>
                    <div>
                      <div style={{ color: item.labelColor, fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 2 }}>
                        {item.label}
                      </div>
                      <div style={{ color: item.valColor, fontWeight: 700, fontSize: '0.88rem' }}>
                        {item.value}
                      </div>
                    </div>
                  </div>
                  {item.badge && (
                    <span style={{ background: darkMode ? 'rgba(234,88,12,0.25)' : '#FFEDD5', color: '#EA580C', border: '1px solid rgba(234,88,12,0.3)', fontSize: '0.68rem', fontWeight: 800, padding: '3px 8px', borderRadius: 8, whiteSpace: 'nowrap' }}>
                      {item.badge}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div style={{
            background: darkMode ? 'linear-gradient(135deg, rgba(16,185,129,0.14) 0%, rgba(26,18,11,0.6) 100%)' : 'linear-gradient(145deg, #FFFFFF 0%, #F0FDF4 100%)',
            border: darkMode ? '1.5px solid rgba(16,185,129,0.35)' : '1.5px solid rgba(16,185,129,0.25)',
            borderRadius: 24,
            padding: '24px',
            boxShadow: darkMode ? '0 12px 36px rgba(0,0,0,0.4)' : '0 12px 32px rgba(16,185,129,0.12), 0 2px 6px rgba(0,0,0,0.04)',
          }} className="reveal-right reveal-delay-2">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: 'linear-gradient(135deg, #10B981, #0D9488)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', boxShadow: '0 4px 12px rgba(16,185,129,0.3)' }}>
                  <ShieldCheck size={20} />
                </div>
                <h4 style={{ color: darkMode ? '#FEFEFE' : '#1A120B', fontSize: '1.08rem', fontFamily: 'var(--font-display)', fontWeight: 800, margin: 0 }}>
                  Security Shield
                </h4>
              </div>
              <span style={{ background: darkMode ? 'rgba(16,185,129,0.2)' : '#D1FAE5', color: '#059669', border: darkMode ? '1px solid rgba(16,185,129,0.35)' : '1px solid #A7F3D0', fontSize: '0.7rem', fontWeight: 800, padding: '3px 9px', borderRadius: 20 }}>
                PROTECTED
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {securityRows.map((item) => (
                <div
                  key={item.title}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    background: item.bg,
                    border: `1px solid ${item.border}`,
                    borderRadius: 14,
                    padding: '12px 14px',
                    gap: 10,
                    boxShadow: darkMode ? 'none' : '0 2px 8px rgba(0,0,0,0.03)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 11 }}>
                    <span style={{ fontSize: '1.3rem', marginTop: 1 }}>{item.emoji}</span>
                    <div>
                      <div style={{ color: darkMode ? '#FFFFFF' : '#0F172A', fontWeight: 700, fontSize: '0.86rem', marginBottom: 2 }}>
                        {item.title}
                      </div>
                      <div style={{ color: darkMode ? 'rgba(255,255,255,0.55)' : '#64748B', fontSize: '0.76rem', lineHeight: 1.3 }}>
                        {item.desc}
                      </div>
                    </div>
                  </div>
                  <span style={{ background: item.badgeBg, color: item.badgeColor, fontSize: '0.64rem', fontWeight: 800, padding: '3px 8px', borderRadius: 8, whiteSpace: 'nowrap', alignSelf: 'flex-start' }}>
                    {item.badge}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
