import React, { useState, useEffect, useRef } from 'react';
import {
  Bell, CheckCircle2, Clock, MapPin, Navigation, Phone,
  ShieldCheck, Utensils, Volume2, VolumeX, Sparkles, Sliders, AlertTriangle
} from 'lucide-react';
import { useAppState } from '../context/AppStateContext';
import { ORDER_STATUSES, normalizeOrderStatus } from '../utils/deliveryConstants';
import { LiveMapTracker } from './LiveMapTracker';
import { LinearIndeterminateBar } from './ui/Loaders';

// Web Audio API 30-Second Arrival Bell Chime
const playBellChime = () => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return () => {};
    const ctx = new AudioCtx();
    let isClosed = false;

    const triggerDoubleChime = () => {
      if (isClosed || ctx.state === 'closed') return;
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        Promise.resolve(ctx.resume()).catch(() => {});
      }
      const now = ctx.currentTime;
      [880, 1046.5].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.18);
        gain.gain.setValueAtTime(0.22, now + idx * 0.18);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.18 + 1.2);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.18);
        osc.stop(now + idx * 0.18 + 1.2);
      });
    };

    triggerDoubleChime();
    const interval = setInterval(triggerDoubleChime, 2400);
    const stopTimeout = setTimeout(() => {
      clearInterval(interval);
    }, 30000);

    return () => {
      if (isClosed) return;
      isClosed = true;
      clearInterval(interval);
      clearTimeout(stopTimeout);
      if (ctx.state !== 'closed' && typeof ctx.close === 'function') {
        try {
          Promise.resolve(ctx.close()).catch(() => {});
        } catch {}
      }
    };
  } catch {
    return () => {};
  }
};

