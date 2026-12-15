import React, { useEffect, useState } from 'react';
import {
  ShieldCheck, CheckCircle2, Clock, Wallet, Copy, Check, QrCode, Smartphone,
  ArrowRight, RefreshCw, AlertCircle, XCircle, ExternalLink, Lock
} from 'lucide-react';
import { UpiQrCode } from '../ui/UpiQrCode';
import { CircularSpinner } from '../ui/Loaders';

const UPI_APPS = [
  { id: 'gpay', name: 'Google Pay', subtitle: 'Pay with Tez UPI', accent: '#4285F4' },
  { id: 'phonepe', name: 'PhonePe', subtitle: 'Fast UPI Payment', accent: '#5F259F' },
  { id: 'paytm', name: 'Paytm UPI', subtitle: 'Instant Wallet & UPI', accent: '#00BAF2' },
  { id: 'bhim', name: 'BHIM UPI', subtitle: 'NPCI Official App', accent: '#007A3D' },
];

/**
 * Dedicated Payments & LunchMate Escrow Wallet page (#payments).
 * Strictly reflects PostgreSQL payment state: Paid vs Pending/Not Paid.
 */
export const ParentPaymentsTab = ({
  darkMode,
  parentProfile,
  hasActiveSubscription,
  pendingCharge,
  selectedCheckoutPlan,
  dbTransactions = [],
  dbSyncState = 'idle',
  dbSyncError = '',
  onVerifyYoupiPayment,
  onCancelPendingPayment,
  onRefreshDbStatus,
  onOpenPlanSelection,
  onStartDelivery,
}) => {
  const [paymentMode, setPaymentMode] = useState('qr'); // 'qr' | 'apps' | 'utr'
  const [selectedApp, setSelectedApp] = useState('gpay');
  const [utrInput, setUtrInput] = useState('');
  const [formError, setFormError] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [copiedVpa, setCopiedVpa] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [escrowTermsChecked, setEscrowTermsChecked] = useState(true);

  const activeCharge = pendingCharge || null;
  const isZeroPayable = activeCharge ? Number(activeCharge.amount) === 0 : false;
  const escrowVpa = activeCharge?.vpa || 'lunchmate.escrow@icici';
  const upiIntent =
    activeCharge?.upiDeepLink ||
    activeCharge?.upiIntentString ||
    (activeCharge
      ? `upi://pay?pa=${encodeURIComponent(escrowVpa)}&pn=${encodeURIComponent('LunchMate Escrow')}&am=${Number(activeCharge.amount || 0).toFixed(2)}&cu=INR&tr=${encodeURIComponent(activeCharge.txnId)}`
      : '');

  useEffect(() => {
    setFormError('');
    setUtrInput('');
  }, [activeCharge?.txnId]);

  useEffect(() => {
    if (!activeCharge?.expiresAt) {
      setSecondsLeft(0);
      return undefined;
    }
    const updateRemaining = () => {
      const diff = Math.max(0, Math.floor((new Date(activeCharge.expiresAt).getTime() - Date.now()) / 1000));
      setSecondsLeft(diff);
    };
    updateRemaining();
    const timer = setInterval(updateRemaining, 1000);
    return () => clearInterval(timer);
  }, [activeCharge?.expiresAt]);

  const mins = Math.floor(secondsLeft / 60).toString().padStart(2, '0');
  const secs = (secondsLeft % 60).toString().padStart(2, '0');

  const handleCopyVpa = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(escrowVpa);
      setCopiedVpa(true);
      setTimeout(() => setCopiedVpa(false), 2200);
    }
  };

  const handleLaunchUpiApp = () => {
    if (!upiIntent) return;
    window.location.href = upiIntent;
  };

  const handleVerifySubmit = async (e) => {
    if (e) e.preventDefault();
    setFormError('');
    if (!escrowTermsChecked) {
      setFormError('Please confirm the LunchMate Escrow Terms & Conditions before verifying payment.');
      return;
    }
    if (!activeCharge?.txnId) {
      setFormError('No active YouPI checkout order found in database. Please select a plan first.');
      return;
    }
    const cleanUtr = utrInput.replace(/\D/g, '');
    if (!isZeroPayable && cleanUtr.length !== 12) {
      setFormError('Enter the exact 12-digit UPI UTR reference number from your UPI app after paying.');
      return;
    }

    setIsVerifying(true);
    try {
      await onVerifyYoupiPayment({
        txnId: activeCharge.txnId,
        utrNumber: cleanUtr,
        amount: activeCharge.amount,
      });
      setUtrInput('');
    } catch (err) {
      setFormError(err?.message || 'Unable to verify payment with database.');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleCancelClick = async () => {
    if (!onCancelPendingPayment) return;
    setFormError('');
    setIsCancelling(true);
    try {
      await onCancelPendingPayment(activeCharge?.txnId);
    } finally {
      setIsCancelling(false);
    }
  };

  const planMeta = activeCharge || selectedCheckoutPlan?.plan || null;
  const breakdown = selectedCheckoutPlan?.breakdown || null;
  const grossAmount = activeCharge?.grossAmount ?? breakdown?.grossTotal ?? 0;
  const walletUsed = activeCharge?.walletUsed ?? breakdown?.walletCreditUsed ?? 0;
  const payableAmount = activeCharge?.amount ?? breakdown?.finalPayable ?? 0;

  return (
    <div id="payments-escrow-page" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Top Status Banner (Matches DB Truth: Paid vs Pending vs Not Paid) */}
      <div
        className="card reveal"
        style={{
          padding: '22px 26px',
          borderRadius: 22,
          border: hasActiveSubscription && !activeCharge
            ? '1.5px solid rgba(16,185,129,0.4)'
            : activeCharge
              ? '1.5px solid rgba(249,115,22,0.45)'
              : (darkMode ? '1px solid rgba(255,255,255,0.12)' : '1px solid #CBD5E1'),
          background: hasActiveSubscription && !activeCharge
            ? (darkMode ? 'linear-gradient(135deg, rgba(16,185,129,0.14) 0%, rgba(12,15,26,0.9) 100%)' : 'linear-gradient(135deg, #ECFDF5 0%, #FFFFFF 100%)')
            : activeCharge
              ? (darkMode ? 'linear-gradient(135deg, rgba(249,115,22,0.14) 0%, rgba(12,15,26,0.9) 100%)' : 'linear-gradient(135deg, #FFF7ED 0%, #FFFFFF 100%)')
              : undefined,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 16,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 14,
              background: hasActiveSubscription && !activeCharge
                ? 'linear-gradient(135deg, #10B981, #059669)'
                : activeCharge
                  ? 'linear-gradient(135deg, #F97316, #EA580C)'
                  : 'rgba(100,116,139,0.2)',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            {hasActiveSubscription && !activeCharge ? <CheckCircle2 size={24} /> : activeCharge ? <Clock size={24} /> : <Wallet size={24} />}
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h3 style={{ margin: 0, fontSize: '1.35rem', fontFamily: 'var(--font-display)', color: 'var(--text-heading)' }}>
                YouPI &amp; LunchMate Escrow Wallet
              </h3>
              <span
                data-testid="db-payment-status-badge"
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 900,
                  padding: '3px 10px',
                  borderRadius: 99,
                  background: hasActiveSubscription
                    ? 'rgba(16,185,129,0.16)'
                    : activeCharge
                      ? 'rgba(249,115,22,0.16)'
                      : 'rgba(239,68,68,0.12)',
                  color: hasActiveSubscription ? '#10B981' : activeCharge ? '#EA580C' : '#EF4444',
                }}
              >
                {hasActiveSubscription
                  ? (activeCharge ? 'ACTIVE • RENEWAL PENDING' : 'PAID & ESCROW LOCKED')
                  : activeCharge
                    ? 'NOT PAID • AWAITING YOUPI'
                    : 'NOT PAID • NO ACTIVE PASS'}
              </span>
            </div>
            <p style={{ margin: '4px 0 0 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              {activeCharge
                ? `Complete YouPI payment of ₹${payableAmount} for ${activeCharge.planName || 'your selected pass'} to activate daily tiffin dispatch.`
                : hasActiveSubscription
                  ? `${parentProfile?.subscriptionPlan} is paid and active (${parentProfile?.passRemainingDays} school days left).`
                  : 'Select a subscription plan first, pay into the LunchMate Escrow Wallet via YouPI, and start daily deliveries.'}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div
            style={{
              background: darkMode ? 'rgba(59,130,246,0.14)' : '#EFF6FF',
              border: '1px solid rgba(59,130,246,0.3)',
              color: '#2563EB',
              borderRadius: 12,
              padding: '7px 14px',
              fontSize: '0.82rem',
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Wallet size={15} />
            <span>Escrow Wallet: ₹{parentProfile?.walletBalance || 0}</span>
          </div>

          <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#0D9488' }}>
            ✓ Auto-Synced
          </span>
        </div>
      </div>

      {dbSyncError && (
        <div
          style={{
            background: 'rgba(239,68,68,0.1)',
            border: '1px solid rgba(239,68,68,0.35)',
            color: '#EF4444',
            padding: '12px 16px',
            borderRadius: 14,
            fontSize: '0.84rem',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <AlertCircle size={18} style={{ flexShrink: 0 }} />
          <span>{dbSyncError}</span>
        </div>
      )}

      {/* Main Checkout Section (Pending Unpaid Charge) */}
      {activeCharge ? (
        <div className="lm-split-2-1" style={{ alignItems: 'start' }}>
          {/* Left: YouPI Payment Widget */}
          <div
            className="card"
            style={{
              padding: '24px',
              borderRadius: 22,
              border: '1.5px solid rgba(249,115,22,0.35)',
              display: 'flex',
              flexDirection: 'column',
              gap: 18,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <div style={{ fontSize: '0.72rem', fontWeight: 900, color: '#F97316', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  Step 2 of 2 • YouPI 0% Fee Pay-In
                </div>
                <h4 style={{ margin: '2px 0 0 0', fontSize: '1.15rem', fontWeight: 900, color: 'var(--text-heading)' }}>
                  Pay ₹{payableAmount} to LunchMate Escrow Wallet
                </h4>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', fontWeight: 800, color: secondsLeft > 0 ? '#EF4444' : '#64748B' }}>
                <Clock size={14} />
                <span>{secondsLeft > 0 ? `Session expires in ${mins}:${secs}` : 'Session active'}</span>
              </div>
            </div>

            {!isZeroPayable && (
              <>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, 1fr)',
                    gap: 6,
                    background: darkMode ? 'rgba(0,0,0,0.3)' : '#F1F5F9',
                    padding: 4,
                    borderRadius: 12,
                  }}
                >
                  {[
                    { id: 'qr', label: 'YouPI QR', icon: QrCode },
                    { id: 'apps', label: 'UPI Apps', icon: Smartphone },
                    { id: 'utr', label: 'Enter UTR', icon: CheckCircle2 },
                  ].map((tab) => {
                    const Icon = tab.icon;
                    const active = paymentMode === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setPaymentMode(tab.id)}
                        style={{
                          background: active ? '#F97316' : 'transparent',
                          color: active ? '#FFFFFF' : 'var(--text-muted)',
                          border: 'none',
                          borderRadius: 9,
                          padding: '9px 8px',
                          fontSize: '0.78rem',
                          fontWeight: 800,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 6,
                        }}
                      >
                        <Icon size={14} />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {paymentMode === 'qr' && (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 14,
                      background: darkMode ? 'rgba(0,0,0,0.28)' : '#F8FAFC',
                      border: darkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E2E8F0',
                      borderRadius: 18,
                      padding: 20,
                    }}
                  >
                    <UpiQrCode value={upiIntent} amount={payableAmount} size={184} />

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        width: '100%',
                        background: darkMode ? 'rgba(255,255,255,0.04)' : '#FFFFFF',
                        border: darkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E2E8F0',
                        borderRadius: 12,
                        padding: '8px 14px',
                        boxSizing: 'border-box',
                        gap: 8,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ fontSize: '0.78rem' }}>
                        <span style={{ color: 'var(--text-muted)' }}>Escrow VPA: </span>
                        <strong style={{ fontFamily: 'monospace', color: 'var(--text-heading)' }}>{escrowVpa}</strong>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyVpa}
                        style={{
                          background: copiedVpa ? '#10B981' : 'rgba(249,115,22,0.16)',
                          color: copiedVpa ? '#FFF' : '#EA580C',
                          border: 'none',
                          borderRadius: 8,
                          padding: '4px 10px',
                          fontSize: '0.74rem',
                          fontWeight: 800,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        {copiedVpa ? <Check size={12} /> : <Copy size={12} />}
                        <span>{copiedVpa ? 'Copied' : 'Copy UPI ID'}</span>
                      </button>
                    </div>
                  </div>
                )}

                {paymentMode === 'apps' && (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 12,
                      background: darkMode ? 'rgba(0,0,0,0.28)' : '#F8FAFC',
                      border: darkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E2E8F0',
                      borderRadius: 18,
                      padding: 18,
                    }}
                  >
                    <div className="lm-grid-2-compact">
                      {UPI_APPS.map((app) => (
                        <button
                          key={app.id}
                          type="button"
                          onClick={() => setSelectedApp(app.id)}
                          style={{
                            textAlign: 'left',
                            padding: '12px 14px',
                            borderRadius: 12,
                            background: selectedApp === app.id
                              ? (darkMode ? 'rgba(249,115,22,0.18)' : '#FFF7ED')
                              : (darkMode ? 'rgba(255,255,255,0.04)' : '#FFFFFF'),
                            border: selectedApp === app.id ? '1.5px solid #F97316' : (darkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #CBD5E1'),
                            cursor: 'pointer',
                          }}
                        >
                          <div style={{ fontWeight: 800, fontSize: '0.88rem', color: 'var(--text-heading)' }}>{app.name}</div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{app.subtitle}</div>
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={handleLaunchUpiApp}
                      style={{
                        background: 'rgba(59,130,246,0.14)',
                        border: '1px solid rgba(59,130,246,0.35)',
                        color: '#2563EB',
                        borderRadius: 12,
                        padding: '10px 14px',
                        fontWeight: 800,
                        fontSize: '0.84rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 8,
                      }}
                    >
                      <ExternalLink size={15} />
                      <span>Open {UPI_APPS.find((a) => a.id === selectedApp)?.name} to Pay ₹{payableAmount}</span>
                    </button>
                  </div>
                )}

                <label
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 10,
                    padding: '10px 12px',
                    borderRadius: 12,
                    background: darkMode ? 'rgba(249,115,22,0.08)' : '#FFF7ED',
                    border: `1px solid ${escrowTermsChecked ? 'rgba(16,185,129,0.45)' : 'rgba(249,115,22,0.35)'}`,
                    cursor: 'pointer',
                    fontSize: '0.75rem',
                    lineHeight: 1.4,
                    color: darkMode ? '#E2E8F0' : '#334155',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={escrowTermsChecked}
                    onChange={(e) => {
                      setEscrowTermsChecked(e.target.checked);
                      if (e.target.checked) setFormError('');
                    }}
                    style={{ marginTop: 2, accentColor: '#F97316', cursor: 'pointer' }}
                  />
                  <span>
                    I accept the <strong>LunchMate Escrow Policy</strong>: 1-way morning delivery, 1-week daily same-driver trial, 9:00 PM previous-day leave cutoff, and Gate-OTP 85%/15% settlement.
                  </span>
                </label>

                {/* Always show 12-Digit UTR Confirmation Form below QR / Apps / UTR tabs */}
                <form
                  onSubmit={handleVerifySubmit}
                  style={{
                    background: darkMode ? 'rgba(16,185,129,0.06)' : '#F8FAFC',
                    border: darkMode ? '1px solid rgba(16,185,129,0.25)' : '1px solid #CBD5E1',
                    borderRadius: 16,
                    padding: 16,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <label
                    htmlFor="youpi-utr-input"
                    style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-heading)' }}
                  >
                    After paying via UPI, enter your 12-digit UTR / Reference Number to verify &amp; activate:
                  </label>
                  <input
                    id="youpi-utr-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={12}
                    value={utrInput}
                    onChange={(e) => {
                      setUtrInput(e.target.value.replace(/\D/g, '').slice(0, 12));
                      setFormError('');
                    }}
                    placeholder="Enter 12-digit UTR (e.g. 431209845671)"
                    style={{
                      width: '100%',
                      padding: '12px 14px',
                      borderRadius: 12,
                      border: `1.5px solid ${formError ? '#EF4444' : (darkMode ? 'rgba(255,255,255,0.16)' : '#CBD5E1')}`,
                      background: darkMode ? 'rgba(0,0,0,0.4)' : '#FFFFFF',
                      color: 'var(--text-heading)',
                      fontFamily: 'monospace',
                      fontSize: '1rem',
                      fontWeight: 800,
                      letterSpacing: '0.08em',
                      boxSizing: 'border-box',
                    }}
                  />

                  {formError && (
                    <div style={{ color: '#EF4444', fontSize: '0.78rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <AlertCircle size={14} />
                      <span>{formError}</span>
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 4 }}>
                    <button
                      type="submit"
                      disabled={isVerifying || isCancelling}
                      className="btn-saffron card-lift"
                      style={{
                        flex: 1,
                        minWidth: 220,
                        justifyContent: 'center',
                        padding: '13px 18px',
                        borderRadius: 12,
                        fontWeight: 900,
                        fontSize: '0.92rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      {isVerifying ? (
                        <>
                          <CircularSpinner size={16} color="#FFFFFF" />
                          <span>Verifying Payment in DB...</span>
                        </>
                      ) : (
                        <>
                          <Lock size={16} />
                          <span>Verify ₹{payableAmount} &amp; Start Pass</span>
                          <ArrowRight size={16} />
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleCancelClick}
                      disabled={isVerifying || isCancelling}
                      style={{
                        background: 'transparent',
                        border: '1px solid rgba(239,68,68,0.4)',
                        color: '#EF4444',
                        borderRadius: 12,
                        padding: '12px 16px',
                        fontWeight: 800,
                        fontSize: '0.82rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <XCircle size={15} />
                      <span>{isCancelling ? 'Cancelling...' : 'Cancel / Change Plan'}</span>
                    </button>
                  </div>
                </form>
              </>
            )}

            {isZeroPayable && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div
                  style={{
                    background: 'rgba(16,185,129,0.1)',
                    border: '1px solid rgba(16,185,129,0.35)',
                    borderRadius: 14,
                    padding: 16,
                    fontSize: '0.86rem',
                    color: darkMode ? '#A7F3D0' : '#065F46',
                    fontWeight: 700,
                  }}
                >
                  Your LunchMate Escrow Wallet Rollover balance (₹{walletUsed}) covers 100% of this plan (₹{grossAmount}). No UPI transfer needed!
                </div>
                {formError && <div style={{ color: '#EF4444', fontSize: '0.8rem', fontWeight: 700 }}>{formError}</div>}
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={handleVerifySubmit}
                    disabled={isVerifying}
                    className="btn-emerald"
                    style={{ flex: 1, justifyContent: 'center', padding: '13px 18px', borderRadius: 12, fontWeight: 900 }}
                  >
                    {isVerifying ? 'Activating in DB...' : 'Activate Pass Using Wallet Rollover (₹0) →'}
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelClick}
                    style={{
                      background: 'transparent',
                      border: '1px solid rgba(239,68,68,0.4)',
                      color: '#EF4444',
                      borderRadius: 12,
                      padding: '12px 16px',
                      fontWeight: 800,
                      cursor: 'pointer',
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right: Order & Escrow Breakdown */}
          <div className="card" style={{ padding: 22, borderRadius: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ fontSize: '0.78rem', fontWeight: 900, textTransform: 'uppercase', color: '#F97316' }}>
              Escrow Order Breakdown
            </div>
            <div style={{ fontSize: '1.05rem', fontWeight: 900, color: 'var(--text-heading)' }}>
              {planMeta?.planName || planMeta?.name || 'LunchMate Pass'}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Transaction Ref:</span>
                <strong style={{ fontFamily: 'monospace', color: 'var(--text-heading)' }}>{activeCharge.txnId}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Student / School:</span>
                <strong style={{ color: 'var(--text-heading)' }}>{parentProfile?.studentName || 'Student'}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Gross Plan Fee:</span>
                <strong>₹{grossAmount}</strong>
              </div>
              {walletUsed > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#10B981', fontWeight: 800 }}>
                  <span>Wallet Rollover Used:</span>
                  <span>-₹{walletUsed}</span>
                </div>
              )}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  borderTop: darkMode ? '1px dashed rgba(255,255,255,0.16)' : '1px dashed #CBD5E1',
                  paddingTop: 10,
                  marginTop: 4,
                  fontSize: '1rem',
                  fontWeight: 900,
                  color: 'var(--text-heading)',
                }}
              >
                <span>Net Payable (YouPI):</span>
                <span style={{ color: '#F97316' }}>₹{payableAmount}</span>
              </div>
            </div>

            <div
              style={{
                background: 'rgba(16,185,129,0.08)',
                border: '1px solid rgba(16,185,129,0.28)',
                borderRadius: 12,
                padding: 12,
                fontSize: '0.76rem',
                color: darkMode ? '#A7F3D0' : '#065F46',
                lineHeight: 1.45,
                display: 'flex',
                gap: 8,
              }}
            >
              <ShieldCheck size={17} color="#10B981" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                Funds stay locked in the LunchMate Escrow Wallet until the verified rider completes the Double OTP handshake at the school gate.
              </span>
            </div>
          </div>
        </div>
      ) : hasActiveSubscription ? (
        /* Paid & Active Receipt Card */
        <div
          className="card"
          style={{
            padding: 28,
            borderRadius: 22,
            border: '1.5px solid rgba(16,185,129,0.4)',
            display: 'flex',
            flexDirection: 'column',
            gap: 18,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14 }}>
            <div>
              <div style={{ fontSize: '0.76rem', fontWeight: 900, color: '#10B981', textTransform: 'uppercase' }}>
                Verified in PostgreSQL • Ready for Daily Dispatch
              </div>
              <h4 style={{ margin: '4px 0 0 0', fontSize: '1.3rem', fontWeight: 900, color: 'var(--text-heading)' }}>
                {parentProfile?.subscriptionPlan}
              </h4>
            </div>
            <button
              type="button"
              onClick={onStartDelivery}
              className="btn-emerald card-lift"
              style={{
                padding: '13px 22px',
                borderRadius: 14,
                fontWeight: 900,
                fontSize: '0.94rem',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <span>Start Daily Delivery (Mark Food Ready)</span>
              <ArrowRight size={17} />
            </button>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: 12,
            }}
          >
            {[
              { label: 'Payment Status', value: 'PAID & ACTIVE', color: '#10B981' },
              { label: 'Remaining Days', value: `${parentProfile?.passRemainingDays || 0} School Days`, color: '#F97316' },
              { label: 'Verified UTR Ref', value: parentProfile?.lastUtrNumber || 'Wallet Escrow', color: 'var(--text-heading)' },
              { label: 'Escrow Locked', value: `₹${parentProfile?.escrowLockedAmount || 0}`, color: '#10B981' },
            ].map((item) => (
              <div
                key={item.label}
                style={{
                  background: darkMode ? 'rgba(255,255,255,0.04)' : '#F8FAFC',
                  border: darkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E2E8F0',
                  borderRadius: 14,
                  padding: '12px 14px',
                }}
              >
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase' }}>
                  {item.label}
                </div>
                <div style={{ fontSize: '0.98rem', fontWeight: 900, color: item.color, marginTop: 4, fontFamily: item.label.includes('UTR') ? 'monospace' : 'inherit' }}>
                  {item.value}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* No Plan Selected / Unpaid Empty State */
        <div
          className="card"
          style={{
            padding: '42px 28px',
            borderRadius: 22,
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 14,
          }}
        >
          <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'rgba(249,115,22,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#F97316' }}>
            <Wallet size={30} />
          </div>
          <h4 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 900, color: 'var(--text-heading)' }}>
            No Active Paid Pass in Database
          </h4>
          <p style={{ margin: 0, maxWidth: 460, fontSize: '0.86rem', color: 'var(--text-muted)', lineHeight: 1.55 }}>
            Choose a 5-day Trial, 20-day Standard, VIP, or Quarterly plan first. You will be routed back here to pay via YouPI into the LunchMate Escrow Wallet.
          </p>
          <button
            type="button"
            onClick={onOpenPlanSelection}
            className="btn-saffron card-lift"
            style={{ padding: '12px 24px', borderRadius: 14, fontWeight: 900, display: 'flex', alignItems: 'center', gap: 8 }}
          >
            <span>Select a Subscription Plan</span>
            <ArrowRight size={16} />
          </button>
        </div>
      )}

      {/* Database Payment & Wallet Ledger */}
      <div className="card" style={{ padding: 24, borderRadius: 22 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
          <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 900, color: 'var(--text-heading)' }}>
            Database YouPI &amp; Escrow Wallet Ledger
          </h4>
          <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 700 }}>
            {dbSyncState === 'synced' ? '✓ Synchronized with PostgreSQL' : dbSyncState === 'error' ? '⚠ Database Sync Pending' : 'Live Ledger'}
          </span>
        </div>

        <div className="lm-table-scroll">
          <table className="premium-table">
            <thead>
              <tr>
                <th>Txn ID</th>
                <th>Plan / Type</th>
                <th>YouPI Paid</th>
                <th>Wallet Used</th>
                <th>UTR Reference</th>
                <th>DB Status</th>
              </tr>
            </thead>
            <tbody>
              {dbTransactions.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: '24px 12px', color: 'var(--text-muted)', fontSize: '0.86rem' }}>
                    No YouPI or Escrow Wallet transactions recorded in database yet for this account.
                  </td>
                </tr>
              ) : (
                dbTransactions.map((txn) => (
                  <tr key={txn.txnId}>
                    <td style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: '0.78rem' }}>{txn.txnId}</td>
                    <td style={{ fontWeight: 700 }}>{txn.planName || txn.type}</td>
                    <td style={{ fontWeight: 800, color: '#F97316' }}>₹{txn.amount}</td>
                    <td>{txn.walletUsed > 0 ? `₹${txn.walletUsed}` : '—'}</td>
                    <td style={{ fontFamily: 'monospace' }}>{txn.utrNumber || '—'}</td>
                    <td>
                      <span
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          padding: '3px 9px',
                          borderRadius: 6,
                          background: txn.status === 'VERIFIED_ESCROW_LOCKED'
                            ? 'rgba(16,185,129,0.15)'
                            : txn.status === 'PENDING_UPI_PAYMENT'
                              ? 'rgba(249,115,22,0.15)'
                              : 'rgba(100,116,139,0.15)',
                          color: txn.status === 'VERIFIED_ESCROW_LOCKED'
                            ? '#10B981'
                            : txn.status === 'PENDING_UPI_PAYMENT'
                              ? '#EA580C'
                              : '#64748B',
                        }}
                      >
                        {txn.status === 'VERIFIED_ESCROW_LOCKED'
                          ? 'PAID (ESCROW LOCKED)'
                          : txn.status === 'PENDING_UPI_PAYMENT'
                            ? 'NOT PAID (PENDING)'
                            : txn.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default ParentPaymentsTab;
