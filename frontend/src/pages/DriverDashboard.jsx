import React, { useState, useEffect } from 'react';
import { useAppState } from '../context/AppStateContext';
import { ORDER_STATUSES, normalizeOrderStatus } from '../utils/deliveryConstants';
import {
  Navigation, Key, MapPin, Power, FileText, Phone, CheckCircle,
  Clock, ShieldCheck, CalendarOff, Wallet, AlertTriangle, X
} from 'lucide-react';
import { DriverHeroVisual } from '../components/DriverHeroVisual';
import { DriverActiveRide } from '../components/DriverActiveRide';
import { AuroraBackdrop, GlassCard } from '../components/ui/GoldenHourGlass';
import { fetchDriverWalletFromDb } from '../services/authService';
import {
  DriverParentsTab,
  DriverFloaterTab,
  DriverReportsTab,
  DriverGuideTab,
  DriverWalletBreakdownModal,
} from '../components/driver/DriverPortalTabs';

const useScrollReveal = (dependency) => {
  useEffect(() => {
    const selectors = '.reveal, .reveal-left, .reveal-right, .reveal-scale, .reveal-up';
    const els = document.querySelectorAll(selectors);
    els.forEach((el) => el.classList.remove('is-visible'));

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.05, rootMargin: '0px 0px -20px 0px' });

    const timer = setTimeout(() => {
      els.forEach((el) => observer.observe(el));
    }, 50);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, [dependency]);
};