export const DeliveryProcedureLifecycle = ({ order, school, onComplete, darkMode }) => {
  const {
    updateOrderStatus,
    markFoodReady,
    verifyPickupOtp,
    verifyDeliveryOtp,
    showToast,
    parentProfile,
    updateParentProfile,
    isFoodReadyWithinCutoff,
  } = useAppState() || {};

  const STATUS = ORDER_STATUSES;
  const currentStatus = normalizeOrderStatus(order?.status || STATUS.WAITING_DRIVER);

  const driverName = order?.driverName || parentProfile?.assignedDriverName || 'Verified Delivery Partner';
  const driverInitials = driverName
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'LM';
  const driverPhone = order?.driverPhone || parentProfile?.assignedDriverPhone || '';
  const driverVehicle = order?.driverVehicle || parentProfile?.assignedDriverVehicle || 'Verified Two-Wheeler';
  const driverRating = order?.driverRating || parentProfile?.assignedDriverRating || 4.9;
  const gateOtpValue = order?.gateOtp || order?.deliveryOtp || '';
  const lunchBellTime = order?.lunchTime || parentProfile?.lunchTime || '12:30 PM';
  const cutoffCheck = typeof isFoodReadyWithinCutoff === 'function'
    ? isFoodReadyWithinCutoff(lunchBellTime)
    : { withinWindow: true };
  const withinCutoff = typeof cutoffCheck === 'object' ? (cutoffCheck?.withinWindow !== false) : Boolean(cutoffCheck);

  const [bellActive, setBellActive] = useState(false);
  const bellStopRef = useRef(null);
  const [waitingSeconds, setWaitingSeconds] = useState(600);
  const [graceSeconds, setGraceSeconds] = useState(120);
  const [isGraceActive, setIsGraceActive] = useState(false);
  const [penaltyApplied, setPenaltyApplied] = useState(false);
  const [showSimSandbox, setShowSimSandbox] = useState(false);

  // 30s Arrival Bell Alarm when driver arrives at doorstep
  useEffect(() => {
    if (currentStatus === STATUS.AT_DOORSTEP) {
      setBellActive(true);
      const stopSound = playBellChime();
      bellStopRef.current = stopSound;

      const bellTimer = setTimeout(() => {
        setBellActive(false);
        if (bellStopRef.current) bellStopRef.current();
      }, 30000);

      return () => {
        clearTimeout(bellTimer);
        if (bellStopRef.current) bellStopRef.current();
      };
    }
    if (bellStopRef.current) {
      bellStopRef.current();
      bellStopRef.current = null;
    }
    setBellActive(false);
    return undefined;
  }, [currentStatus, STATUS.AT_DOORSTEP]);

  // Waiting Countdown Timer (10 Mins + 2 Mins Grace)
  useEffect(() => {
    if (currentStatus !== STATUS.AT_DOORSTEP) return undefined;

    const timer = setInterval(() => {
      setWaitingSeconds((prev) => {
        if (prev > 1) return prev - 1;
        setIsGraceActive(true);
        return 0;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [currentStatus, STATUS.AT_DOORSTEP]);

  // Grace Period Countdown & ₹10 Penalty Fee
  useEffect(() => {
    if (currentStatus !== STATUS.AT_DOORSTEP || !isGraceActive || penaltyApplied) return undefined;

    const graceTimer = setInterval(() => {
      setGraceSeconds((prev) => {
        if (prev > 1) return prev - 1;
        setPenaltyApplied(true);
        const todayStr = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
        const penaltyEntry = {
          date: `Today (${todayStr})`,
          amount: 10,
          reason: `Driver Waiting Fee (Exceeded 10 min pickup window on ${todayStr})`,
          compulsory: true,
        };
        const existingPending = parentProfile?.pendingDues || [];
        if (typeof updateParentProfile === 'function') {
          updateParentProfile({ pendingDues: [...existingPending, penaltyEntry] });
        }
        if (typeof showToast === 'function') {
          showToast('10-minute waiting exceeded! ₹10 driver waiting fee added to next payment.', 'error');
        }
        return 0;
      });
    }, 1000);

    return () => clearInterval(graceTimer);
  }, [currentStatus, isGraceActive, penaltyApplied, parentProfile, updateParentProfile, showToast, STATUS.AT_DOORSTEP]);

  const handleStopBell = () => {
    if (bellStopRef.current) {
      bellStopRef.current();
      bellStopRef.current = null;
    }
    setBellActive(false);
  };

  const formatTime = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const handleVerifyPickupHandover = (enteredOtp) => {
    const code = enteredOtp || order?.pickupOtp;
    if (code && verifyPickupOtp && verifyPickupOtp(order.id, code)) {
      handleStopBell();
    }
  };

  const handleVerifyGateDelivery = (enteredGateOtp) => {
    const code = enteredGateOtp || gateOtpValue;
    if (code && verifyDeliveryOtp && verifyDeliveryOtp(order.id, code)) {
      if (onComplete) setTimeout(onComplete, 1200);
    }
  };

  const STEPS = [
    { id: 1, key: 'waiting', label: '1. Driver Confirm' },
    { id: 2, key: 'ready', label: '2. Food Ready' },
    { id: 3, key: 'enroute', label: '3. En Route Home' },
    { id: 4, key: 'doorstep', label: '4. At Doorstep & OTP' },
    { id: 5, key: 'transit', label: '5. To School Gate' },
    { id: 6, key: 'gate', label: '6. Gate OTP (<100m)' },
  ];

  const getStepIndex = () => {
    if (currentStatus === STATUS.WAITING_DRIVER) return 0;
    if (currentStatus === STATUS.ASSIGNED || currentStatus === STATUS.FOOD_READY) return 1;
    if (currentStatus === STATUS.DRIVER_EN_ROUTE_HOME) return 2;
    if (currentStatus === STATUS.AT_DOORSTEP) return 3;
    if (currentStatus === STATUS.PICKED_UP) return 4;
    if (currentStatus === STATUS.AT_SCHOOL_GATE || currentStatus === STATUS.DELIVERED) return 5;
    return 0;
  };

  const activeStepIdx = getStepIndex();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Procedure Stepper Bar */}
      <div style={{
        background: darkMode ? '#121826' : '#FFFFFF',
        borderRadius: 18,
        padding: '14px 18px',
        border: darkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E2E8F0',
        boxShadow: darkMode ? '0 4px 20px rgba(0,0,0,0.3)' : '0 4px 16px rgba(0,0,0,0.04)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#EA580C', background: 'rgba(234,88,12,0.1)', padding: '3px 8px', borderRadius: 6 }}>
              LIVE DELIVERY SYNC
            </span>
            <span style={{ fontSize: '0.86rem', fontWeight: 800, color: 'var(--text-heading)' }}>
              Order {order.id} • {currentStatus}
            </span>
          </div>
          <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 700 }}>
            Step {activeStepIdx + 1} of 6
          </span>
        </div>

        <div className="lm-stepper-6">
          {STEPS.map((step, idx) => {
            const isDone = idx < activeStepIdx || currentStatus === STATUS.DELIVERED;
            const isCurrent = idx === activeStepIdx && currentStatus !== STATUS.DELIVERED;
            return (
              <div
                key={step.id}
                style={{
                  padding: '7px 6px',
                  borderRadius: 8,
                  textAlign: 'center',
                  background: isCurrent
                    ? '#EA580C'
                    : isDone
                      ? (darkMode ? 'rgba(16,185,129,0.18)' : '#ECFDF5')
                      : (darkMode ? 'rgba(255,255,255,0.04)' : '#F1F5F9'),
                  color: isCurrent ? '#FFF' : isDone ? '#10B981' : 'var(--text-muted)',
                  fontSize: '0.68rem',
                  fontWeight: 800,
                  border: isCurrent
                    ? '1.5px solid #EA580C'
                    : isDone
                      ? '1px solid rgba(16,185,129,0.3)'
                      : '1px solid transparent',
                  transition: 'all 0.25s ease',
                }}
              >
                {step.label}
              </div>
            );
          })}
        </div>
      </div>

      {/* WAITING_DRIVER: Waiting for verified driver acceptance in DriverDashboard */}
      {currentStatus === STATUS.WAITING_DRIVER && (
        <div className="card-lift" style={{
          background: darkMode ? 'linear-gradient(135deg, #101625 0%, #172033 100%)' : '#FFFFFF',
          borderRadius: 22,
          padding: '34px 28px',
          textAlign: 'center',
          border: '1.5px solid #F97316',
          boxShadow: '0 12px 36px rgba(249,115,22,0.15)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 16,
        }}>
          <div style={{ position: 'relative', width: 72, height: 72 }}>
            <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: 'rgba(249,115,22,0.25)', animation: 'ping 1.8s cubic-bezier(0, 0, 0.2, 1) infinite' }} />
            <div style={{ width: 72, height: 72, borderRadius: '50%', background: 'linear-gradient(135deg, #F97316, #EA580C)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FFF', position: 'relative', zIndex: 2 }}>
              <Bell size={32} />
            </div>
          </div>

          <div>
            <div style={{ display: 'inline-block', background: 'rgba(249,115,22,0.12)', color: '#EA580C', fontSize: '0.78rem', fontWeight: 800, padding: '4px 12px', borderRadius: 99, marginBottom: 8 }}>
              STATUS: WAITING FOR VERIFIED DRIVER
            </div>
            <h3 style={{ margin: '0 0 6px 0', fontSize: '1.35rem', fontWeight: 900, color: 'var(--text-heading)' }}>
              Awaiting Driver Acceptance on Driver Portal
            </h3>
            <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-muted)', maxWidth: 480, lineHeight: 1.55 }}>
              Your request for <strong>{order.schoolName || parentProfile?.schoolName || 'your school'}</strong> is live in the Driver Portal. Once a KYC-verified driver accepts, your daily driver lock &amp; live GPS tracking begin immediately.
            </p>
            <LinearIndeterminateBar style={{ maxWidth: 260, margin: '10px auto 0' }} />
          </div>
        </div>
      )}

      {/* ASSIGNED or FOOD_READY: Show driver details + Food Ready action + fresh OTPs */}
      {(currentStatus === STATUS.ASSIGNED || currentStatus === STATUS.FOOD_READY) && (
        <div className="card-lift" style={{
          background: darkMode ? 'linear-gradient(135deg, #101625 0%, #172033 100%)' : '#FFFFFF',
          borderRadius: 22,
          padding: '28px',
          border: '1.5px solid #10B981',
          boxShadow: '0 12px 36px rgba(16,185,129,0.15)',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{ width: 50, height: 50, borderRadius: '50%', background: 'linear-gradient(135deg, #10B981, #059669)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FFF', fontWeight: 900, fontSize: '1.15rem' }}>
                {driverInitials}
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <h4 style={{ margin: 0, fontSize: '1.12rem', fontWeight: 900, color: 'var(--text-heading)' }}>
                    {driverName}
                  </h4>
                  <span style={{ background: 'rgba(16,185,129,0.15)', color: '#059669', fontSize: '0.72rem', fontWeight: 800, padding: '2px 8px', borderRadius: 6, display: 'flex', alignItems: 'center', gap: 4 }}>
                    <ShieldCheck size={13} /> Verified Partner
                  </span>
                </div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: 2 }}>
                  {driverVehicle} • {driverRating} ★
                </div>
              </div>
            </div>

            {driverPhone && (
              <a
                href={`tel:${driverPhone.replace(/\s+/g, '')}`}
                style={{
                  background: darkMode ? 'rgba(255,255,255,0.08)' : '#F1F5F9',
                  color: 'var(--text-heading)',
                  borderRadius: 12,
                  padding: '9px 16px',
                  fontWeight: 800,
                  fontSize: '0.82rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  textDecoration: 'none',
                }}
              >
                <Phone size={14} /> Call Driver
              </a>
            )}
          </div>

          <div style={{
            background: withinCutoff ? (darkMode ? 'rgba(16,185,129,0.08)' : '#ECFDF5') : (darkMode ? 'rgba(245,158,11,0.14)' : '#FFFBEB'),
            border: `1px solid ${withinCutoff ? 'rgba(16,185,129,0.35)' : 'rgba(245,158,11,0.45)'}`,
            borderRadius: 14,
            padding: '12px 16px',
            fontSize: '0.8rem',
            color: withinCutoff ? '#059669' : '#D97706',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}>
            <Clock size={16} style={{ flexShrink: 0 }} />
            <span>
              Food Ready Cutoff Reminder: Please mark &quot;Food Ready&quot; at least 45 mins before the {lunchBellTime} bell.
              {!withinCutoff && ' (Cutoff window is close — driver priority notified!)'}
            </span>
          </div>

          {currentStatus === STATUS.ASSIGNED ? (
            <button
              type="button"
              onClick={() => typeof markFoodReady === 'function' && markFoodReady(order.id)}
              className="btn-saffron card-lift"
              style={{ justifyContent: 'center', padding: '12px 20px', borderRadius: 12, fontWeight: 900, fontSize: '0.9rem' }}
            >
              <Utensils size={16} /> Mark Tiffin &quot;Food Ready&quot; (Generate Daily Pickup &amp; Gate OTPs)
            </button>
          ) : (
            <div style={{
              background: darkMode ? 'rgba(249,115,22,0.08)' : '#FFF7ED',
              border: '1px solid rgba(249,115,22,0.3)',
              borderRadius: 14,
              padding: '14px 18px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12,
            }}>
              <div>
                <div style={{ fontSize: '0.76rem', fontWeight: 900, color: '#EA580C', textTransform: 'uppercase' }}>
                  🍱 FOOD READY • FRESH DAILY OTPs GENERATED
                </div>
                <div style={{ fontSize: '0.84rem', color: 'var(--text-heading)', fontWeight: 700, marginTop: 2 }}>
                  {driverName} can now start heading to your doorstep.
                </div>
              </div>
              <div style={{ display: 'flex', gap: 10, fontFamily: 'monospace', fontWeight: 900, fontSize: '0.88rem' }}>
                <span style={{ background: darkMode ? '#1E293B' : '#FFF', padding: '6px 10px', borderRadius: 8, border: '1px solid #EA580C', color: '#EA580C' }}>
                  Pickup OTP: {order.pickupOtp || '—'}
                </span>
                <span style={{ background: darkMode ? '#1E293B' : '#FFF', padding: '6px 10px', borderRadius: 8, border: '1px solid #10B981', color: '#10B981' }}>
                  Gate OTP: {gateOtpValue || '—'}
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* DRIVER_EN_ROUTE_HOME */}
      {currentStatus === STATUS.DRIVER_EN_ROUTE_HOME && (
        <div className="card-lift" style={{
          background: darkMode ? 'linear-gradient(135deg, #241400 0%, #1A0D00 100%)' : '#FFF7ED',
          borderRadius: 22,
          padding: '28px',
          border: '2px solid #EA580C',
          boxShadow: '0 12px 36px rgba(234,88,12,0.2)',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 52, height: 52, borderRadius: '50%', background: '#EA580C', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FFF' }}>
                <Navigation size={26} />
              </div>
              <div>
                <div style={{ fontSize: '0.74rem', fontWeight: 900, color: '#EA580C', textTransform: 'uppercase' }}>
                  DRIVER EN ROUTE TO YOUR HOME
                </div>
                <h3 style={{ margin: '2px 0 0 0', fontSize: '1.25rem', fontWeight: 900, color: 'var(--text-heading)' }}>
                  {driverName} is heading to your doorstep
                </h3>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: 2 }}>
                  Keep hot lunchbox ready • Pickup OTP: <strong style={{ color: '#EA580C', fontFamily: 'monospace' }}>{order.pickupOtp}</strong>
                </div>
              </div>
            </div>
            {driverPhone && (
              <a
                href={`tel:${driverPhone.replace(/\s+/g, '')}`}
                style={{
                  background: darkMode ? 'rgba(255,255,255,0.1)' : '#FFFFFF',
                  color: 'var(--text-heading)',
                  border: '1px solid rgba(234,88,12,0.35)',
                  borderRadius: 10,
                  padding: '8px 14px',
                  fontSize: '0.8rem',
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
        </div>
      )}

      {/* AT_DOORSTEP: 30s Bell + 10m Waiting Timer + Dynamic Pickup OTP */}
      {currentStatus === STATUS.AT_DOORSTEP && (
        <div className="card-lift" style={{
          background: darkMode ? '#101625' : '#FFFFFF',
          borderRadius: 24,
          padding: '28px 24px',
          border: '2px solid #10B981',
          boxShadow: '0 16px 44px rgba(0,0,0,0.12)',
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{
                width: 54,
                height: 54,
                borderRadius: 16,
                background: bellActive ? '#EF4444' : '#10B981',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#FFF',
                animation: bellActive ? 'ping 1.5s infinite' : 'none',
              }}>
                <Bell size={26} />
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 900, color: 'var(--text-heading)' }}>
                    Driver Arrived at Your Doorstep!
                  </h3>
                  {bellActive && (
                    <span style={{ background: '#FEE2E2', color: '#DC2626', fontSize: '0.72rem', fontWeight: 900, padding: '3px 8px', borderRadius: 6, display: 'flex', alignItems: 'center', gap: 4 }}>
                      <Volume2 size={12} /> 30s Arrival Bell Active
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: 2 }}>
                  {driverName} is waiting outside {order.pickupAddress || parentProfile?.deliveryAddress || 'your pickup gate'}.
                </div>
              </div>
            </div>

            {bellActive && (
              <button
                type="button"
                onClick={handleStopBell}
                style={{
                  background: darkMode ? 'rgba(255,255,255,0.08)' : '#F1F5F9',
                  border: '1px solid var(--border-light)',
                  borderRadius: 10,
                  padding: '8px 14px',
                  fontSize: '0.78rem',
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  cursor: 'pointer',
                  color: 'var(--text-heading)',
                }}
              >
                <VolumeX size={14} /> Stop Bell Sound
              </button>
            )}
          </div>

          <div style={{
            background: isGraceActive ? (darkMode ? 'rgba(239,68,68,0.12)' : '#FEF2F2') : (darkMode ? 'rgba(16,185,129,0.08)' : '#F0FDF4'),
            border: isGraceActive ? '1.5px solid #EF4444' : '1px solid rgba(16,185,129,0.3)',
            borderRadius: 16,
            padding: '14px 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
          }}>
            <div>
              <div style={{ fontSize: '0.74rem', fontWeight: 800, color: isGraceActive ? '#DC2626' : '#059669', textTransform: 'uppercase' }}>
                {isGraceActive ? '⚠️ 10 MINUTES EXCEEDED — 2 MIN GRACE PERIOD' : '⏱️ PICKUP WAITING WINDOW'}
              </div>
              <div style={{ fontSize: '1.5rem', fontWeight: 900, color: isGraceActive ? '#DC2626' : 'var(--text-heading)', marginTop: 2 }}>
                {isGraceActive ? formatTime(graceSeconds) : formatTime(waitingSeconds)}
              </div>
            </div>
            {penaltyApplied && (
              <div style={{ background: '#EF4444', color: '#FFF', padding: '8px 14px', borderRadius: 10, fontSize: '0.78rem', fontWeight: 800 }}>
                +₹10 Driver Waiting Fee Added
              </div>
            )}
          </div>

          <div style={{
            background: darkMode ? 'rgba(255,255,255,0.03)' : '#F8FAFC',
            border: darkMode ? '1.5px solid rgba(234,88,12,0.35)' : '1.5px solid #FED7AA',
            borderRadius: 20,
            padding: '20px 22px',
            textAlign: 'center',
          }}>
            <div style={{ fontSize: '0.76rem', color: '#EA580C', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              SHARE THIS PICKUP OTP WITH {driverName.toUpperCase()}
            </div>

            <div style={{ display: 'flex', justifyContent: 'center', gap: 12, margin: '14px 0 10px' }}>
              {(order.pickupOtp || '----').split('').map((digit, i) => (
                <div
                  key={i}
                  style={{
                    width: 50,
                    height: 58,
                    borderRadius: 14,
                    background: darkMode ? '#1A2234' : '#FFFFFF',
                    border: '2px solid #EA580C',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '1.75rem',
                    fontWeight: 900,
                    color: '#EA580C',
                  }}
                >
                  {digit}
                </div>
              ))}
            </div>

            <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              {driverName} enters this dynamic OTP in the Driver Portal to confirm thermal bag pickup.
            </p>
          </div>
        </div>
      )}

      {/* PICKED_UP: Live Corridor Map + Off-Route Warning */}
      {currentStatus === STATUS.PICKED_UP && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{
            background: 'linear-gradient(135deg, #059669, #10B981)',
            color: '#FFF',
            borderRadius: 16,
            padding: '12px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Sparkles size={18} />
              </div>
              <div>
                <div style={{ fontSize: '0.88rem', fontWeight: 900 }}>
                  Pickup Complete • Tiffin Secured in Insulated Bag
                </div>
                <div style={{ fontSize: '0.76rem', opacity: 0.9 }}>
                  {driverName} is navigating directly to {school?.name || order.schoolName || 'destination school'} ({order?.distanceKm || 3.0} km corridor).
                </div>
              </div>
            </div>
          </div>

          <LiveMapTracker order={order} school={school} />
        </div>
      )}

      {/* AT_SCHOOL_GATE (<100m): Dynamic Gate Delivery OTP */}
      {currentStatus === STATUS.AT_SCHOOL_GATE && (
        <div className="card-lift" style={{
          background: darkMode ? '#101625' : '#FFFFFF',
          borderRadius: 24,
          padding: '28px 24px',
          border: '2px solid #EA580C',
          boxShadow: '0 16px 44px rgba(234,88,12,0.18)',
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ width: 54, height: 54, borderRadius: 16, background: '#EA580C', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FFF' }}>
              <MapPin size={28} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 900, color: 'var(--text-heading)' }}>
                  Driver Arrived at School Gate!
                </h3>
                <span style={{ background: '#FFEDD5', color: '#EA580C', fontSize: '0.72rem', fontWeight: 900, padding: '3px 8px', borderRadius: 6 }}>
                  Within 100 Meter Radius
                </span>
              </div>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: 2 }}>
                {driverName} has arrived at {school?.name || order.schoolName || 'School'} Security Gate.
              </div>
            </div>
          </div>

          <div style={{
            background: darkMode ? 'rgba(255,255,255,0.03)' : '#F8FAFC',
            border: darkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E2E8F0',
            borderRadius: 18,
            padding: '20px 22px',
            textAlign: 'center',
          }}>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase' }}>
              SCHOOL GATE DELIVERY OTP
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 12, margin: '12px 0 8px' }}>
              {(gateOtpValue || '----').split('').map((digit, i) => (
                <div
                  key={i}
                  style={{
                    width: 48,
                    height: 54,
                    borderRadius: 12,
                    background: darkMode ? '#1A2234' : '#FFFFFF',
                    border: '2px solid #10B981',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '1.6rem',
                    fontWeight: 900,
                    color: '#10B981',
                  }}
                >
                  {digit}
                </div>
              ))}
            </div>
            <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Share with Gate Security / Staff for {order.studentName || parentProfile?.studentName || 'Student'}
              {(order.classDept || parentProfile?.studentClass) ? ` (${order.classDept || parentProfile?.studentClass})` : ''}. Verification triggers daily pass deduction &amp; driver wallet credit.
            </p>
          </div>
        </div>
      )}

      {/* DELIVERED */}
      {currentStatus === STATUS.DELIVERED && (
        <div className="card-lift" style={{
          background: darkMode ? 'linear-gradient(135deg, #052618 0%, #061A12 100%)' : '#ECFDF5',
          borderRadius: 24,
          padding: '32px 26px',
          textAlign: 'center',
          border: '2px solid #10B981',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 14,
        }}>
          <div style={{ width: 64, height: 64, borderRadius: '50%', background: '#10B981', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FFF' }}>
            <CheckCircle2 size={34} />
          </div>
          <div>
            <div style={{ display: 'inline-block', background: 'rgba(16,185,129,0.2)', color: '#059669', fontSize: '0.78rem', fontWeight: 900, padding: '4px 14px', borderRadius: 99, marginBottom: 8 }}>
              GATE OTP VERIFIED • PASS DAY &amp; WALLET SETTLED
            </div>
            <h3 style={{ margin: '0 0 6px 0', fontSize: '1.35rem', fontWeight: 900, color: 'var(--text-heading)' }}>
              Tiffin Safely Handed Over at School Gate!
            </h3>
            <p style={{ margin: 0, fontSize: '0.88rem', color: darkMode ? '#E2E8F0' : '#475569', maxWidth: 480, lineHeight: 1.55 }}>
              Received at <strong>{order.schoolName || parentProfile?.schoolName || 'School Gate'}</strong>. Ready for the {lunchBellTime} lunch bell!
            </p>
          </div>
          {onComplete && (
            <button type="button" onClick={onComplete} className="btn-saffron card-lift" style={{ padding: '10px 24px', borderRadius: 12, fontWeight: 800, fontSize: '0.86rem' }}>
              Return to Dashboard Standby
            </button>
          )}
        </div>
      )}

      {/* Collapsed Testing Sandbox (Manual simulation only when explicitly opened) */}
      {currentStatus !== STATUS.DELIVERED && (
        <div style={{
          background: darkMode ? 'rgba(0,0,0,0.25)' : '#F8FAFC',
          border: '1px dashed rgba(148,163,184,0.4)',
          borderRadius: 14,
          padding: '10px 14px',
        }}>
          <button
            type="button"
            onClick={() => setShowSimSandbox((prev) => !prev)}
            style={{
              width: '100%',
              background: 'none',
              border: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              cursor: 'pointer',
              color: 'var(--text-muted)',
              fontSize: '0.76rem',
              fontWeight: 800,
              padding: 0,
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Sliders size={14} /> Single-Screen Testing Sandbox (Optional Simulation)
            </span>
            <span>{showSimSandbox ? '▲ Hide' : '▼ Expand'}</span>
          </button>

          {showSimSandbox && (
            <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--border-light)', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {currentStatus === STATUS.FOOD_READY && (
                <button type="button" onClick={() => updateOrderStatus(order.id, STATUS.DRIVER_EN_ROUTE_HOME)} className="btn-outline" style={{ fontSize: '0.74rem', padding: '6px 12px' }}>
                  Simulate En Route Home
                </button>
              )}
              {currentStatus === STATUS.DRIVER_EN_ROUTE_HOME && (
                <button type="button" onClick={() => updateOrderStatus(order.id, STATUS.AT_DOORSTEP)} className="btn-outline" style={{ fontSize: '0.74rem', padding: '6px 12px' }}>
                  Simulate Arrived at Doorstep
                </button>
              )}
              {currentStatus === STATUS.AT_DOORSTEP && (
                <button type="button" onClick={() => handleVerifyPickupHandover(order.pickupOtp)} className="btn-outline" style={{ fontSize: '0.74rem', padding: '6px 12px' }}>
                  Simulate Pickup OTP Handshake
                </button>
              )}
              {currentStatus === STATUS.PICKED_UP && (
                <button type="button" onClick={() => updateOrderStatus(order.id, STATUS.AT_SCHOOL_GATE)} className="btn-outline" style={{ fontSize: '0.74rem', padding: '6px 12px' }}>
                  Simulate School Gate Arrival (&lt;100m)
                </button>
              )}
              {currentStatus === STATUS.AT_SCHOOL_GATE && (
                <button type="button" onClick={() => handleVerifyGateDelivery(gateOtpValue)} className="btn-outline" style={{ fontSize: '0.74rem', padding: '6px 12px' }}>
                  Simulate Gate OTP Handshake
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
