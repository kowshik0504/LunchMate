import React, { useState, useEffect } from 'react';
import { Calendar, MapPin, CheckCircle2, Clock, Wallet, Edit3, Zap, Sliders, ShieldCheck, AlertCircle, MessageSquare } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { createSupportTicket, fetchSupportTickets } from '../../services/authService';

/**
 * Subscription Manager tab: holiday toggle, route/distance fee breakdown card,
 * dynamic pass cards, single-meal emergency shortcut, and demo simulation sandbox.
 */
export const ParentSubscriptionTab = ({
  darkMode,
  parentProfile,
  holidayPauseConfig,
  handleToggleHolidayPause,
  autoDistance,
  hasActiveSubscription,
  isRenewalWindow,
  remainingDays,
  pendingCharge,
  isCreatingCharge,
  setActiveTab,
  visiblePlans,
  calculatePlanBreakdown,
  showToast,
  onSelectPlanForPayment,
  emergencyTotalPrice,
  showSimSandbox,
  setShowSimSandbox,
  handleSimulateDelivery,
  handleSimulateAutoPause,
  handleSimulateRenewalWindow,
  handleResetToFresh,
}) => {
  const { termsAccepted, acceptTerms } = useAppState() || {};
  const [subTermsChecked, setSubTermsChecked] = useState(Boolean(termsAccepted?.escrow));
  const [showComplaintForm, setShowComplaintForm] = useState(false);
  const [complaintCategory, setComplaintCategory] = useState('DRIVER_ISSUE');
  const [complaintMessage, setComplaintMessage] = useState('');
  const [complaintSubmitting, setComplaintSubmitting] = useState(false);
  const [myTickets, setMyTickets] = useState([]);
  const [backupSearchSkipped, setBackupSearchSkipped] = useState(false);

  useEffect(() => {
    if (!hasActiveSubscription) return undefined;
    let active = true;
    fetchSupportTickets()
      .then((res) => {
        if (active && Array.isArray(res?.tickets)) {
          setMyTickets(res.tickets.slice(0, 3));
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, [hasActiveSubscription]);

  const handleSubmitComplaint = async (e) => {
    e.preventDefault();
    if (!complaintMessage.trim()) return;
    setComplaintSubmitting(true);
    try {
      const res = await createSupportTicket({
        category: complaintCategory,
        subject: `Parent Complaint: ${complaintCategory.replace(/_/g, ' ')}`,
        description: complaintMessage.trim(),
      });
      if (res?.ticket) {
        setMyTickets((prev) => [res.ticket, ...prev].slice(0, 3));
      }
      setComplaintMessage('');
      setShowComplaintForm(false);
      showToast?.('Complaint raised! Our team has received your support ticket.', 'success');
    } catch (err) {
      showToast?.(err?.message || 'Unable to submit support ticket.', 'error');
    } finally {
      setComplaintSubmitting(false);
    }
  };

  const trialDay = Math.min(7, Math.max(1, Number(parentProfile?.trialDay) || 1));

  return (
  <div id="subscription-plans-section">
    <div className="reveal-left" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 30 }}>
      <div>
        <h3 style={{ fontSize: '1.6rem', fontFamily: 'var(--font-display)', color: 'var(--text-heading)' }}>
          Subscription Manager
        </h3>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: 4 }}>
          Manage daily lunch delivery plans.
        </p>
      </div>

      <div style={{
        background: holidayPauseConfig.enabled
          ? (darkMode ? 'rgba(234,88,12,0.18)' : '#FFF7ED')
          : (darkMode ? 'rgba(255,255,255,0.04)' : '#FFFFFF'),
        border: holidayPauseConfig.enabled ? '1.5px solid #EA580C' : (darkMode ? '1px solid rgba(255,255,255,0.1)' : '1px solid var(--border-light)'),
        borderRadius: 20,
        padding: '10px 18px',
        display: 'flex',
        alignItems: 'center',
        gap: 14,
        boxShadow: holidayPauseConfig.enabled ? '0 6px 20px rgba(234,88,12,0.2)' : 'var(--shadow-sm)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 34,
            height: 34,
            borderRadius: 10,
            background: holidayPauseConfig.enabled ? 'rgba(234,88,12,0.15)' : (darkMode ? 'rgba(255,255,255,0.06)' : '#F1F5F9'),
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: holidayPauseConfig.enabled ? '#EA580C' : 'var(--text-muted)',
          }}>
            <Calendar size={18} />
          </div>
          <div>
            <div style={{ fontSize: '0.86rem', fontWeight: 800, color: holidayPauseConfig.enabled ? '#EA580C' : 'var(--text-heading)' }}>
              {holidayPauseConfig.enabled ? holidayPauseConfig.holidayName : 'Holiday Auto-Pause'}
            </div>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
              {holidayPauseConfig.enabled
                ? `${holidayPauseConfig.days} Days Paused • Resumes ${holidayPauseConfig.resumes}`
                : 'Pause deliveries for tomorrow, weekend, or custom dates'}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleToggleHolidayPause}
          className="card-lift"
          style={{
            width: 52,
            height: 28,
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
            width: 24,
            height: 24,
            borderRadius: '50%',
            background: '#FFFFFF',
            transform: holidayPauseConfig.enabled ? 'translateX(24px)' : 'translateX(0)',
            transition: 'all 0.25s cubic-bezier(0.34, 1.56, 0.64, 1)',
            boxShadow: '0 2px 6px rgba(0,0,0,0.25)',
          }} />
        </button>
      </div>
    </div>

    <div style={{
      background: darkMode
        ? 'linear-gradient(135deg, rgba(249,115,22,0.14) 0%, rgba(12,15,26,0.92) 100%)'
        : 'linear-gradient(135deg, #FFF7ED 0%, #FFFFFF 100%)',
      border: darkMode ? '1.5px solid rgba(249,115,22,0.35)' : '1.5px solid rgba(249,115,22,0.3)',
      borderRadius: 24,
      padding: 'clamp(14px, 3vw, 24px)',
      marginBottom: 28,
      boxShadow: darkMode ? '0 12px 36px rgba(0,0,0,0.4)' : '0 10px 30px rgba(249,115,22,0.08)',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14, marginBottom: 18 }}>
        <div style={{ minWidth: 'min(100%, 280px)', flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <MapPin size={18} color="#F97316" />
            <span style={{ fontSize: '0.74rem', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#F97316' }}>
              Exact Route &amp; Automated Distance Calculation
            </span>
            <span style={{ fontSize: '0.7rem', fontWeight: 800, color: '#10B981', background: 'rgba(16,185,129,0.12)', padding: '2px 8px', borderRadius: 6 }}>
              ✓ Auto-Maintained by System
            </span>
          </div>
          <div style={{ fontSize: '1.1rem', fontWeight: 900, color: darkMode ? '#FFF' : '#1A120B' }}>
            {parentProfile?.deliveryAddress || 'Home Address Not Set'} ➔ <span style={{ color: '#F97316' }}>{parentProfile?.schoolName || 'School Not Set'}</span>
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 4 }}>
            Live Corridor Distance: <strong style={{ color: '#F97316' }}>{autoDistance} km</strong> • {autoDistance <= 3.0 ? '0–3.0 km included in all pass base rates' : `+ ${(autoDistance - 3.0).toFixed(1)} km extra distance at ₹8/km (+₹${Math.round((autoDistance - 3.0) * 8)}/day)`}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div style={{
            background: hasActiveSubscription
              ? (isRenewalWindow ? (darkMode ? 'rgba(249,115,22,0.2)' : '#FFF7ED') : (darkMode ? 'rgba(16,185,129,0.15)' : '#ECFDF5'))
              : (darkMode ? 'rgba(255,255,255,0.06)' : '#F1F5F9'),
            border: `1.5px solid ${hasActiveSubscription ? (isRenewalWindow ? 'rgba(249,115,22,0.45)' : 'rgba(16,185,129,0.3)') : 'rgba(255,255,255,0.1)'}`,
            color: hasActiveSubscription ? (isRenewalWindow ? '#EA580C' : '#059669') : 'var(--text-muted)',
            fontSize: '0.8rem',
            fontWeight: 800,
            padding: '7px 16px',
            borderRadius: 99,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}>
            {hasActiveSubscription ? <CheckCircle2 size={15} color="#10B981" /> : <Clock size={15} />}
            {hasActiveSubscription ? `✓ Paid & Active (${remainingDays} School Days Left)` : 'Pass Inactive (Choose Plan Below)'}
          </div>

          <div style={{
            background: darkMode ? 'rgba(59,130,246,0.15)' : '#EFF6FF',
            border: '1.5px solid rgba(59,130,246,0.35)',
            color: '#2563EB',
            fontSize: '0.8rem',
            fontWeight: 900,
            padding: '7px 16px',
            borderRadius: 99,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            boxShadow: '0 2px 10px rgba(59,130,246,0.15)',
          }}>
            <Wallet size={15} /> Wallet Rollover: ₹{parentProfile?.walletBalance || 0}
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('parent-details')}
            className="card-lift"
            style={{
              background: darkMode ? 'rgba(255,255,255,0.06)' : '#FFFFFF',
              border: darkMode ? '1px solid rgba(255,255,255,0.15)' : '1px solid #CBD5E1',
              color: 'var(--text-heading)',
              padding: '7px 14px',
              borderRadius: 12,
              fontSize: '0.78rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 5,
            }}
          >
            <Edit3 size={13} /> Update Address
          </button>
        </div>
      </div>

      <div style={{
        background: darkMode ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.85)',
        border: darkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(0,0,0,0.06)',
        borderRadius: 16,
        padding: '16px 20px',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: 14,
      }}>
        <div>
          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase' }}>
            1. Exact Route Distance
          </div>
          <div style={{ fontSize: '1.25rem', fontWeight: 900, color: '#F97316', marginTop: 2 }}>{autoDistance} km</div>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: 2 }}>
            Measured via GPS road coordinates from doorstep to gate.
          </div>
        </div>
        <div>
          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase' }}>
            2. Included Base Distance
          </div>
          <div style={{ fontSize: '1.25rem', fontWeight: 900, color: '#10B981', marginTop: 2 }}>0 – 3.0 km</div>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: 2 }}>
            Included in all pass base rates with zero extra charge.
          </div>
        </div>
        <div>
          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase' }}>
            3. Extra Distance Surcharge
          </div>
          <div style={{ fontSize: '1.25rem', fontWeight: 900, color: autoDistance > 3.0 ? '#F97316' : '#10B981', marginTop: 2 }}>
            {autoDistance > 3.0 ? `+₹${Math.round((autoDistance - 3.0) * 8)} / day` : '₹0 / day (Base Rate)'}
          </div>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: 2 }}>
            {autoDistance > 3.0
              ? `+ ${(autoDistance - 3.0).toFixed(1)} km extra distance beyond 3 km @ ₹8/km.`
              : 'Home is within the 3 km school base corridor.'}
          </div>
        </div>
      </div>
    </div>

    {isRenewalWindow && (
      <div style={{
        background: darkMode ? 'rgba(249,115,22,0.12)' : 'linear-gradient(135deg, #FFF7ED 0%, #FEF3C7 100%)',
        border: '1.5px solid rgba(249,115,22,0.4)',
        borderRadius: 20,
        padding: '16px 22px',
        marginBottom: 24,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 14,
        boxShadow: '0 8px 24px rgba(249,115,22,0.1)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ width: 44, height: 44, borderRadius: 14, background: '#F97316', color: '#FFF', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 12px rgba(249,115,22,0.35)' }}>
            <Clock size={22} />
          </div>
          <div>
            <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 900, color: '#EA580C' }}>
              🔔 Pass Expiring Soon ({remainingDays} Days Left) — Renewal Window Active!
            </h4>
            <p style={{ margin: '3px 0 0 0', fontSize: '0.82rem', color: darkMode ? '#E2E8F0' : '#475569' }}>
              You can now renew your current pass or switch to any other plan below. Your unused wallet balance (₹{parentProfile?.walletBalance || 0}) will automatically deduct on checkout.
            </p>
          </div>
        </div>
        <div style={{ background: 'rgba(16,185,129,0.15)', color: '#059669', padding: '6px 14px', borderRadius: 99, fontSize: '0.78rem', fontWeight: 800, border: '1px solid rgba(16,185,129,0.3)' }}>
          ✓ Renewal Window Open
        </div>
      </div>
    )}

    {hasActiveSubscription && (
      <div style={{
        background: darkMode ? 'rgba(13,148,136,0.10)' : '#F0FDFA',
        border: '1.5px solid rgba(13,148,136,0.35)',
        borderRadius: 18,
        padding: '16px 20px',
        marginBottom: 22,
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ShieldCheck size={20} color="#0D9488" />
            <div style={{ fontSize: '0.86rem', fontWeight: 800, color: 'var(--text-heading)' }}>
              1-Week Driver Trial (Day {trialDay}/7) — Main Driver + Backup Driver Coverage
            </div>
          </div>
          <span style={{ fontSize: '0.74rem', fontWeight: 800, color: '#0D9488', background: 'rgba(13,148,136,0.15)', padding: '4px 10px', borderRadius: 99 }}>
            {parentProfile?.routeConfirmedByDriver && parentProfile?.assignedDriverName
              ? `🔒 Main: ${parentProfile.assignedDriverName}`
              : '⏳ Searching for Main Driver & Backup Driver'}
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: 12 }}>
          <div style={{
            padding: '12px 14px',
            borderRadius: 14,
            background: darkMode ? 'rgba(255,255,255,0.04)' : '#FFFFFF',
            border: '1px solid rgba(13,148,136,0.28)',
          }}>
            <div style={{ fontSize: '0.7rem', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#0D9488', marginBottom: 4 }}>
              Primary (Main) Daily Driver
            </div>
            {(parentProfile?.mainDriver || parentProfile?.assignedDriverName) ? (
              <>
                <div style={{ fontWeight: 800, fontSize: '0.94rem', color: 'var(--text-heading)' }}>
                  {parentProfile?.mainDriver?.name || parentProfile?.assignedDriverName} • ★ {parentProfile?.mainDriver?.rating || parentProfile?.assignedDriverRating || 4.9}
                </div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 2 }}>
                  {parentProfile?.mainDriver?.vehicleModel || parentProfile?.assignedDriverVehicle || 'Verified Two-Wheeler'} • KYC Verified
                </div>
              </>
            ) : (
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                ⏳ Waiting for a verified Main Driver to accept your daily corridor.
              </div>
            )}
          </div>

          <div style={{
            padding: '12px 14px',
            borderRadius: 14,
            background: darkMode ? 'rgba(255,255,255,0.04)' : '#FFFFFF',
            border: '1px solid rgba(249,115,22,0.28)',
          }}>
            <div style={{ fontSize: '0.7rem', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#EA580C', marginBottom: 4 }}>
              Standby Backup Driver
            </div>
            {(parentProfile?.floaterDriver || parentProfile?.backupDriver) ? (
              <>
                <div style={{ fontWeight: 800, fontSize: '0.94rem', color: 'var(--text-heading)' }}>
                  {parentProfile?.floaterDriver?.name || parentProfile?.backupDriver?.name} • ★ {parentProfile?.floaterDriver?.rating || parentProfile?.backupDriver?.rating || 4.8}
                </div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 2 }}>
                  {parentProfile?.floaterDriver?.vehicleModel || parentProfile?.backupDriver?.vehicle || 'Verified Two-Wheeler'} • Auto-dispatches if Main Driver misses
                </div>
              </>
            ) : (
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span>
                  {backupSearchSkipped
                    ? '✓ Skipped for now — nearby verified drivers still see your Backup Driver request & we send email updates every 2 days until approved.'
                    : '⏳ Searching for a nearby verified Backup Driver (we send email updates every 2 days until approved).'}
                </span>
                {parentProfile?.routeConfirmedByDriver && !backupSearchSkipped && (
                  <button
                    type="button"
                    onClick={() => {
                      setBackupSearchSkipped(true);
                      showToast?.('Skipped waiting for Backup Driver. Nearby drivers still receive your request!', 'info');
                    }}
                    style={{
                      alignSelf: 'flex-start',
                      padding: '4px 10px',
                      borderRadius: 8,
                      border: '1px solid rgba(249,115,22,0.45)',
                      background: 'rgba(249,115,22,0.12)',
                      color: '#EA580C',
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                    }}
                  >
                    Skip Backup Driver Search for Now →
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <button
            type="button"
            onClick={() => setShowComplaintForm((v) => !v)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '7px 12px',
              borderRadius: 10,
              border: '1px solid rgba(239,68,68,0.4)',
              background: 'rgba(239,68,68,0.08)',
              color: '#EF4444',
              fontSize: '0.78rem',
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            <MessageSquare size={14} /> {showComplaintForm ? 'Close Complaint Form' : 'Raise Complaint / Team Ticket'}
          </button>
          {myTickets.length > 0 && (
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)' }}>
              Latest Ticket: <strong>{myTickets[0].status}</strong> — {myTickets[0].subject}
            </span>
          )}
        </div>

        {showComplaintForm && (
          <form
            onSubmit={handleSubmitComplaint}
            className="glass--inset"
            style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 14, marginTop: 4 }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: 10 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-muted)', marginBottom: 4 }}>
                  Issue Category
                </label>
                <select
                  value={complaintCategory}
                  onChange={(e) => setComplaintCategory(e.target.value)}
                  className="field-input"
                  style={{ width: '100%' }}
                >
                  <option value="DRIVER_ISSUE">Driver / Backup Driver Issue</option>
                  <option value="DELIVERY_DELAY">Delivery Delay / Missing Box</option>
                  <option value="PAYMENT_ESCROW">Payment / Escrow / Leave Credit</option>
                  <option value="OTHER">Other Issue</option>
                </select>
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                <button
                  type="submit"
                  disabled={complaintSubmitting}
                  className="btn-saffron"
                  style={{ width: '100%', justifyContent: 'center', padding: '12px 18px' }}
                >
                  {complaintSubmitting ? 'Sending...' : 'Submit Ticket to Team →'}
                </button>
              </div>
            </div>
            <textarea
              rows={3}
              value={complaintMessage}
              onChange={(e) => setComplaintMessage(e.target.value)}
              placeholder="Describe your issue clearly (driver behaviour, delay, or billing) so our team can resolve it..."
              required
              className="field-input"
              style={{ width: '100%', resize: 'vertical', minHeight: 72 }}
            />
          </form>
        )}
      </div>
    )}

    <label
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 10,
        padding: '13px 16px',
        borderRadius: 16,
        marginBottom: 20,
        background: darkMode ? 'rgba(249,115,22,0.08)' : '#FFF7ED',
        border: `1.5px solid ${subTermsChecked ? 'rgba(16,185,129,0.45)' : 'rgba(249,115,22,0.4)'}`,
        cursor: 'pointer',
        fontSize: '0.8rem',
        lineHeight: 1.45,
        color: darkMode ? '#E2E8F0' : '#334155',
      }}
    >
      <input
        type="checkbox"
        data-testid="subscription-terms-checkbox"
        checked={subTermsChecked}
        onChange={(e) => {
          setSubTermsChecked(e.target.checked);
          if (e.target.checked && typeof acceptTerms === 'function') {
            acceptTerms('escrow');
          }
        }}
        style={{ marginTop: 3, accentColor: '#F97316', cursor: 'pointer' }}
      />
      <span>
        I accept the <strong>LunchMate Subscription Terms &amp; Conditions</strong>: 1-way morning home-to-school tiffin delivery, 1-week daily same-driver trial across all plans (evaluate daily &amp; continue or switch after Day 7), previous-day leave cutoff before 9:00 PM for 100% wallet rollover, and Gate-OTP-verified 85%/15% escrow payout split.
      </span>
    </label>

    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: 'clamp(14px, 2.5vw, 24px)' }}>
      {visiblePlans.map((plan, i) => {
        const breakdown = calculatePlanBreakdown(plan, autoDistance);
        const isActive = Boolean(parentProfile?.isSubscriptionPaid) && remainingDays > 0 && parentProfile?.subscriptionPlan === plan.name;
        const isPendingThisPlan = !isActive && pendingCharge?.planName === plan.name;

        return (
          <div
            key={plan.id}
            className={`card reveal-scale reveal-delay-${i + 1} card-lift`}
            style={{
              padding: 28,
              borderRadius: 24,
              border: isActive
                ? '2px solid #10B981'
                : isPendingThisPlan
                  ? '2px solid #F97316'
                  : (darkMode ? '1px solid rgba(255,255,255,0.1)' : '1px solid var(--border-light)'),
              boxShadow: isActive
                ? '0 16px 40px rgba(16,185,129,0.2)'
                : isPendingThisPlan
                  ? '0 16px 40px rgba(249,115,22,0.2)'
                  : 'var(--shadow-sm)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              position: 'relative',
              background: isActive
                ? (darkMode ? 'linear-gradient(145deg, rgba(16,185,129,0.1) 0%, rgba(12,18,16,0.5) 100%)' : 'linear-gradient(145deg, #ECFDF5 0%, #FFFFFF 100%)')
                : isPendingThisPlan
                  ? (darkMode ? 'linear-gradient(145deg, rgba(249,115,22,0.1) 0%, rgba(26,18,11,0.5) 100%)' : 'linear-gradient(145deg, #FFF7ED 0%, #FFFFFF 100%)')
                  : undefined,
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span style={{
                    background: plan.popular ? 'linear-gradient(135deg, #F97316, #EA580C)' : (darkMode ? 'rgba(255,255,255,0.08)' : '#F1F5F9'),
                    color: plan.popular ? '#FFF' : (darkMode ? '#F0EBE3' : '#475569'),
                    fontSize: '0.68rem',
                    fontWeight: 800,
                    padding: '4px 10px',
                    borderRadius: 99,
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                  }}>
                    {plan.badge}
                  </span>

                  {isActive && (
                    <span style={{
                      background: 'linear-gradient(135deg, #10B981, #059669)',
                      color: '#FFFFFF',
                      fontSize: '0.72rem',
                      fontWeight: 900,
                      padding: '3px 10px',
                      borderRadius: 99,
                      letterSpacing: '0.04em',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      boxShadow: '0 2px 8px rgba(16,185,129,0.35)',
                    }}>
                      <CheckCircle2 size={12} strokeWidth={3} /> Paid &amp; Active
                    </span>
                  )}

                  {isPendingThisPlan && (
                    <span style={{
                      background: 'rgba(249,115,22,0.18)',
                      color: '#EA580C',
                      fontSize: '0.72rem',
                      fontWeight: 900,
                      padding: '3px 10px',
                      borderRadius: 99,
                      letterSpacing: '0.04em',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                    }}>
                      <Clock size={12} strokeWidth={3} /> Payment Pending
                    </span>
                  )}
                </div>

                <span style={{ fontSize: '0.74rem', color: '#10B981', fontWeight: 700 }}>{plan.discount}</span>
              </div>

              <h4 style={{ color: 'var(--text-heading)', fontSize: '1.2rem', fontFamily: 'var(--font-display)', fontWeight: 800, margin: '0 0 10px 0' }}>
                {plan.name}
              </h4>

              <div style={{ margin: '12px 0 16px 0' }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
                  <span style={{ fontSize: '2.1rem', fontFamily: 'var(--font-display)', fontWeight: 900, color: '#F97316' }}>
                    ₹{breakdown.effectiveDailyRate}
                  </span>
                  <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)', fontWeight: 600 }}>/day</span>
                </div>

                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 4 }}>
                  Base ₹{plan.basePricePerDay} + {breakdown.extraKm > 0 ? `₹${breakdown.distanceSurcharge} distance (${breakdown.extraKm}km extra)` : '0–3 km base'}
                  <span style={{ display: 'block', color: darkMode ? 'rgba(255,255,255,0.85)' : '#0F172A', fontWeight: 700, marginTop: 2 }}>
                    Total: ₹{breakdown.grossTotal} for {plan.days} School Days
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, margin: '16px 0', borderTop: darkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(0,0,0,0.06)', paddingTop: 14 }}>
                {plan.features.map((feat, idx) => (
                  <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.35 }}>
                    <CheckCircle2 size={15} color="#10B981" style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>{feat}</span>
                  </div>
                ))}
              </div>

              <div style={{
                background: darkMode ? 'rgba(255,255,255,0.04)' : '#F8FAFC',
                border: darkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E2E8F0',
                borderRadius: 12,
                padding: '10px 12px',
                marginBottom: 18,
                fontSize: '0.74rem',
                color: darkMode ? 'rgba(255,255,255,0.7)' : '#64748B',
              }}>
                <strong style={{ color: darkMode ? '#FFF' : '#1E293B', display: 'block', marginBottom: 2 }}>
                  ⚡ Backup Contingency SLA:
                </strong>
                {plan.backupProtocol}
              </div>
            </div>

            <button
              type="button"
              disabled={Boolean(isCreatingCharge)}
              onClick={() => {
                if (isActive && !isRenewalWindow) {
                  setActiveTab('orders');
                  showToast(`Active delivery running for ${parentProfile?.studentName || 'your child'}! Today's tiffin pickup is ready.`, 'success');
                } else if (isPendingThisPlan) {
                  setActiveTab('payments');
                } else {
                  if (!subTermsChecked) {
                    showToast('Please accept the LunchMate Subscription Terms & Conditions checkbox above before proceeding to Escrow payment.', 'error');
                    return;
                  }
                  if (typeof acceptTerms === 'function') acceptTerms('escrow');
                  onSelectPlanForPayment(plan, breakdown);
                }
              }}
              className={isActive ? 'btn-emerald' : 'btn-saffron card-lift'}
              style={{
                width: '100%',
                justifyContent: 'center',
                padding: '13px',
                borderRadius: 14,
                fontWeight: 800,
                fontSize: '0.9rem',
                background: isActive && !isRenewalWindow ? 'linear-gradient(135deg, #10B981 0%, #059669 100%)' : undefined,
                boxShadow: isActive ? '0 6px 20px rgba(16,185,129,0.3)' : '0 6px 20px rgba(249,115,22,0.25)',
                opacity: isCreatingCharge ? 0.7 : 1,
                cursor: isCreatingCharge ? 'wait' : 'pointer',
              }}
            >
              {isActive ? (
                isRenewalWindow
                  ? `🔄 Renew & Pay via YouPI (₹${breakdown.finalPayable}) →`
                  : `✓ Paid & Active (${remainingDays}d Left) • Start Delivery →`
              ) : isPendingThisPlan ? (
                `⏳ Continue Payment on Payments Page (₹${pendingCharge?.amount ?? breakdown.finalPayable}) →`
              ) : (
                `💳 Select Plan & Go to Payments (₹${breakdown.finalPayable}) →`
              )}
            </button>
          </div>
        );
      })}
    </div>

    <div style={{
      marginTop: 26,
      background: darkMode
        ? 'linear-gradient(135deg, rgba(234,88,12,0.12) 0%, rgba(26,18,11,0.7) 100%)'
        : 'linear-gradient(135deg, #FFF7ED 0%, #FFFFFF 100%)',
      border: '1.5px solid rgba(234,88,12,0.35)',
      borderRadius: 22,
      padding: '22px 26px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: 16,
    }}>
      <div style={{ minWidth: 'min(100%, 260px)', flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
          <span style={{ fontSize: '1.3rem' }}>⚡</span>
          <span style={{ fontSize: '0.74rem', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#EA580C' }}>
            Need Lunch Delivered Today Only?
          </span>
          <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#EA580C', background: 'rgba(234,88,12,0.15)', padding: '2px 8px', borderRadius: 6 }}>
            FLEXIBLE PICKUP
          </span>
        </div>
        <div style={{ fontSize: '1.1rem', fontWeight: 900, color: darkMode ? '#FFF' : '#1A120B' }}>
          Emergency Single Meal Pass (1-Day Solo Dispatch)
        </div>
        <p style={{ margin: '4px 0 0 0', fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
          Parents stuck in meetings or forgot lunch at home? Single-order priority dispatch from Home or any custom pickup address across Chennai.
        </p>
      </div>

      <button
        type="button"
        onClick={() => setActiveTab('emergency')}
        className="btn-saffron card-lift"
        style={{ padding: '13px 24px', borderRadius: 14, fontWeight: 900, fontSize: '0.92rem', display: 'flex', alignItems: 'center', gap: 8 }}
      >
        <Zap size={16} />
        <span>Order Emergency Meal (₹{emergencyTotalPrice}) →</span>
      </button>
    </div>

    <div style={{
      marginTop: 24,
      background: darkMode ? 'rgba(0,0,0,0.3)' : '#F8FAFC',
      border: darkMode ? '1px dashed rgba(249,115,22,0.35)' : '1.5px dashed rgba(249,115,22,0.4)',
      borderRadius: 18,
      padding: '14px 18px',
    }}>
      <div
        onClick={() => setShowSimSandbox((prev) => !prev)}
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', userSelect: 'none' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Sliders size={16} color="#F97316" />
          <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#F97316', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            🛠️ Demo &amp; Testing Sandbox (Auto-Pause, Distance &amp; Days Simulation)
          </span>
        </div>
        <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 700 }}>
          {showSimSandbox ? '▲ Collapse Tools' : '▼ Click to Expand Simulation Tools'}
        </span>
      </div>

      {showSimSandbox && (
        <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 14, paddingTop: 14, borderTop: darkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E2E8F0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 800 }}>Simulate Pass Days:</span>
            <button
              type="button"
              onClick={handleSimulateDelivery}
              style={{ background: '#059669', color: '#FFF', border: 'none', padding: '6px 12px', borderRadius: 8, fontSize: '0.74rem', fontWeight: 800, cursor: 'pointer' }}
              title="Simulate 1 meal delivered successfully"
            >
              🍱 1 Day Delivered (-1d)
            </button>
            <button
              type="button"
              onClick={handleSimulateAutoPause}
              style={{ background: '#EA580C', color: '#FFF', border: 'none', padding: '6px 12px', borderRadius: 8, fontSize: '0.74rem', fontWeight: 800, cursor: 'pointer' }}
              title="Simulate child sick or school holiday: Meal is paused and that day's fee rolls over into your wallet!"
            >
              ⏸️ Auto-Pause Child Absent (+₹{parentProfile?.dailyRate || 50} to Wallet)
            </button>
            <button
              type="button"
              onClick={handleSimulateRenewalWindow}
              style={{ background: darkMode ? 'rgba(255,255,255,0.1)' : '#E2E8F0', color: 'var(--text-heading)', border: 'none', padding: '6px 12px', borderRadius: 8, fontSize: '0.74rem', fontWeight: 800, cursor: 'pointer' }}
              title="Set 5 days remaining to test renewal window"
            >
              🔄 5 Days Left (Renewal)
            </button>
            <button
              type="button"
              onClick={handleResetToFresh}
              style={{ background: '#DC2626', color: '#FFF', border: 'none', padding: '6px 12px', borderRadius: 8, fontSize: '0.74rem', fontWeight: 800, cursor: 'pointer' }}
              title="Reset to a fresh unsubscribed parent to test first-time onboarding tour & payment"
            >
              ⚡ Reset to Fresh Parent (0 Days)
            </button>
          </div>
        </div>
      )}
    </div>
  </div>
  );
};