export const DriverDashboard = () => {
  const {
    drivers = [],
    activeDriverId,
    currentUser,
    toggleDriverOnline,
    submitDriverKycDocs,
    requestDriverWithdrawal,
    orders = [],
    acceptOrder,
    showToast,
    verifyPickupOtp,
    verifyDeliveryOtp,
    updateOrderStatus,
    driverWalletBalance = 0,
    driverWalletLedger = [],
    subscriptionRouteRequests = [],
    confirmSubscriptionDriver,
    toggleBackupDriverFallback,
    tomorrowLeaveStudents = [],
    parentProfile,
  } = useAppState() || {};

  const STATUS = ORDER_STATUSES;
  const normStatus = normalizeOrderStatus;

  const isRealDriverSession = String(currentUser?.role || '').toUpperCase() === 'DRIVER';
  const activeDriver =
    drivers.find((d) => d.id === activeDriverId) ||
    (isRealDriverSession
      ? {
          id: currentUser.id,
          name: currentUser.name || 'Driver',
          phone: currentUser.phone || '',
          vehicle: 'Two-Wheeler EV',
          vehicleModel: '',
          licenseNumber: '',
          area: 'Chennai',
          rating: 5.0,
          status: 'Pending Verification',
          isOnline: false,
          walletBalance: 0,
          documents: {},
        }
      : drivers[0] || {
          id: 'DRV-101',
          name: 'Verified Partner',
          vehicle: 'Two-Wheeler EV',
          area: 'Chennai',
          rating: 4.9,
          status: 'Verified',
          isOnline: true,
          documents: {},
        });

  const [isOnline, setIsOnline] = useState(Boolean(activeDriver.isOnline));
  const [showKycModal, setShowKycModal] = useState(false);
  const [kycVehicleModel, setKycVehicleModel] = useState(activeDriver.vehicleModel || activeDriver.vehicle || '');
  const [kycLicenseNumber, setKycLicenseNumber] = useState(activeDriver.licenseNumber || '');
  const [kycArea, setKycArea] = useState(activeDriver.area || 'Chennai');
  const [kycAadhaarFile, setKycAadhaarFile] = useState(null);
  const [kycPanFile, setKycPanFile] = useState(null);
  const [kycLicenseFile, setKycLicenseFile] = useState(null);
  const [kycSubmitting, setKycSubmitting] = useState(false);
  const [kycError, setKycError] = useState('');

  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawUpi, setWithdrawUpi] = useState('');
  const [withdrawSubmitting, setWithdrawSubmitting] = useState(false);
  const [withdrawError, setWithdrawError] = useState('');

  const [showActiveRideConsole, setShowActiveRideConsole] = useState(false);
  const [inputPickupOtp, setInputPickupOtp] = useState('');
  const [inputDeliveryOtp, setInputDeliveryOtp] = useState('');
  const [activeTab, setActiveTab] = useState('home');
  const [walletBreakdownOpen, setWalletBreakdownOpen] = useState(false);
  const [dbTripCredits, setDbTripCredits] = useState([]);
  const [dbAssignedRoutes, setDbAssignedRoutes] = useState([]);

  useEffect(() => {
    setIsOnline(Boolean(activeDriver.isOnline));
  }, [activeDriver.isOnline]);

  useEffect(() => {
    if (!isRealDriverSession) return undefined;
    let active = true;
    fetchDriverWalletFromDb()
      .then((res) => {
        if (!active || !res?.success) return;
        if (Array.isArray(res.tripCredits)) setDbTripCredits(res.tripCredits);
        if (Array.isArray(res.assignedRoutes)) setDbAssignedRoutes(res.assignedRoutes);
      })
      .catch(() => {});
    return () => { active = false; };
  }, [isRealDriverSession, activeTab]);

  useEffect(() => {
    if (showKycModal) {
      setKycVehicleModel(activeDriver.vehicleModel || activeDriver.vehicle || '');
      setKycLicenseNumber(activeDriver.licenseNumber || '');
      setKycArea(activeDriver.area || 'Chennai');
      setKycError('');
    }
  }, [showKycModal, activeDriver.vehicleModel, activeDriver.vehicle, activeDriver.licenseNumber, activeDriver.area]);

  useEffect(() => {
    const handleHash = () => {
      if (window.location.hash) {
        const hash = window.location.hash.replace('#', '');
        if (['home', 'parents', 'floater', 'reports', 'earnings', 'guide', 'history'].includes(hash)) {
          setActiveTab(hash);
        }
      }
    };
    window.addEventListener('hashchange', handleHash);
    handleHash();
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  const assignedOrder = orders.find(
    (o) => o.driverId === activeDriver.id && normStatus(o.status) !== STATUS.DELIVERED
  );
  const availableOrders = orders.filter(
    (o) =>
      [STATUS.WAITING_DRIVER, STATUS.FOOD_READY].includes(normStatus(o.status)) &&
      !o.driverId
  );
  const completedOrders = orders.filter(
    (o) => o.driverId === activeDriver.id && normStatus(o.status) === STATUS.DELIVERED
  );
  const pendingRouteRequests = subscriptionRouteRequests.filter(
    (r) =>
      (r.status === 'WAITING_DRIVER' || r.status === 'NEEDS_FLOATER' || r.needsMain || r.needsFloater) &&
      r.driverId !== activeDriver.id &&
      r.backupDriverId !== activeDriver.id
  );

  // Derive earnings & stats dynamically from settled orders & ledger (zero hardcoded ₹1,420/₹850/₹570)
  const emergencyEarnings = completedOrders
    .filter((o) => o.paymentMode === 'emergency')
    .reduce((sum, o) => sum + Math.round((Number(o.price) || 0) * 0.85), 0);
  const subscriptionEarnings = completedOrders
    .filter((o) => o.paymentMode !== 'emergency')
    .reduce((sum, o) => sum + Math.round((Number(o.price) || 0) * 0.85), 0);
  const totalSettledFromOrders = emergencyEarnings + subscriptionEarnings;
  const walletDisplayBalance = Number(driverWalletBalance) || totalSettledFromOrders;
  const tripsCompletedCount = completedOrders.length;

  useScrollReveal(`${activeDriverId}-${assignedOrder ? 'assigned' : 'free'}-${activeTab}`);

  const handleToggleOnline = () => {
    if (activeDriver.status !== 'Verified') {
      showToast('Verification pending KYC review! You cannot go online.', 'error');
      return;
    }
    const nextOnline = !isOnline;
    setIsOnline(nextOnline);
    if (typeof toggleDriverOnline === 'function') {
      toggleDriverOnline(activeDriver.id);
    } else {
      showToast(
        nextOnline ? 'Driver status: Online & receiving nearby requests!' : 'Driver status: Offline',
        nextOnline ? 'success' : 'info'
      );
    }
  };

  const handleKycSubmit = async (e) => {
    e.preventDefault();
    setKycError('');
    if (!kycAadhaarFile && !kycPanFile && !kycLicenseFile && !activeDriver.documents?.aadhaar) {
      setKycError('Please select at least one document file (PDF, PNG, or JPG up to 5MB).');
      return;
    }
    const formData = new FormData();
    if (kycVehicleModel.trim()) formData.append('vehicleModel', kycVehicleModel.trim());
    if (kycLicenseNumber.trim()) formData.append('licenseNumber', kycLicenseNumber.trim());
    if (kycArea.trim()) formData.append('area', kycArea.trim());
    if (kycAadhaarFile) formData.append('aadhaar', kycAadhaarFile);
    if (kycPanFile) formData.append('pan', kycPanFile);
    if (kycLicenseFile) formData.append('license', kycLicenseFile);

    setKycSubmitting(true);
    try {
      await submitDriverKycDocs(formData);
      setKycAadhaarFile(null);
      setKycPanFile(null);
      setKycLicenseFile(null);
      setShowKycModal(false);
    } catch (err) {
      setKycError(err?.message || 'Failed to upload KYC documents.');
    } finally {
      setKycSubmitting(false);
    }
  };

  const handleWithdrawSubmit = async (e) => {
    e.preventDefault();
    setWithdrawError('');
    const amt = Math.round(Number(withdrawAmount));
    if (!Number.isFinite(amt) || amt <= 0) {
      setWithdrawError('Enter a valid withdrawal amount greater than ₹0.');
      return;
    }
    if (amt > walletDisplayBalance) {
      setWithdrawError(`Amount exceeds available wallet balance (₹${walletDisplayBalance}).`);
      return;
    }
    if (!/^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(withdrawUpi.trim())) {
      setWithdrawError('Enter a valid UPI ID (e.g. driver@okaxis).');
      return;
    }
    setWithdrawSubmitting(true);
    try {
      await requestDriverWithdrawal({ amount: amt, upiId: withdrawUpi.trim() });
      setWithdrawAmount('');
      setWithdrawUpi('');
    } catch (err) {
      setWithdrawError(err?.message || 'Withdrawal failed.');
    } finally {
      setWithdrawSubmitting(false);
    }
  };

  const handlePickupOtpSubmit = (e) => {
    e.preventDefault();
    if (assignedOrder && verifyPickupOtp && verifyPickupOtp(assignedOrder.id, inputPickupOtp.trim())) {
      setInputPickupOtp('');
      setShowActiveRideConsole(true);
    }
  };

  const handleDeliveryOtpSubmit = (e) => {
    e.preventDefault();
    if (assignedOrder && verifyDeliveryOtp && verifyDeliveryOtp(assignedOrder.id, inputDeliveryOtp.trim())) {
      setInputDeliveryOtp('');
    }
  };

  if (showActiveRideConsole && assignedOrder) {
    return (
      <DriverActiveRide
        order={assignedOrder}
        onBack={() => setShowActiveRideConsole(false)}
      />
    );
  }

  const assignedStatus = assignedOrder ? normStatus(assignedOrder.status) : null;
  const trialDay = Math.min(7, Math.max(1, Number(parentProfile?.trialDay) || 1));

  return (
    <div className="lm-aurora-shell" style={{ minHeight: '100dvh', padding: 'clamp(16px, 3vw, 40px) 0 calc(64px + env(safe-area-inset-bottom, 0px))' }}>
      <AuroraBackdrop />
      <div className="noise-overlay" />

      <div className="container" style={{ position: 'relative', zIndex: 1 }}>
        {/* Hero Section */}
        <div className="lm-hero-grid" style={{ marginBottom: 'clamp(32px, 5vw, 60px)', marginTop: 16 }}>
          <div>
            <div className="section-badge reveal" style={{ marginBottom: 20, background: 'rgba(13,148,136,0.1)', color: '#0D9488', borderColor: 'rgba(13,148,136,0.2)' }}>
              Driver Portal
            </div>

            <div className="reveal reveal-delay-1" style={{ marginBottom: 16 }}>
              <h1 style={{ fontSize: 'clamp(1.9rem, 4.8vw, 3.2rem)', fontFamily: 'var(--font-display)', fontWeight: 700, color: 'var(--text-heading)', margin: 0, lineHeight: 1.05 }}>
                {activeDriver.name}
              </h1>
            </div>

            <p className="reveal reveal-delay-2" style={{ color: 'var(--text-muted)', fontSize: '1.05rem', maxWidth: 440, marginBottom: 22, lineHeight: 1.6 }}>
              Vehicle: <strong style={{ color: 'var(--text-heading)' }}>{activeDriver.vehicle}</strong><br />
              Area: {activeDriver.area} <br />
              Rating: ⭐ <strong style={{ color: '#F97316' }}>{activeDriver.rating}</strong>
            </p>

            {/* 1-Week Trial & Same Driver Lock Badge */}
            {parentProfile?.routeConfirmedByDriver && parentProfile?.assignedDriverId === activeDriver.id && (
              <div
                data-testid="driver-trial-badge"
                style={{
                  marginBottom: 20,
                  padding: '10px 14px',
                  borderRadius: 12,
                  background: 'rgba(13,148,136,0.1)',
                  border: '1px solid rgba(13,148,136,0.3)',
                  color: '#0D9488',
                  fontSize: '0.8rem',
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 10,
                }}
              >
                <span>🔒 1-Week Driver Trial (Day {trialDay}/7) — Evaluate daily &amp; Continue or Switch Driver</span>
                {typeof toggleBackupDriverFallback === 'function' && (
                  <button
                    type="button"
                    onClick={() => toggleBackupDriverFallback(!parentProfile?.isUsingBackupDriver, 'Driver marked unavailable for today')}
                    style={{
                      background: parentProfile?.isUsingBackupDriver ? '#10B981' : '#F97316',
                      color: '#FFF',
                      border: 'none',
                      borderRadius: 8,
                      padding: '5px 10px',
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                    }}
                  >
                    {parentProfile?.isUsingBackupDriver ? 'Resume Regular Route' : 'Unavailable Today (Assign Backup)'}
                  </button>
                )}
              </div>
            )}

            <div className="reveal reveal-delay-3" style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={handleToggleOnline}
                style={{
                  background: isOnline ? '#15803D' : 'var(--bg-card)',
                  border: isOnline ? 'none' : '1.5px solid var(--border-medium)',
                  color: isOnline ? 'white' : 'var(--text-heading)',
                  padding: '14px 32px',
                  borderRadius: 99,
                  fontWeight: 700,
                  fontFamily: 'var(--font-ui)',
                  fontSize: '0.95rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  boxShadow: isOnline ? '0 8px 32px rgba(21,128,61,0.3)' : 'var(--shadow-sm)',
                }}
              >
                <Power size={18} /> {isOnline ? 'ONLINE & READY' : 'OFFLINE'}
              </button>

              <button type="button" onClick={() => setShowKycModal(true)} className="btn-outline" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <FileText size={16} /> KYC Docs
              </button>
            </div>

            <div className="reveal reveal-delay-4" style={{ marginTop: 24, display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{
                background: activeDriver.status === 'Verified' ? 'rgba(21,128,61,0.1)' : 'rgba(249,115,22,0.1)',
                color: activeDriver.status === 'Verified' ? '#15803D' : '#F97316',
                border: activeDriver.status === 'Verified' ? '1px solid rgba(21,128,61,0.2)' : '1px solid rgba(249,115,22,0.2)',
                fontSize: '0.72rem',
                padding: '4px 12px',
                borderRadius: 99,
                fontWeight: 700,
                letterSpacing: '0.06em',
              }}>
                {activeDriver.status === 'Verified' ? '✅ ' : '⚠️ '}
                {(activeDriver.status || 'Pending').toUpperCase()}
              </span>
            </div>
          </div>

          <div className="reveal-scale">
            <DriverHeroVisual />
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="reveal reveal-delay-1 lm-tab-bar" style={{ marginBottom: 30, borderBottom: '1px solid var(--border-light)', paddingBottom: 14 }}>
          {[
            { id: 'home', label: '🗺️ Route Dashboard', grad: 'linear-gradient(135deg, #0D9488 0%, #0F766E 100%)', accent: '#0D9488', glow: 'rgba(13,148,136,0.34)' },
            { id: 'parents', label: '👨‍👩‍👧 Parents & Students', grad: 'linear-gradient(135deg, #8B5CF6 0%, #6D28D9 100%)', accent: '#8B5CF6', glow: 'rgba(139,92,246,0.34)' },
            { id: 'floater', label: '🛟 Backup Driver Cover', grad: 'linear-gradient(135deg, #F97316 0%, #EA580C 100%)', accent: '#F97316', glow: 'rgba(249,115,22,0.34)' },
            { id: 'reports', label: '📊 Reports (3–9 PM)', grad: 'linear-gradient(135deg, #10B981 0%, #059669 100%)', accent: '#10B981', glow: 'rgba(16,185,129,0.34)' },
            { id: 'earnings', label: '💰 App Wallet', grad: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)', accent: '#F59E0B', glow: 'rgba(245,158,11,0.34)' },
            { id: 'guide', label: '📘 Driver Guide & Rates', grad: 'linear-gradient(135deg, #3B82F6 0%, #2563EB 100%)', accent: '#3B82F6', glow: 'rgba(59,130,246,0.34)' },
            { id: 'history', label: `📜 History (${completedOrders.length})`, grad: 'linear-gradient(135deg, #EC4899 0%, #DB2777 100%)', accent: '#EC4899', glow: 'rgba(236,72,153,0.34)' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                window.location.hash = tab.id;
              }}
              style={{
                background: activeTab === tab.id ? tab.grad : 'rgba(255,255,255,0.06)',
                border: activeTab === tab.id ? '1px solid transparent' : `1.5px solid ${tab.accent}35`,
                color: activeTab === tab.id ? '#FFFFFF' : tab.accent,
                padding: '10px 20px',
                borderRadius: 99,
                fontSize: '0.88rem',
                fontFamily: 'var(--font-ui)',
                fontWeight: 800,
                cursor: 'pointer',
                boxShadow: activeTab === tab.id ? `0 8px 22px ${tab.glow}` : 'none',
                transition: 'all 0.2s ease',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div id="lm-tab-panel" style={{ scrollMarginTop: 96 }} />
        {/* TAB 1: HOME */}
        {activeTab === 'home' && (
          <div className="reveal">
            {/* Dynamic Stats Grid (Golden Hour Glass) */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: 22, marginBottom: 32 }}>
              <GlassCard accent="driver" className="reveal-scale reveal-delay-2 card-lift" style={{ padding: 26 }}>
                <span style={{ color: 'var(--text-muted)', fontSize: '0.84rem', fontWeight: 700 }}>Deliveries Completed</span>
                <div className="lm-mono" style={{ fontSize: '2.4rem', fontWeight: 800, color: '#0D9488', margin: '8px 0 4px' }}>
                  {tripsCompletedCount} <span style={{ fontSize: '1.1rem', fontWeight: 600 }}>Trips</span>
                </div>
                <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Gate OTP verified handovers</span>
              </GlassCard>

              <GlassCard
                accent="wallet"
                clay
                role="button"
                tabIndex={0}
                onClick={() => setWalletBreakdownOpen(true)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setWalletBreakdownOpen(true); }}
                className="reveal-scale reveal-delay-3 card-lift"
                style={{ padding: 26, textAlign: 'left', cursor: 'pointer' }}
              >
                <span style={{ color: 'var(--text-muted)', fontSize: '0.84rem', fontWeight: 700 }}>Driver App Wallet Balance (Tap for Student List)</span>
                <div data-testid="driver-wallet-balance" className="lm-mono" style={{ fontSize: '2.4rem', fontWeight: 800, color: '#F97316', margin: '8px 0 4px' }}>
                  ₹{walletDisplayBalance}
                </div>
                <span style={{ fontSize: '0.76rem', color: '#EA580C', fontWeight: 800 }}>Tap to inspect per-student credited drops →</span>
              </GlassCard>
            </div>

            {/* Tomorrow Leave / Skip List */}
            {tomorrowLeaveStudents.length > 0 && (
              <div
                data-testid="driver-tomorrow-leave-skip-list"
                className="card"
                style={{
                  padding: 22,
                  marginBottom: 28,
                  border: '1.5px solid rgba(234,88,12,0.4)',
                  background: 'rgba(234,88,12,0.06)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                  <CalendarOff size={20} color="#EA580C" />
                  <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#EA580C' }}>
                    Tomorrow&apos;s Leave / Skip Pickups ({tomorrowLeaveStudents.length})
                  </h3>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {tomorrowLeaveStudents.map((lv) => (
                    <div key={lv.id} style={{ padding: '10px 14px', borderRadius: 12, background: 'var(--bg-card)', border: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, fontSize: '0.84rem' }}>
                      <div>
                        <strong>{lv.studentName || 'Student'}</strong> ({lv.schoolName || 'School'}) • Parent: {lv.parentName || lv.parentPhone}
                      </div>
                      <span style={{ color: '#EA580C', fontWeight: 800 }}>
                        SKIP TOMORROW • {lv.holidayName || 'Parent Applied Leave'} ({lv.startDate})
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Pending Subscription Route Confirmations (Daily Same-Driver Lock) */}
            {pendingRouteRequests.length > 0 && (
              <div style={{ marginBottom: 32 }}>
                <h3 style={{ fontSize: '1.25rem', fontFamily: 'var(--font-display)', marginBottom: 16, color: 'var(--text-heading)' }}>
                  🔒 New Subscription Route Assignments ({pendingRouteRequests.length})
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 18 }}>
                  {pendingRouteRequests.map((req) => (
                    <div key={req.id} className="card" style={{ padding: 22, border: '1.5px solid rgba(13,148,136,0.4)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                        <span style={{ fontWeight: 800, color: '#0D9488', fontSize: '0.84rem' }}>{req.subscriptionPlan}</span>
                        <span style={{ fontWeight: 900, color: '#15803D' }}>₹{Math.round((req.dailyRate || 42) * 0.85)}/day</span>
                      </div>
                      <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginBottom: 14, display: 'flex', flexDirection: 'column', gap: 4 }}>
                        <div><strong>Student:</strong> {req.studentName} → {req.schoolName}</div>
                        <div><strong>Pickup:</strong> {req.pickupAddress} ({req.distanceKm || 3.0} km)</div>
                        <div><strong>Bell Time:</strong> {req.lunchTime}</div>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {(req.needsMain !== false && !req.driverId) && (
                          <button
                            type="button"
                            disabled={!isOnline || activeDriver.status !== 'Verified'}
                            onClick={() => typeof confirmSubscriptionDriver === 'function' && confirmSubscriptionDriver(activeDriver.id, req.id, 'MAIN')}
                            className="btn-teal"
                            style={{ width: '100%', justifyContent: 'center' }}
                          >
                            <ShieldCheck size={16} /> Accept as Main Driver (Start 1-Week Trial)
                          </button>
                        )}
                        {(req.needsFloater !== false && !req.backupDriverId) && (
                          <button
                            type="button"
                            disabled={!isOnline || activeDriver.status !== 'Verified'}
                            onClick={() => typeof confirmSubscriptionDriver === 'function' && confirmSubscriptionDriver(activeDriver.id, req.id, 'FLOATER')}
                            style={{
                              width: '100%',
                              justifyContent: 'center',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 8,
                              padding: '10px 14px',
                              borderRadius: 12,
                              fontWeight: 800,
                              fontSize: '0.84rem',
                              cursor: !isOnline || activeDriver.status !== 'Verified' ? 'not-allowed' : 'pointer',
                              border: '1.5px solid rgba(249,115,22,0.45)',
                              background: 'rgba(249,115,22,0.12)',
                              color: '#EA580C',
                            }}
                          >
                            <ShieldCheck size={16} /> Accept as Backup Driver (Standby Cover)
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Active Assigned Order */}
            {assignedOrder && (
              <div className="card reveal" style={{ padding: 'clamp(18px, 3.5vw, 36px)', marginBottom: 40, border: '2px solid rgba(13,148,136,0.4)', boxShadow: '0 16px 40px rgba(13,148,136,0.1)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 24 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <span className="animate-pulse-dot" style={{ width: 8, height: 8, borderRadius: '50%', background: '#0D9488', display: 'inline-block' }} />
                    <span style={{ color: '#0D9488', fontWeight: 700, fontSize: '0.8rem', letterSpacing: '0.08em' }}>
                      ACTIVE ASSIGNED • {assignedStatus}
                    </span>
                    <h3 style={{ fontSize: '1.25rem', fontFamily: 'var(--font-display)', color: 'var(--text-heading)' }}>{assignedOrder.id}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowActiveRideConsole(true)}
                    className="btn-primary"
                    style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#10B981', color: 'white', border: 'none', padding: '12px 24px', borderRadius: 99, fontWeight: 700, cursor: 'pointer' }}
                  >
                    <Navigation size={18} /> Open Live Ride &amp; GPS Console
                  </button>
                </div>

                <div className="lm-grid-2" style={{ marginBottom: 24 }}>
                  <div style={{ background: 'rgba(249,115,22,0.06)', padding: 22, borderRadius: 20, border: '1.5px solid rgba(249,115,22,0.25)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                      <span style={{ color: '#F97316', fontWeight: 800, fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                        <MapPin size={16} /> PICKUP (Doorstep)
                      </span>
                    </div>
                    <div style={{ color: 'var(--text-heading)', fontWeight: 800, fontSize: '1.1rem' }}>{assignedOrder.parentName}</div>
                    <div style={{ color: 'var(--text-heading)', fontSize: '0.9rem', lineHeight: 1.5, marginTop: 8 }}>
                      {assignedOrder.pickupAddress}
                    </div>
                    <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
                      {assignedOrder.parentPhone && (
                        <a
                          href={`tel:${assignedOrder.parentPhone.replace(/\s+/g, '')}`}
                          style={{
                            background: 'rgba(16,185,129,0.12)',
                            color: '#059669',
                            border: '1px solid rgba(16,185,129,0.3)',
                            padding: '8px 14px',
                            borderRadius: 10,
                            fontSize: '0.76rem',
                            fontWeight: 800,
                            textDecoration: 'none',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                          }}
                        >
                          <Phone size={13} /> Call Parent
                        </a>
                      )}
                    </div>
                  </div>

                  <div style={{ background: 'rgba(13,148,136,0.05)', padding: 20, borderRadius: 20, border: '1px solid rgba(13,148,136,0.1)' }}>
                    <span style={{ color: '#0D9488', fontWeight: 600, fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                      <Navigation size={15} /> DROP (School Gate)
                    </span>
                    <div style={{ color: 'var(--text-heading)', fontWeight: 600, fontSize: '1.05rem' }}>{assignedOrder.studentName}</div>
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: 4 }}>{assignedOrder.schoolName} ({assignedOrder.classDept})</div>
                    <div style={{ marginTop: 12 }}>
                      <a
                        href={assignedOrder.schoolMapsLink || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent((assignedOrder.schoolName || 'School') + ', Tamil Nadu')}`}
                        target="_blank"
                        rel="noreferrer"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: '#0D9488', color: '#FFF', padding: '8px 14px', borderRadius: 99, fontSize: '0.8rem', fontWeight: 700, textDecoration: 'none' }}
                      >
                        <Navigation size={13} /> Navigate to School Gate ↗
                      </a>
                    </div>
                  </div>
                </div>

                {/* Action controls based on unified status */}
                {[STATUS.ASSIGNED, STATUS.FOOD_READY].includes(assignedStatus) && (
                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
                    <button
                      type="button"
                      onClick={() => updateOrderStatus(assignedOrder.id, STATUS.DRIVER_EN_ROUTE_HOME)}
                      className="btn-saffron"
                    >
                      <Navigation size={16} /> Start Heading to Doorstep
                    </button>
                  </div>
                )}

                {assignedStatus === STATUS.DRIVER_EN_ROUTE_HOME && (
                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
                    <button
                      type="button"
                      onClick={() => updateOrderStatus(assignedOrder.id, STATUS.AT_DOORSTEP)}
                      className="btn-saffron"
                    >
                      <MapPin size={16} /> Arrived at Doorstep (Ring Bell)
                    </button>
                  </div>
                )}

                {assignedStatus === STATUS.AT_DOORSTEP && (
                  <div className="reveal-up" style={{ background: 'rgba(249,115,22,0.05)', border: '1px dashed rgba(249,115,22,0.3)', borderRadius: 24, padding: 24 }}>
                    <h4 style={{ color: '#F97316', fontSize: '1.1rem', marginBottom: 10, fontFamily: 'var(--font-display)', display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Key size={18} /> Step 1: Verify Pickup OTP at Parent&apos;s Doorstep
                    </h4>
                    <form onSubmit={handlePickupOtpSubmit} style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        placeholder="Enter 4-Digit Pickup OTP"
                        value={inputPickupOtp}
                        onChange={(e) => setInputPickupOtp(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        className="field-input"
                        style={{ flex: 1, minWidth: 180, letterSpacing: '3px', fontWeight: 700 }}
                      />
                      <button type="submit" className="btn-saffron">Verify &amp; Confirm Pickup</button>
                    </form>
                  </div>
                )}

                {assignedStatus === STATUS.PICKED_UP && (
                  <div className="reveal-up" style={{ background: 'rgba(13,148,136,0.05)', border: '1px dashed rgba(13,148,136,0.3)', borderRadius: 24, padding: 24 }}>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: 12 }}>
                      Lunchbox collected! Open the Live Ride Console or mark arrival once within 100m of {assignedOrder.schoolName}.
                    </p>
                    <button type="button" onClick={() => updateOrderStatus(assignedOrder.id, STATUS.AT_SCHOOL_GATE)} className="btn-teal">
                      <MapPin size={16} /> Arrived at School Gate (&lt;100m)
                    </button>
                  </div>
                )}

                {assignedStatus === STATUS.AT_SCHOOL_GATE && (
                  <div className="reveal-up" style={{ background: 'rgba(13,148,136,0.05)', border: '1px dashed rgba(13,148,136,0.3)', borderRadius: 24, padding: 24 }}>
                    <h4 style={{ color: '#0D9488', fontSize: '1.1rem', marginBottom: 10, fontFamily: 'var(--font-display)', display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Key size={18} /> Step 2: Verify Gate Delivery OTP at School Gate
                    </h4>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: 14 }}>
                      Enter the 4-digit Gate OTP to complete delivery &amp; credit ₹{Math.round((assignedOrder.price || 42) * 0.85)} to your App Wallet.
                    </p>
                    <form onSubmit={handleDeliveryOtpSubmit} style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        placeholder="Enter 4-Digit Gate OTP"
                        value={inputDeliveryOtp}
                        onChange={(e) => setInputDeliveryOtp(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        className="field-input"
                        style={{ flex: 1, minWidth: 180, letterSpacing: '3px', fontWeight: 700 }}
                      />
                      <button type="submit" className="btn-teal">Complete Delivery &amp; Credit Wallet</button>
                    </form>
                  </div>
                )}
              </div>
            )}

            {/* Nearby Requests */}
            <div>
              <h3 className="reveal-left" style={{ fontSize: '1.4rem', fontFamily: 'var(--font-display)', marginBottom: 24, color: 'var(--text-heading)' }}>
                📡 Nearby Delivery Requests in {activeDriver.area} ({availableOrders.length})
              </h3>

              {!isOnline ? (
                <div className="card reveal-scale" style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>
                  You are currently <strong style={{ color: 'var(--text-heading)' }}>OFFLINE</strong>. Go <strong style={{ color: '#15803D' }}>ONLINE</strong> to receive nearby delivery requests.
                </div>
              ) : availableOrders.length === 0 ? (
                <div className="card reveal-scale" style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>
                  No pending delivery requests nearby. Searching for parents preparing lunch...
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 24 }}>
                  {availableOrders.map((ord, i) => (
                    <div key={ord.id} className={`card reveal-scale reveal-delay-${(i % 3) + 1} card-lift`} style={{ padding: 26, border: '1px solid rgba(249,115,22,0.2)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                        <span style={{ color: '#F97316', fontWeight: 700, fontSize: '0.9rem' }}>{ord.id}</span>
                        <span style={{ color: '#15803D', fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.3rem' }}>
                          Earn ₹{Math.round((Number(ord.price) || 42) * 0.85)}
                        </span>
                      </div>

                      <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <div style={{ background: 'rgba(249,115,22,0.06)', padding: '10px 12px', borderRadius: 10, border: '1px solid rgba(249,115,22,0.18)' }}>
                          <span style={{ color: '#F97316', fontWeight: 800, display: 'block', fontSize: '0.78rem', textTransform: 'uppercase', marginBottom: 2 }}>
                            📍 Detailed Pickup Location:
                          </span>
                          <span style={{ color: 'var(--text-heading)', fontWeight: 700, fontSize: '0.9rem', lineHeight: 1.4 }}>{ord.pickupAddress}</span>
                        </div>
                        <div><span style={{ color: 'var(--text-heading)', marginRight: 6 }}>🏫 Drop School:</span> <strong>{ord.schoolName}</strong> ({ord.distanceKm} km)</div>
                        <div><span style={{ color: 'var(--text-heading)', marginRight: 6 }}>⏰ Target Bell:</span> {ord.lunchTime}</div>
                      </div>

                      <button type="button" onClick={() => acceptOrder(ord.id, activeDriver.id)} className="btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
                        Accept Delivery Request
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: EARNINGS & APP WALLET */}
        {activeTab === 'earnings' && (
          <div className="reveal">
            <h3 style={{ fontSize: '1.8rem', fontFamily: 'var(--font-display)', marginBottom: 24, color: 'var(--text-heading)' }}>
              Driver App Wallet &amp; Real Payout Breakdown
            </h3>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))', gap: 24, marginBottom: 32 }}>
              <button
                type="button"
                onClick={() => setWalletBreakdownOpen(true)}
                className="card"
                style={{
                  padding: 28,
                  background: 'linear-gradient(135deg, rgba(249,115,22,0.06) 0%, rgba(249,115,22,0.14) 100%)',
                  border: '1px solid rgba(249,115,22,0.25)',
                  textAlign: 'left',
                  cursor: 'pointer',
                }}
              >
                <h4 style={{ color: '#EA580C', fontSize: '1.05rem', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Wallet size={18} /> Driver App Wallet Balance (Click for Student List)
                </h4>
                <div style={{ fontSize: '2.4rem', fontWeight: 800, fontFamily: 'var(--font-display)', color: '#F97316', marginBottom: 8 }}>
                  ₹{walletDisplayBalance}
                </div>
                <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', margin: 0 }}>
                  Click to view every Gate-OTP verified student drop credited to your wallet.
                </p>
              </button>

              <div className="card" style={{ padding: 28, background: 'linear-gradient(135deg, rgba(21,128,61,0.05) 0%, rgba(21,128,61,0.14) 100%)', border: '1px solid rgba(21,128,61,0.2)' }}>
                <h4 style={{ color: '#15803D', fontSize: '1.05rem', marginBottom: 10 }}>Emergency Deliveries (85%)</h4>
                <div style={{ fontSize: '2.4rem', fontWeight: 800, fontFamily: 'var(--font-display)', color: '#15803D', marginBottom: 8 }}>
                  ₹{emergencyEarnings}
                </div>
                <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', margin: 0 }}>
                  Escrow payouts credited on gate completion.
                </p>
              </div>
            </div>

            <div className="card" style={{ padding: 24, marginBottom: 24 }}>
              <h4 style={{ margin: '0 0 12px 0', fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-heading)' }}>
                Withdraw to UPI
              </h4>
              <form onSubmit={handleWithdrawSubmit} style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                <div style={{ flex: '1 1 160px' }}>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 6 }}>
                    Amount (₹)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={Math.max(1, walletDisplayBalance)}
                    placeholder="e.g. 200"
                    value={withdrawAmount}
                    onChange={(e) => setWithdrawAmount(e.target.value)}
                    className="field-input"
                    required
                  />
                </div>
                <div style={{ flex: '2 1 220px' }}>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 6 }}>
                    UPI ID (VPA)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. rider@okaxis"
                    value={withdrawUpi}
                    onChange={(e) => setWithdrawUpi(e.target.value)}
                    className="field-input"
                    required
                  />
                </div>
                <button
                  type="submit"
                  disabled={withdrawSubmitting || walletDisplayBalance <= 0}
                  className="btn-saffron"
                  style={{ minHeight: 44 }}
                >
                  {withdrawSubmitting ? 'Processing...' : 'Withdraw to UPI'}
                </button>
              </form>
              {withdrawError && (
                <div style={{ marginTop: 10, color: '#EF4444', fontSize: '0.82rem', fontWeight: 700 }}>
                  {withdrawError}
                </div>
              )}
            </div>

            <div className="card" style={{ padding: 24 }}>
              <h4 style={{ margin: '0 0 14px 0', fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-heading)' }}>
                Wallet Settlement Ledger ({driverWalletLedger.length})
              </h4>
              {driverWalletLedger.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '24px 12px', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                  No Gate-OTP settlements recorded yet. Complete a school gate delivery to credit your Driver App Wallet.
                </div>
              ) : (
                <div className="lm-table-scroll">
                  <table className="premium-table">
                    <thead>
                      <tr>
                        <th>Date / Time</th>
                        <th>Order / Ref</th>
                        <th>Route / UPI</th>
                        <th>Amount</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {driverWalletLedger.map((entry, idx) => {
                        const amt = Number(entry.amount) || 0;
                        const isDebit = amt < 0;
                        return (
                          <tr key={entry.id || idx}>
                            <td>{entry.settledAt ? new Date(entry.settledAt).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' }) : (entry.date || 'Today')}</td>
                            <td style={{ fontWeight: 700, color: '#F97316' }}>{entry.orderId}</td>
                            <td>{entry.schoolName || 'School Drop'}</td>
                            <td style={{ fontWeight: 800, color: isDebit ? '#EF4444' : '#15803D' }}>
                              {isDebit ? `-₹${Math.abs(amt)}` : `+₹${amt}`}
                            </td>
                            <td>
                              <span style={{ color: isDebit ? '#0D9488' : '#15803D', fontWeight: 700 }}>
                                {isDebit ? '✓ UPI Payout' : '✓ Gate OTP Verified'}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'parents' && (
          <DriverParentsTab assignedRoutes={dbAssignedRoutes} />
        )}

        {activeTab === 'floater' && (
          <DriverFloaterTab
            floaterApprovalRoutes={subscriptionRouteRequests.filter(
              (r) => r.needsFloater !== false && !r.backupDriverId && r.driverId !== activeDriver.id
            )}
            assignedFloaterRoutes={dbAssignedRoutes.filter((r) => r.roleSlot === 'FLOATER')}
            floaterTripCredits={dbTripCredits.filter((c) => c.roleSlot === 'FLOATER')}
            isOnline={isOnline}
            isVerified={activeDriver.status === 'Verified'}
            onAcceptFloater={(reqId) =>
              typeof confirmSubscriptionDriver === 'function' &&
              confirmSubscriptionDriver(activeDriver.id, reqId, 'FLOATER')
            }
          />
        )}

        {activeTab === 'reports' && (
          <DriverReportsTab
            tripCredits={
              dbTripCredits.length > 0
                ? dbTripCredits
                : completedOrders.map((o) => ({
                    orderId: o.id,
                    studentName: o.studentName || 'Student',
                    schoolName: o.schoolName || 'School',
                    roleSlot: 'MAIN',
                    amount: Number(o.driverPayout) || Math.round((Number(o.amount) || 50) * 0.85),
                    dateIso: new Date(o.deliveredAt || o.createdAt || Date.now()).toISOString().slice(0, 10),
                  }))
            }
          />
        )}

        {activeTab === 'guide' && <DriverGuideTab />}

        <DriverWalletBreakdownModal
          isOpen={walletBreakdownOpen}
          onClose={() => setWalletBreakdownOpen(false)}
          walletBalance={walletDisplayBalance}
          tripCredits={
            dbTripCredits.length > 0
              ? dbTripCredits
              : completedOrders.map((o) => ({
                  orderId: o.id,
                  studentName: o.studentName || 'Student',
                  schoolName: o.schoolName || 'School',
                  roleSlot: 'MAIN',
                  amount: Number(o.driverPayout) || Math.round((Number(o.amount) || 50) * 0.85),
                  dateIso: new Date(o.deliveredAt || o.createdAt || Date.now()).toISOString().slice(0, 10),
                }))
          }
        />

        {/* TAB 3: DELIVERY HISTORY */}
        {activeTab === 'history' && (
          <div className="reveal" data-testid="driver-history-tab">
            <div className="card" style={{ padding: 'clamp(18px, 3vw, 32px)' }}>
              <h3 style={{ fontSize: '1.5rem', fontFamily: 'var(--font-display)', marginBottom: 20, color: 'var(--text-heading)' }}>
                Completed Delivery History ({completedOrders.length})
              </h3>
              {completedOrders.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '36px 16px', color: 'var(--text-muted)', fontSize: '0.92rem' }}>
                  No completed deliveries recorded yet. Verified Gate-OTP deliveries will appear here with exact payout details.
                </div>
              ) : (
                <div className="lm-table-scroll">
                  <table className="premium-table">
                    <thead>
                      <tr>
                        <th>Order ID</th>
                        <th>Student &amp; School</th>
                        <th>Pickup Address</th>
                        <th>Delivered At</th>
                        <th>Wallet Credited</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {completedOrders.map((ord) => (
                        <tr key={ord.id}>
                          <td style={{ color: '#F97316', fontWeight: 700 }}>{ord.id}</td>
                          <td>{ord.studentName} ({ord.schoolName})</td>
                          <td>{ord.pickupAddress}</td>
                          <td>{ord.deliveredAt ? new Date(ord.deliveredAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : 'Verified'}</td>
                          <td style={{ color: '#15803D', fontWeight: 800 }}>+₹{Math.round((Number(ord.price) || 0) * 0.85)}</td>
                          <td><span style={{ color: '#15803D', fontWeight: 700 }}>✓ Delivered</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* KYC Upload Modal */}
      {showKycModal && (
        <div
          onClick={() => setShowKycModal(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999999,
            background: 'rgba(0,0,0,0.75)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
        >
          <div onClick={(e) => e.stopPropagation()} className="card" style={{ maxWidth: 500, width: '100%', padding: 24, borderRadius: 20, maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-heading)' }}>
                Driver KYC &amp; Vehicle Verification
              </h3>
              <button type="button" onClick={() => setShowKycModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
                <X size={20} />
              </button>
            </div>

            <div style={{ marginBottom: 14, padding: '8px 12px', borderRadius: 10, background: 'var(--bg-card-warm)', fontSize: '0.84rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>Current Status:</span>
              <strong style={{ color: activeDriver.status === 'Verified' ? '#15803D' : activeDriver.status === 'Rejected' ? '#EF4444' : '#F97316' }}>
                {activeDriver.status}
              </strong>
            </div>

            <form onSubmit={handleKycSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>
                  Vehicle Model &amp; Registration
                </label>
                <input
                  type="text"
                  placeholder="e.g. Ather 450X • TN-09-LM-2026"
                  value={kycVehicleModel}
                  onChange={(e) => setKycVehicleModel(e.target.value)}
                  className="field-input"
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>
                    Driving License Number
                  </label>
                  <input
                    type="text"
                    placeholder="TN0920200012345"
                    value={kycLicenseNumber}
                    onChange={(e) => setKycLicenseNumber(e.target.value)}
                    className="field-input"
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>
                    Service Area
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Anna Nagar, Chennai"
                    value={kycArea}
                    onChange={(e) => setKycArea(e.target.value)}
                    className="field-input"
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>
                  Aadhaar Card (PDF/PNG/JPG, max 5MB) {activeDriver.documents?.aadhaar ? `• Current: ${activeDriver.documents.aadhaar}` : ''}
                </label>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg"
                  onChange={(e) => setKycAadhaarFile(e.target.files?.[0] || null)}
                  className="field-input"
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>
                  PAN Card (PDF/PNG/JPG, max 5MB) {activeDriver.documents?.pan ? `• Current: ${activeDriver.documents.pan}` : ''}
                </label>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg"
                  onChange={(e) => setKycPanFile(e.target.files?.[0] || null)}
                  className="field-input"
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>
                  Driving License (PDF/PNG/JPG, max 5MB) {activeDriver.documents?.license ? `• Current: ${activeDriver.documents.license}` : ''}
                </label>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg"
                  onChange={(e) => setKycLicenseFile(e.target.files?.[0] || null)}
                  className="field-input"
                />
              </div>

              {kycError && (
                <div style={{ color: '#EF4444', fontSize: '0.82rem', fontWeight: 700 }}>{kycError}</div>
              )}

              <button type="submit" disabled={kycSubmitting} className="btn-teal" style={{ width: '100%', justifyContent: 'center', marginTop: 4 }}>
                {kycSubmitting ? 'Uploading KYC Documents...' : 'Submit KYC for Admin Verification'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default DriverDashboard;
