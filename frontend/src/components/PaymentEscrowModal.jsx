import React, { useState, useEffect, useMemo } from 'react';
import {
  ShieldCheck, CheckCircle2, ArrowRight, X, Clock,
  Smartphone, QrCode, Copy, Check, ExternalLink, AlertCircle
} from 'lucide-react';
import { UpiQrCode } from './ui/UpiQrCode';
import { BlockingLoaderOverlay, CircularSpinner } from './ui/Loaders';
import { createYoupiEscrowCharge, verifyYoupiUtrPayment, cancelYoupiEscrowCharge } from '../services/paymentService';

/**
 * Fallback/quick-renewal escrow modal backed by real PostgreSQL YouPI charge & UTR verification.
 */
export const PaymentEscrowModal = ({
  isOpen,
  onClose,
  plan,
  breakdown,
  parentProfile,
  onPaymentSuccess,
  darkMode = true
}) => {
  const [paymentMode, setPaymentMode] = useState('qr');
  const [selectedApp, setSelectedApp] = useState('gpay');
  const [utrInput, setUtrInput] = useState('');
  const [utrError, setUtrError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [copiedVpa, setCopiedVpa] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(900);
  const [chargeData, setChargeData] = useState(null);
  const [verifiedData, setVerifiedData] = useState(null);
  const [termsAccepted, setTermsAccepted] = useState(false);

  useEffect(() => {
    if (!isOpen || !plan || !breakdown) {
      setIsSuccess(false);
      setIsProcessing(false);
      setTimerSeconds(900);
      setPaymentMode('qr');
      setUtrInput('');
      setUtrError('');
      setChargeData(null);
      setVerifiedData(null);
      setTermsAccepted(false);
      return undefined;
    }

    const interval = setInterval(() => {
      setTimerSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [isOpen, plan, breakdown]);

  useEffect(() => {
    if (!isOpen || !plan || !breakdown || !termsAccepted || chargeData) return undefined;

    let active = true;
    createYoupiEscrowCharge({
      parentPhone: parentProfile?.parentPhone,
      parentName: parentProfile?.parentName,
      studentName: parentProfile?.studentName,
      schoolName: parentProfile?.schoolName,
      schoolDistrict: parentProfile?.schoolDistrict,
      lunchTime: parentProfile?.lunchTime,
      distanceKm: breakdown?.totalDistance || parentProfile?.distanceKm || 3.0,
      plan,
      termsAccepted: true,
    })
      .then((res) => {
        if (active) setChargeData(res);
      })
      .catch((err) => {
        if (active) setUtrError(err?.message || 'Unable to initialize YouPI checkout in database.');
      });

    return () => {
      active = false;
    };
  }, [isOpen, plan, breakdown, termsAccepted, chargeData, parentProfile?.parentPhone]);

  const doorstepLabel = useMemo(() => {
    if (parentProfile?.addressDetails?.doorStreet && parentProfile?.addressDetails?.areaVillage) {
      return `${parentProfile.addressDetails.doorStreet}, ${parentProfile.addressDetails.areaVillage}`;
    }
    if (parentProfile?.deliveryAddress) {
      return parentProfile.deliveryAddress.split(' - ')[0];
    }
    return 'Registered Doorstep Pickup';
  }, [parentProfile]);

  const schoolLabel = parentProfile?.schoolName || 'Destination School';
  const totalDistance = breakdown?.totalDistance || parentProfile?.distanceKm || 3.0;

  if (!isOpen || !plan || !breakdown) return null;

  const minutes = Math.floor(timerSeconds / 60);
  const seconds = timerSeconds % 60;
  const formattedTime = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  const payableAmount = chargeData?.amount ?? breakdown.finalPayable;
  const escrowVpa = chargeData?.upiVpa || 'lunchmate.escrow@icici';
  const activeTxnId = chargeData?.charge?.txnId || '';
  const upiDeepLink =
    chargeData?.upiDeepLink ||
    chargeData?.upiIntentString ||
    `upi://pay?pa=${encodeURIComponent(escrowVpa)}&pn=LunchMate%20Escrow&am=${Number(payableAmount || 0).toFixed(2)}&cu=INR&tn=${encodeURIComponent(plan.name || 'LunchMate Pass')}`;

  const handleCopyVpa = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(escrowVpa);
      setCopiedVpa(true);
      setTimeout(() => setCopiedVpa(false), 2200);
    }
  };

  const handleDismissUnpaid = async () => {
    if (activeTxnId && parentProfile?.parentPhone) {
      cancelYoupiEscrowCharge({ parentPhone: parentProfile.parentPhone, txnId: activeTxnId }).catch(() => {});
    }
    onClose();
  };

  const handlePay = async () => {
    setUtrError('');
    if (!termsAccepted) {
      setUtrError('Please accept the LunchMate Terms & Conditions before proceeding.');
      return;
    }
    const cleanUtr = utrInput.replace(/\D/g, '');
    if (Number(payableAmount) > 0 && cleanUtr.length !== 12) {
      setUtrError('Please enter your genuine 12-digit UPI UTR reference number.');
      return;
    }

    setIsProcessing(true);
    try {
      let txnIdToVerify = activeTxnId;
      if (!txnIdToVerify) {
        const created = await createYoupiEscrowCharge({
          parentPhone: parentProfile?.parentPhone,
          parentName: parentProfile?.parentName,
          studentName: parentProfile?.studentName,
          schoolName: parentProfile?.schoolName,
          schoolDistrict: parentProfile?.schoolDistrict,
          lunchTime: parentProfile?.lunchTime,
          distanceKm: totalDistance,
          plan,
          termsAccepted: true,
        });
        setChargeData(created);
        txnIdToVerify = created?.charge?.txnId;
      }

      const verified = await verifyYoupiUtrPayment({
        parentPhone: parentProfile?.parentPhone,
        txnId: txnIdToVerify,
        utrNumber: cleanUtr,
        amount: payableAmount,
      });

      if (!verified?.verified && !verified?.isPaid) {
        throw new Error(verified?.message || 'Backend payment verification was not confirmed.');
      }

      setVerifiedData(verified);
      setIsSuccess(true);
    } catch (err) {
      setIsSuccess(false);
      setUtrError(err?.message || 'YouPI payment verification failed. Status remains Unpaid.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCompleteAndGo = () => {
    if (onPaymentSuccess && (verifiedData?.isPaid || verifiedData?.verified)) {
      onPaymentSuccess({
        plan,
        breakdown,
        txnId: verifiedData?.data?.txnId || activeTxnId,
        utrNumber: verifiedData?.data?.utrNumber || utrInput.replace(/\D/g, ''),
        termsAcceptedAt: new Date().toISOString(),
        dbResponse: verifiedData,
      });
    }
    onClose();
  };

  const UPI_APPS = [
    { id: 'gpay', name: 'Google Pay', subtitle: 'Pay with Tez UPI' },
    { id: 'phonepe', name: 'PhonePe', subtitle: 'Fast UPI Payment' },
    { id: 'paytm', name: 'Paytm UPI', subtitle: 'Instant Wallet & UPI' },
    { id: 'bhim', name: 'BHIM UPI', subtitle: 'NPCI Official App' },
  ];

  return (
    <div
      onClick={() => { if (!isProcessing && !isSuccess) handleDismissUnpaid(); }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999999,
        background: 'rgba(0, 0, 0, 0.82)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px 16px',
        overflowY: 'auto',
        boxSizing: 'border-box',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(94vw, 500px)',
          margin: 'auto',
          maxHeight: 'min(92dvh, 840px)',
          overflowY: 'auto',
          background: darkMode ? 'linear-gradient(150deg, #1C130D 0%, #111520 100%)' : 'linear-gradient(150deg, #FFFFFF 0%, #FFF9F3 100%)',
          border: '1.5px solid rgba(249, 115, 22, 0.4)',
          borderRadius: 24,
          boxShadow: '0 24px 60px rgba(0,0,0,0.65)',
          padding: 'clamp(16px, 3.5vw, 24px)',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
          position: 'relative',
          boxSizing: 'border-box',
        }}
      >
        <BlockingLoaderOverlay
          isVisible={isProcessing}
          darkMode={darkMode}
          title="Verifying YouPI Payment with Database..."
          subtitle="Checking UTR uniqueness and locking pass in LunchMate Escrow"
        />

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: darkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(0,0,0,0.06)', paddingBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: 'linear-gradient(135deg, #10B981, #059669)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FFF' }}>
              <ShieldCheck size={20} />
            </div>
            <div>
              <div style={{ fontSize: '0.98rem', fontWeight: 900, color: darkMode ? '#FEFEFE' : '#0F172A' }}>
                LunchMate Escrow Checkout
              </div>
              <div style={{ fontSize: '0.72rem', color: '#10B981', fontWeight: 700 }}>
                ⚡ YouPI 0% Pay-In • PostgreSQL Verified
              </div>
            </div>
          </div>

          {!isProcessing && !isSuccess && (
            <button type="button" onClick={handleDismissUnpaid} style={{ background: 'rgba(255,255,255,0.08)', border: 'none', color: '#CBD5E1', width: 30, height: 30, borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }} title="Close modal">
              <X size={16} />
            </button>
          )}
        </div>

        {!isSuccess ? (
          <>
            <div style={{ background: darkMode ? 'rgba(255,255,255,0.03)' : '#F8FAFC', borderRadius: 16, padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '0.96rem', fontWeight: 900, color: '#F97316' }}>{plan.name}</span>
                <span style={{ fontSize: '0.76rem', background: 'rgba(16,185,129,0.15)', color: '#10B981', padding: '2px 8px', borderRadius: 6, fontWeight: 800 }}>{plan.days} Days</span>
              </div>
              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                {doorstepLabel} ➔ {schoolLabel} ({totalDistance} km)
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 900, fontSize: '1.02rem', paddingTop: 6, borderTop: '1px dashed rgba(148,163,184,0.3)' }}>
                <span>Total Payable via Escrow:</span>
                <span style={{ color: '#F97316' }}>₹{payableAmount}</span>
              </div>
            </div>

            {Number(payableAmount) > 0 && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, background: darkMode ? 'rgba(0,0,0,0.3)' : '#F1F5F9', padding: 4, borderRadius: 12 }}>
                  {[
                    { id: 'qr', label: 'YouPI QR', icon: QrCode },
                    { id: 'apps', label: 'UPI Apps', icon: Smartphone },
                    { id: 'utr', label: '12-Digit UTR', icon: CheckCircle2 },
                  ].map((tab) => {
                    const Icon = tab.icon;
                    const active = paymentMode === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setPaymentMode(tab.id)}
                        style={{ background: active ? '#F97316' : 'transparent', color: active ? '#FFF' : 'var(--text-muted)', border: 'none', borderRadius: 9, padding: '8px 6px', fontSize: '0.74rem', fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}
                      >
                        <Icon size={13} /> {tab.label}
                      </button>
                    );
                  })}
                </div>

                {paymentMode === 'qr' && (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', fontSize: '0.74rem', fontWeight: 800 }}>
                      <span style={{ color: 'var(--text-muted)' }}>SCAN WITH ANY UPI APP</span>
                      <span style={{ color: '#EF4444' }}><Clock size={12} /> {formattedTime}</span>
                    </div>
                    {termsAccepted ? (
                      <>
                        <UpiQrCode value={upiDeepLink} amount={payableAmount} size={160} />
                        <a
                          href={upiDeepLink}
                          style={{ fontSize: '0.76rem', fontWeight: 800, color: '#2563EB', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 5 }}
                        >
                          <ExternalLink size={13} /> Open UPI App Directly (₹{payableAmount})
                        </a>
                      </>
                    ) : (
                      <div style={{ width: '100%', padding: '18px 14px', borderRadius: 14, border: '1.5px dashed rgba(249,115,22,0.45)', background: darkMode ? 'rgba(249,115,22,0.08)' : '#FFF7ED', textAlign: 'center', fontSize: '0.8rem', fontWeight: 700, color: '#EA580C' }}>
                        Accept the Terms &amp; Conditions below to generate your live YouPI QR &amp; Escrow deep-link.
                      </div>
                    )}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', fontSize: '0.76rem', padding: '6px 10px', borderRadius: 10, background: 'rgba(148,163,184,0.1)' }}>
                      <strong style={{ fontFamily: 'monospace' }}>{escrowVpa}</strong>
                      <button type="button" onClick={handleCopyVpa} style={{ border: 'none', background: copiedVpa ? '#10B981' : '#F97316', color: '#FFF', borderRadius: 6, padding: '3px 8px', fontSize: '0.7rem', fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}>
                        {copiedVpa ? <Check size={11} /> : <Copy size={11} />}
                        {copiedVpa ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  </div>
                )}

                {paymentMode === 'apps' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div className="lm-grid-2-compact">
                      {UPI_APPS.map((app) => (
                        <div key={app.id} onClick={() => setSelectedApp(app.id)} style={{ padding: '10px 12px', borderRadius: 12, border: selectedApp === app.id ? '1.5px solid #F97316' : '1px solid rgba(148,163,184,0.25)', cursor: 'pointer' }}>
                          <div style={{ fontWeight: 800, fontSize: '0.84rem' }}>{app.name}</div>
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{app.subtitle}</div>
                        </div>
                      ))}
                    </div>
                    {termsAccepted ? (
                      <a href={upiDeepLink} style={{ textAlign: 'center', fontSize: '0.8rem', fontWeight: 800, color: '#2563EB', textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                        <ExternalLink size={14} /> Launch UPI App to Pay ₹{payableAmount}
                      </a>
                    ) : (
                      <div style={{ textAlign: 'center', fontSize: '0.76rem', fontWeight: 700, color: '#EA580C' }}>
                        Accept Terms &amp; Conditions below to unlock UPI App launch.
                      </div>
                    )}
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={utrInput}
                    onChange={(e) => {
                      setUtrInput(e.target.value.replace(/\D/g, '').slice(0, 12));
                      setUtrError('');
                    }}
                    placeholder="Enter 12-digit UTR after paying (e.g. 431209845671)"
                    maxLength={12}
                    style={{ width: '100%', padding: '11px 13px', borderRadius: 12, border: `1.5px solid ${utrError ? '#EF4444' : 'rgba(148,163,184,0.35)'}`, background: darkMode ? 'rgba(255,255,255,0.06)' : '#F8FAFC', color: darkMode ? '#FFF' : '#0F172A', fontFamily: 'monospace', fontWeight: 800, boxSizing: 'border-box' }}
                  />
                </div>
              </>
            )}

            <label
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 10,
                padding: '10px 12px',
                borderRadius: 12,
                background: darkMode ? 'rgba(249,115,22,0.08)' : '#FFF7ED',
                border: `1px solid ${termsAccepted ? 'rgba(16,185,129,0.45)' : 'rgba(249,115,22,0.35)'}`,
                cursor: 'pointer',
                fontSize: '0.75rem',
                lineHeight: 1.45,
                color: darkMode ? '#E2E8F0' : '#334155',
              }}
            >
              <input
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => {
                  setTermsAccepted(e.target.checked);
                  if (e.target.checked) setUtrError('');
                }}
                style={{ marginTop: 2, accentColor: '#F97316', cursor: 'pointer' }}
              />
              <span>
                I accept the <strong>LunchMate Escrow Terms &amp; Conditions</strong>: 1-way morning home-to-school tiffin delivery, 1-week daily same-driver trial (Day 1–7 evaluation), previous-day leave cutoff before 9:00 PM for wallet rollover, and Gate-OTP-verified 85%/15% daily escrow payout split.
              </span>
            </label>

            {utrError && (
              <div style={{ fontSize: '0.75rem', color: '#EF4444', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                <AlertCircle size={14} /> {utrError}
              </div>
            )}

            <button
              type="button"
              onClick={handlePay}
              disabled={isProcessing || !termsAccepted}
              className="btn-saffron card-lift"
              style={{ width: '100%', justifyContent: 'center', padding: '13px', borderRadius: 14, fontWeight: 900, fontSize: '0.94rem', display: 'flex', alignItems: 'center', gap: 8, opacity: (!termsAccepted || isProcessing) ? 0.6 : 1, cursor: (!termsAccepted || isProcessing) ? 'not-allowed' : 'pointer' }}
            >
              {isProcessing ? <><CircularSpinner size={16} color="#FFFFFF" /><span>Verifying...</span></> : <><span>Verify ₹{payableAmount} &amp; Activate Pass</span><ArrowRight size={17} /></>}
            </button>
          </>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 14, padding: '8px 0' }}>
            <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'linear-gradient(135deg, #10B981, #059669)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FFF' }}>
              <CheckCircle2 size={38} />
            </div>
            <div style={{ fontSize: '1.3rem', fontWeight: 900 }}>Payment Verified &amp; Locked!</div>
            <div style={{ fontSize: '0.8rem', color: '#10B981', fontWeight: 700 }}>
              UTR: {verifiedData?.data?.utrNumber} • Ref: {verifiedData?.data?.txnId}
            </div>
            <button type="button" onClick={handleCompleteAndGo} className="btn-saffron card-lift" style={{ width: '100%', justifyContent: 'center', padding: '13px', borderRadius: 14, fontWeight: 900 }}>
              <span>Start Daily Delivery →</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default PaymentEscrowModal;
