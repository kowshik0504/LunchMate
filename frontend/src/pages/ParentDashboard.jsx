import React, { useState, useEffect } from 'react';
import { useAppState } from '../context/AppStateContext';
import { ORDER_STATUSES, normalizeOrderStatus } from '../utils/deliveryConstants';
import { HolidayPauseModal } from '../components/HolidayPauseModal';
import { ParentReportsTab } from '../components/ParentReportsTab';
import { OnboardingTourModal } from '../components/OnboardingTourModal';
import { PaymentEscrowModal } from '../components/PaymentEscrowModal';
import { DoorstepPinpointModal } from '../components/DoorstepPinpointModal';
import { loadDistrictSchools, lookupTnSchoolCoordinates } from '../data/tnSchoolsData';
import { detectDevicePositionWithAddress } from '../utils/geolocationHelper';
import {
  PLANS_CATALOG,
  useScrollReveal,
  KNOWN_SCHOOL_COORDINATES,
  getSchoolCoordinates,
  calculateHaversineRoadDistance,
} from '../components/parent/parentConstants';
import { ParentHeroSection } from '../components/parent/ParentHeroSection';
import { AuroraBackdrop } from '../components/ui/GoldenHourGlass';
import { ParentOrdersTab } from '../components/parent/ParentOrdersTab';
import { ParentEmergencyTab } from '../components/parent/ParentEmergencyTab';
import { ParentSubscriptionTab } from '../components/parent/ParentSubscriptionTab';
import { ParentDetailsTab } from '../components/parent/ParentDetailsTab';
import { ParentPaymentsTab } from '../components/parent/ParentPaymentsTab';
import { ParentAddressChangeModal } from '../components/parent/ParentAddressChangeModal';
import { ParentSchoolEditModal } from '../components/parent/ParentSchoolEditModal';
import {
  syncParentAccountWithDb,
  fetchYoupiStatusFromDb,
  createYoupiEscrowCharge,
  verifyYoupiUtrPayment,
  cancelYoupiEscrowCharge,
  syncWalletActionWithDb,
  buildSubscriptionPatchFromDb,
} from '../services/paymentService';

export {
  PLANS_CATALOG,
  KNOWN_SCHOOL_COORDINATES,
  getSchoolCoordinates,
  calculateHaversineRoadDistance,
};

function getTomorrowDateInfo() {
  const t = new Date();
  t.setDate(t.getDate() + 1);
  const resume = new Date(t);
  resume.setDate(resume.getDate() + 1);
  return {
    tomorrowFormatted: t.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
    resumeFormatted: resume.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
  };
}

function getInitialCalendarDates() {
  const t = new Date();
  t.setDate(t.getDate() + 1);
  const startStr = t.toISOString().split('T')[0];
  const e = new Date(t);
  e.setDate(e.getDate() + 2);
  return { startStr, endStr: e.toISOString().split('T')[0] };
}

function calculateDateDiffDays(startStr, endStr) {
  if (!startStr || !endStr) return 1;
  const diffDays = Math.round((new Date(endStr) - new Date(startStr)) / (1000 * 60 * 60 * 24)) + 1;
  return Math.max(1, isNaN(diffDays) ? 1 : diffDays);
}

export const ParentDashboard = () => {
  const {
    darkMode,
    openLogin,
    orders,
    createOrder,
    markFoodReady,
    updateOrderStatus,
    showToast,
    parentProfile,
    updateParentProfile,
    submitCustomSchool,
    activateSubscription,
    submitDailyDriverRating,
    applyHolidayLeave,
    cancelHolidayLeave,
    holidayLeaves,
    isFoodReadyWithinCutoff,
    historyLogs: contextHistoryLogs,
    appendHistoryLog,
  } = useAppState();

  const STATUS = ORDER_STATUSES;
  const normStatus = normalizeOrderStatus;

  const remainingDays = parentProfile?.passRemainingDays ?? 0;
  const activePlanName = parentProfile?.subscriptionPlan || '';
  const isSubscriptionPaid = Boolean(parentProfile?.isSubscriptionPaid) && parentProfile?.subscriptionStatus === 'ACTIVE';
  const hasActiveSubscription = isSubscriptionPaid && !!activePlanName && activePlanName !== 'None' && remainingDays > 0;
  const isRenewalWindow = hasActiveSubscription && remainingDays <= 7;

  const [activeTabState, setActiveTabState] = useState(() => {
    if (typeof window !== 'undefined' && window.location.hash) {
      const hash = window.location.hash.replace('#', '');
      if (['orders', 'emergency', 'subscription', 'payments', 'reports', 'parent-details'].includes(hash)) {
        return hash;
      }
    }
    return hasActiveSubscription ? 'orders' : 'subscription';
  });
  const activeTab = activeTabState;
  const setActiveTab = (nextTab) => {
    setActiveTabState(nextTab);
    if (typeof window !== 'undefined' && nextTab && window.location.hash !== `#${nextTab}`) {
      window.location.hash = nextTab;
    }
  };
  const [showTour, setShowTour] = useState(() => Boolean(parentProfile?.showOnboardingTour) && !hasActiveSubscription);
  const [paymentPlanModal, setPaymentPlanModal] = useState(null);
  const [pendingCharge, setPendingCharge] = useState(null);
  const [selectedCheckoutPlan, setSelectedCheckoutPlan] = useState(null);
  const [dbTransactions, setDbTransactions] = useState([]);
  const [dbSyncState, setDbSyncState] = useState('idle');
  const [dbSyncError, setDbSyncError] = useState('');
  const [isCreatingCharge, setIsCreatingCharge] = useState(false);
  const [showSimSandbox, setShowSimSandbox] = useState(false);
  const [, setIsSubPaused] = useState(false);
  const [, setIsTrackingActive] = useState(false);

  const tomorrowInfo = getTomorrowDateInfo();
  const initialDates = getInitialCalendarDates();
  const [customStartDate, setCustomStartDate] = useState(initialDates.startStr);
  const [customEndDate, setCustomEndDate] = useState(initialDates.endStr);

  const HOLIDAY_PRESETS = [
    {
      id: 'tomorrow',
      name: 'Tomorrow Holiday',
      days: 1,
      dates: `Tomorrow (${tomorrowInfo.tomorrowFormatted})`,
      resumes: tomorrowInfo.resumeFormatted,
      description: 'Single day pause for tomorrow. Resumes on the following morning.',
    },
    {
      id: 'weekend',
      name: 'Saturday & Sunday Holiday',
      days: 2,
      dates: 'Saturday & Sunday',
      resumes: 'Monday Morning',
      description: 'Pause deliveries over the weekend. Resumes fresh on Monday.',
    },
    {
      id: 'custom',
      name: 'Custom Holiday',
      days: calculateDateDiffDays(customStartDate, customEndDate),
      dates: 'Selected Calendar Range',
      resumes: 'Day After End Date',
      description: 'Select start date and end date from calendar with automatic rollover.',
    },
  ];

  const [holidayPauseConfig, setHolidayPauseConfig] = useState({
    enabled: false,
    selectedPresetId: 'tomorrow',
    holidayName: 'Tomorrow Holiday',
    days: 1,
    dates: `Tomorrow (${tomorrowInfo.tomorrowFormatted})`,
    resumes: tomorrowInfo.resumeFormatted,
  });
  const [showHolidayModal, setShowHolidayModal] = useState(false);

  useEffect(() => {
    loadDistrictSchools(parentProfile?.schoolDistrict || 'Chennai');
  }, [parentProfile?.schoolDistrict]);

  const refreshPaymentStatusFromDb = React.useCallback(async () => {
    const phone = parentProfile?.parentPhone;
    if (!phone) return;
    setDbSyncState('loading');
    setDbSyncError('');
    try {
      let dbRes = await fetchYoupiStatusFromDb(phone);
      if (dbRes && !dbRes.exists) {
        dbRes = await syncParentAccountWithDb(parentProfile);
      }
      if (dbRes && !dbRes.skipped) {
        const patch = buildSubscriptionPatchFromDb(dbRes);
        if (patch) updateParentProfile(patch);
        setPendingCharge(dbRes.pendingCharge || null);
        setDbTransactions(Array.isArray(dbRes.transactions) ? dbRes.transactions : []);
        setDbSyncState('synced');
      }
    } catch (err) {
      setDbSyncState('error');
      setDbSyncError(err?.message || 'Database sync unavailable. Paid status requires live PostgreSQL verification.');
    }
  }, [parentProfile?.parentPhone]);

  useEffect(() => {
    refreshPaymentStatusFromDb();
  }, [refreshPaymentStatusFromDb]);

  useEffect(() => {
    if (!showHolidayModal) return undefined;
    const prevOverflow = document.body.style.overflow;
    const prevTouch = document.body.style.touchAction;
    document.body.style.overflow = 'hidden';
    document.body.style.touchAction = 'none';
    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.touchAction = prevTouch;
    };
  }, [showHolidayModal]);

  const handleToggleHolidayPause = () => {
    if (holidayPauseConfig.enabled) {
      setHolidayPauseConfig((prev) => ({ ...prev, enabled: false }));
      setIsSubPaused(false);
      if (typeof cancelHolidayLeave === 'function') cancelHolidayLeave();
      showToast('Holiday Pause Deactivated. Daily deliveries resumed.', 'success');
    } else {
      setShowHolidayModal(true);
    }
  };

  const handleConfirmHolidayPause = async (preset) => {
    const dailyRate = parentProfile?.dailyRate || 50;
    const refundCredit = preset.days * dailyRate;

    if (typeof applyHolidayLeave === 'function') {
      const tomorrowDate = new Date();
      tomorrowDate.setDate(tomorrowDate.getDate() + 1);
      const ymd = (d) => d.toISOString().split('T')[0];
      const leaveRes = applyHolidayLeave({
        presetId: preset.id,
        holidayName: preset.name,
        startDate: preset.startDate || ymd(tomorrowDate),
        endDate: preset.endDate || ymd(tomorrowDate),
        days: preset.days,
        dates: preset.dates,
        resumes: preset.resumes,
        termsAccepted: true,
      });
      if (leaveRes && leaveRes.success === false) return;
    } else {
      updateParentProfile({ walletBalance: (parentProfile?.walletBalance || 0) + refundCredit });
    }

    setHolidayPauseConfig({
      enabled: true,
      selectedPresetId: preset.id,
      holidayName: preset.name,
      days: preset.days,
      dates: preset.dates,
      resumes: preset.resumes,
    });
    setIsSubPaused(true);
    setShowHolidayModal(false);

    if (parentProfile?.parentPhone && hasActiveSubscription) {
      syncWalletActionWithDb({
        parentPhone: parentProfile.parentPhone,
        action: 'HOLIDAY_PAUSE',
        days: preset.days,
        reason: preset.name,
      })
        .then((res) => {
          const patch = buildSubscriptionPatchFromDb(res);
          if (patch) updateParentProfile(patch);
          if (Array.isArray(res?.transactions)) setDbTransactions(res.transactions);
        })
        .catch(() => {});
    }
    const logEntry = {
      date: `Today (${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })})`,
      id: `HOL-${Date.now().toString().slice(-4)}`,
      driver: `Holiday Auto-Pause (${preset.name})`,
      time: 'Immediate',
      status: `Wallet Credited (+₹${refundCredit}.00)`,
      amount: `${preset.name} active (${preset.dates}). ${preset.days} deliveries paused. ₹${refundCredit} credited to Wallet Rollover. Resumes ${preset.resumes}.`,
    };
    setHistoryLogs((prev) => [logEntry, ...prev]);
    if (typeof appendHistoryLog === 'function') appendHistoryLog(logEntry);
    showToast(`${preset.name} Paused. ${preset.days} deliveries saved (+₹${refundCredit} credited to wallet).`, 'success');
  };

  const handleConfirmCustomHoliday = () => {
    const days = calculateDateDiffDays(customStartDate, customEndDate);
    const startObj = new Date(customStartDate);
    const endObj = new Date(customEndDate);
    const resumeObj = new Date(endObj);
    resumeObj.setDate(resumeObj.getDate() + 1);
    const fmt = (d) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    handleConfirmHolidayPause({
      id: 'custom',
      name: 'Custom Holiday',
      days,
      startDate: customStartDate,
      endDate: customEndDate,
      dates: `${fmt(startObj)} – ${fmt(endObj)}`,
      resumes: fmt(resumeObj),
    });
  };

  const [selectedSchool] = useState(parentProfile?.schoolName || '');
  const [showSchoolModal, setShowSchoolModal] = useState(false);
  const [editSchoolForm, setEditSchoolForm] = useState({
    studentGrade: 'Class 6',
    studentSection: 'A',
    customSection: '',
    schoolName: '',
    lunchTime: '12:30 PM',
  });

  const autoDistance = React.useMemo(() => {
    const schoolDistrict = parentProfile?.schoolDistrict || parentProfile?.addressDetails?.schoolDistrict || '';
    const schoolCoords = parentProfile?.schoolCoordinates || getSchoolCoordinates(parentProfile?.schoolName, schoolDistrict);
    const homeCoords = parentProfile?.homeCoordinates || parentProfile?.addressDetails?.coordinates;
    if (!homeCoords?.lat || !homeCoords?.lng || !schoolCoords?.lat || !schoolCoords?.lng) {
      return Number(parentProfile?.distanceKm) || 0;
    }
    const d = calculateHaversineRoadDistance(homeCoords.lat, homeCoords.lng, schoolCoords.lat, schoolCoords.lng);
    return Math.max(0.5, Number((d || 0).toFixed(1)));
  }, [parentProfile]);

  const [selectedDistance, setSelectedDistance] = useState(autoDistance);
  const [showDoorstepPinpointModal, setShowDoorstepPinpointModal] = useState(false);
  const [pinpointTargetContext, setPinpointTargetContext] = useState('hub');

  const isCurrentlyOnTrial = hasActiveSubscription && activePlanName.toLowerCase().includes('trial');
  const hasEverSubscribed = parentProfile?.hasUsedTrial || (hasActiveSubscription && !isCurrentlyOnTrial);
  const visiblePlans = PLANS_CATALOG.filter((plan) => (
    plan.tier === 'trial' ? (isCurrentlyOnTrial || !hasEverSubscribed || !hasActiveSubscription) : true
  ));

  const [historyLogs, setHistoryLogs] = useState(() => {
    try {
      const saved = localStorage.getItem('lm-parent-history-logs');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('lm-parent-history-logs', JSON.stringify(historyLogs));
    } catch {}
  }, [historyLogs]);

  const calculatePlanBreakdown = (plan, distance) => {
    if (!plan) return null;
    const extraKm = Math.max(0, distance - 3.0);
    const distanceSurcharge = Math.round(extraKm * 8);
    const effectiveDailyRate = plan.basePricePerDay + distanceSurcharge;
    const grossTotal = effectiveDailyRate * plan.days;
    const driverShareTotal = Math.round(grossTotal * 0.85);
    const platformShareTotal = grossTotal - driverShareTotal;
    const walletAvailable = parentProfile?.walletBalance || 0;
    const walletCreditUsed = Math.min(walletAvailable, grossTotal);

    return {
      totalDistance: Number(distance.toFixed(1)),
      extraKm: Number(extraKm.toFixed(1)),
      distanceSurcharge,
      effectiveDailyRate,
      grossTotal,
      driverShareTotal,
      platformShareTotal,
      driverPerDay: Math.round(driverShareTotal / plan.days),
      platformPerDay: Math.round(platformShareTotal / plan.days),
      walletAvailable,
      walletCreditUsed,
      finalPayable: Math.max(0, grossTotal - walletCreditUsed),
    };
  };

  const handleSelectPlanForPayment = async (plan, breakdown) => {
    if (!parentProfile?.parentPhone) {
      showToast('Please sign in or complete mobile enrollment before proceeding to YouPI payments.', 'error');
      openLogin('parent');
      return;
    }

    setIsCreatingCharge(true);
    setDbSyncError('');
    try {
      const res = await createYoupiEscrowCharge({
        parentPhone: parentProfile.parentPhone,
        parentName: parentProfile.parentName,
        studentName: parentProfile.studentName,
        schoolName: parentProfile.schoolName,
        schoolDistrict: parentProfile.schoolDistrict,
        lunchTime: parentProfile.lunchTime,
        distanceKm: breakdown?.totalDistance || selectedDistance || parentProfile.distanceKm || 3.0,
        plan,
        termsAccepted: true,
      });

      const patch = buildSubscriptionPatchFromDb(res);
      if (patch) updateParentProfile({ ...patch, showOnboardingTour: false });
      setShowTour(false);
      setPendingCharge(res.charge || null);
      setSelectedCheckoutPlan({ plan, breakdown: res.breakdown || breakdown });
      setDbTransactions(Array.isArray(res.transactions) ? res.transactions : []);
      setDbSyncState('synced');
      setActiveTab('payments');
      showToast(`Selected ${plan.name}. Pay ₹${res.amount} into LunchMate Escrow Wallet via YouPI to start.`, 'info');
    } catch (err) {
      setDbSyncState('error');
      setDbSyncError(err?.message || 'Unable to create YouPI payment session in database.');
      showToast(err?.message || 'Could not initialize YouPI payment order in database.', 'error');
    } finally {
      setIsCreatingCharge(false);
    }
  };

  const handleVerifyYoupiPayment = async ({ txnId, utrNumber, amount }) => {
    const res = await verifyYoupiUtrPayment({
      parentPhone: parentProfile?.parentPhone,
      txnId,
      utrNumber,
      amount,
    });

    const patch = buildSubscriptionPatchFromDb(res);
    if (patch) {
      updateParentProfile({
        ...patch,
        distanceKm: res?.subscription?.distanceKm || selectedDistance || parentProfile?.distanceKm || 3.0,
        showOnboardingTour: false,
      });
    }
    setPendingCharge(null);
    setSelectedCheckoutPlan(null);
    setDbTransactions(Array.isArray(res.transactions) ? res.transactions : []);
    setDbSyncState('synced');
    setDbSyncError('');

    const verifiedPlanName = res?.subscription?.subscriptionPlan || selectedCheckoutPlan?.plan?.name || 'Lunch Pass';
    const paidAmount = res?.data?.amount ?? amount ?? 0;
    const walletUsed = res?.data?.walletUsed ?? 0;
    const planDays = res?.subscription?.planDays || selectedCheckoutPlan?.plan?.days || 20;

    if (typeof activateSubscription === 'function') {
      activateSubscription({
        plan: selectedCheckoutPlan?.plan || {
          id: res?.subscription?.selectedPlanId || 'monthly',
          name: verifiedPlanName,
          days: planDays,
        },
        breakdown: selectedCheckoutPlan?.breakdown || {
          totalDistance: res?.subscription?.distanceKm || selectedDistance || 3.0,
          effectiveDailyRate: res?.subscription?.dailyRate || 42,
        },
        txnId: res?.data?.txnId || txnId,
        utrNumber: res?.data?.utrNumber || utrNumber || 'WALLET',
        termsAcceptedAt: new Date().toISOString(),
      });
    }

    setHistoryLogs((prev) => [
      {
        date: `Today (${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })})`,
        id: res?.data?.txnId || txnId,
        driver: `${verifiedPlanName} (Verified)`,
        time: 'Just now',
        status: 'Pass Activated (Waiting for Driver Confirmation)',
        amount: walletUsed > 0
          ? `Gross ₹${paidAmount + walletUsed} - ₹${walletUsed} Wallet Rollover = Paid ₹${paidAmount} via YouPI (UTR ${res?.data?.utrNumber || 'WALLET'})`
          : `Paid ₹${paidAmount} via YouPI (UTR ${res?.data?.utrNumber || 'WALLET'}) for ${planDays} School Days`,
      },
      ...prev,
    ]);
    showToast(`✓ Payment Verified in DB! ${verifiedPlanName} active — Waiting for verified driver confirmation.`, 'success');
  };

  const handleCancelPendingPayment = async (txnId) => {
    try {
      const res = await cancelYoupiEscrowCharge({
        parentPhone: parentProfile?.parentPhone,
        txnId,
      });
      if (res) {
        const patch = buildSubscriptionPatchFromDb(res);
        if (patch) updateParentProfile(patch);
        setDbTransactions(Array.isArray(res.transactions) ? res.transactions : []);
      }
      setPendingCharge(null);
      setSelectedCheckoutPlan(null);
      setActiveTab('subscription');
      showToast('Payment session cancelled. Subscription remains unpaid.', 'info');
    } catch (err) {
      showToast(err?.message || 'Unable to cancel pending payment.', 'error');
    }
  };

  const handlePaymentSuccess = ({ plan, breakdown, txnId, utrNumber, termsAcceptedAt, dbResponse }) => {
    if (dbResponse?.isPaid || dbResponse?.verified) {
      const patch = buildSubscriptionPatchFromDb(dbResponse);
      if (patch) updateParentProfile({ ...patch, showOnboardingTour: false });
      if (typeof activateSubscription === 'function') {
        activateSubscription({ plan, breakdown, txnId, utrNumber, termsAcceptedAt });
      }
      setPendingCharge(null);
      setSelectedCheckoutPlan(null);
      setDbTransactions(Array.isArray(dbResponse.transactions) ? dbResponse.transactions : []);
      setPaymentPlanModal(null);
      setActiveTab('orders');
      showToast(`✓ Payment Verified! ${plan.name} is active — Waiting for Verified Driver Confirmation.`, 'success');
      return;
    }
    setPaymentPlanModal(null);
  };

  const handleSimulateDelivery = async () => {
    if (remainingDays <= 0 || !isSubscriptionPaid) {
      return showToast('No active paid pass deliveries to simulate. Please activate via YouPI first.', 'error');
    }
    const newDays = remainingDays - 1;
    updateParentProfile({
      passRemainingDays: newDays,
      isSubscriptionPaid: newDays > 0,
      subscriptionStatus: newDays > 0 ? 'ACTIVE' : 'EXPIRED',
    });
    if (parentProfile?.parentPhone) {
      syncWalletActionWithDb({ parentPhone: parentProfile.parentPhone, action: 'DELIVER_DAY' })
        .then((res) => {
          const patch = buildSubscriptionPatchFromDb(res);
          if (patch) updateParentProfile(patch);
        })
        .catch(() => {});
    }
    setHistoryLogs((prev) => [
      {
        date: `Today (${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })})`,
        id: `LUNCH-${Math.floor(1000 + Math.random() * 9000)}`,
        driver: `${parentProfile?.assignedDriverName || 'Assigned Verified Rider'}`,
        time: '12:22 PM',
        status: 'Delivered (On-Time)',
        amount: 'Deducted 1 meal from active pass',
      },
      ...prev,
    ]);
    showToast(`🍱 1 School Day Simulated: Lunch delivered on-time! ${newDays} days remaining.`, 'success');
  };

  const handleSimulateAutoPause = async () => {
    if (remainingDays <= 0 || !isSubscriptionPaid) return showToast('No active paid pass days available to pause.', 'error');
    const newDays = remainingDays - 1;
    const dailyCost = parentProfile?.dailyRate || 50;
    updateParentProfile({ passRemainingDays: newDays, walletBalance: (parentProfile?.walletBalance || 0) + dailyCost });
    if (parentProfile?.parentPhone) {
      syncWalletActionWithDb({ parentPhone: parentProfile.parentPhone, action: 'AUTO_PAUSE', days: 1, reason: 'Child Absent Auto-Pause' })
        .then((res) => {
          const patch = buildSubscriptionPatchFromDb(res);
          if (patch) updateParentProfile(patch);
          if (Array.isArray(res?.transactions)) setDbTransactions(res.transactions);
        })
        .catch(() => {});
    }
    setHistoryLogs((prev) => [
      {
        date: `Today (${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })})`,
        id: `PAUSE-${Date.now().toString().slice(-4)}`,
        driver: 'Auto-Pause Engine (Student Absent / Rain Holiday)',
        time: '09:15 AM',
        status: `Wallet Credited (+₹${dailyCost}.00)`,
        amount: `Student absent: Lunch paused before 9:30 AM cutoff. ₹${dailyCost} credited to LunchMate Escrow Wallet. Automatically deducts on your next renewal.`,
      },
      ...prev,
    ]);
    showToast(`⏸️ Auto-Pause Simulated: Child absent! ₹${dailyCost} credited to your Wallet Rollover (${newDays} days left).`, 'success');
  };

  const handleSimulateRenewalWindow = async () => {
    updateParentProfile({ passRemainingDays: 5 });
    if (parentProfile?.parentPhone) {
      syncWalletActionWithDb({ parentPhone: parentProfile.parentPhone, action: 'SIMULATE_RENEWAL_WINDOW' }).catch(() => {});
    }
    showToast('Simulated: 5 days remaining. Renewal window is now active!', 'info');
  };

  const handleResetToFresh = async () => {
    updateParentProfile({
      selectedPlanId: null,
      subscriptionPlan: null,
      subscriptionStatus: 'INACTIVE',
      isSubscriptionPaid: false,
      passRemainingDays: 0,
      walletBalance: 0,
      escrowLockedAmount: 0,
      hasUsedTrial: false,
      pendingTxnId: null,
      lastPaidTxnId: null,
      lastUtrNumber: null,
      showOnboardingTour: true,
    });
    setPendingCharge(null);
    setSelectedCheckoutPlan(null);
    if (parentProfile?.parentPhone) {
      syncWalletActionWithDb({ parentPhone: parentProfile.parentPhone, action: 'RESET_FRESH' })
        .then((res) => {
          if (Array.isArray(res?.transactions)) setDbTransactions(res.transactions);
        })
        .catch(() => {});
    }
    setShowTour(true);
    setActiveTab('subscription');
    showToast('Reset complete! Database & UI reset to unpaid onboarding state.', 'info');
  };

  useEffect(() => {
    const handleHash = () => {
      if (window.location.hash) {
        const hash = window.location.hash.replace('#', '');
        if (['orders', 'emergency', 'subscription', 'payments', 'reports', 'parent-details'].includes(hash)) {
          setActiveTabState(hash);
        }
      }
    };
    window.addEventListener('hashchange', handleHash);
    handleHash();
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setShowSchoolModal(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const isParentOwnOrder = (o) => {
    if (parentProfile?.parentPhone && o.parentPhone) return o.parentPhone === parentProfile.parentPhone;
    if (parentProfile?.parentPhone) return o.parentId === parentProfile.parentPhone || o.parentId === 'PARENT_USER';
    return true;
  };
  const activeOrder = orders.find((o) => isParentOwnOrder(o) && normStatus(o.status) !== STATUS.DELIVERED);
  const pendingRatingOrder = parentProfile?.pendingRatingOrderId
    ? orders.find((o) => o.id === parentProfile.pendingRatingOrderId)
    : orders.find((o) => isParentOwnOrder(o) && normStatus(o.status) === STATUS.DELIVERED && !o.parentRated);

  useScrollReveal(`${activeTab}-${activeOrder ? 'active' : 'none'}`);

  const [addressType, setAddressType] = useState('home');
  const [liveCoords, setLiveCoords] = useState(parentProfile?.homeCoordinates || parentProfile?.addressDetails?.coordinates || null);
  const [gpsStatus, setGpsStatus] = useState('idle');
  const [gpsAccuracy, setGpsAccuracy] = useState(parentProfile?.addressDetails?.accuracy || null);
  const [detectedLocationName, setDetectedLocationName] = useState('');
  const [customBuildingNote, setCustomBuildingNote] = useState('');
  const [emergencyPickupAddress, setEmergencyPickupAddress] = useState(parentProfile?.deliveryAddress || '');
  const [emergencyDistance, setEmergencyDistance] = useState(parentProfile?.distanceKm || 0);

  const targetSchoolCoords = parentProfile?.schoolCoordinates || getSchoolCoordinates(
    parentProfile?.schoolName,
    parentProfile?.schoolDistrict || parentProfile?.addressDetails?.schoolDistrict || ''
  );

  useEffect(() => {
    if (addressType === 'home') {
      setEmergencyPickupAddress(parentProfile?.deliveryAddress || '');
      setEmergencyDistance(parentProfile?.distanceKm || 0);
    }
  }, [parentProfile?.deliveryAddress, parentProfile?.distanceKm, addressType]);

  const [hubDoor, setHubDoor] = useState(parentProfile?.addressDetails?.doorStreet || '');
  const [hubVillage, setHubVillage] = useState(parentProfile?.addressDetails?.areaVillage || '');
  const [hubCity, setHubCity] = useState(parentProfile?.addressDetails?.city || '');
  const [hubPincode, setHubPincode] = useState(parentProfile?.addressDetails?.pincode || '');
  const [hubCoords, setHubCoords] = useState(parentProfile?.homeCoordinates || parentProfile?.addressDetails?.coordinates || null);
  const [hubLocality, setHubLocality] = useState(parentProfile?.addressDetails?.detectedLocality || parentProfile?.deliveryAddress || '');
  const [hubGpsStatus, setHubGpsStatus] = useState('idle');
  const [hubGpsAccuracy, setHubGpsAccuracy] = useState(parentProfile?.addressDetails?.accuracy || null);

  useEffect(() => {
    if (parentProfile?.addressDetails) {
      setHubDoor(parentProfile.addressDetails.doorStreet || '');
      setHubVillage(parentProfile.addressDetails.areaVillage || '');
      setHubCity(parentProfile.addressDetails.city || '');
      setHubPincode(parentProfile.addressDetails.pincode || '');
      setHubLocality(parentProfile.addressDetails.detectedLocality || parentProfile.deliveryAddress || '');
    }
    if (parentProfile?.homeCoordinates) setHubCoords(parentProfile.homeCoordinates);
  }, [parentProfile]);

  const isPermanentGpsVerified = !!parentProfile?.isPermanentGpsVerified;

  const detectHubLiveLocation = (isManualClick = true) => {
    detectDevicePositionWithAddress({
      onStart: () => setHubGpsStatus('locating'),
      onPosition: ({ lat, lng, accuracy }) => {
        setHubCoords({ lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) });
        setHubGpsAccuracy(accuracy);
        setHubGpsStatus('success');
      },
      onAddress: ({ accuracy, resolved, street, village, city, postcode, matchedAddress }) => {
        setHubLocality(resolved);
        if (matchedAddress) {
          if (village) setHubVillage(village);
          if (city) setHubCity(city);
          if (postcode) setHubPincode(postcode);
          if (street) setHubDoor(street);
          if (isManualClick) {
            showToast(`📍 Live location detected: ${resolved} (±${accuracy}m accuracy)`, 'success');
          }
        } else if (isManualClick) {
          showToast(`📍 Live GPS locked (${resolved})`, 'success');
        }
      },
      onError: () => {
        setHubGpsStatus('fallback');
        if (isManualClick) {
          showToast('⚠️ Could not access device GPS. Please enable location permissions in browser settings.', 'error');
        }
      },
      timeout: 8000,
      retryLowAccuracyOnFail: true,
    });
  };

  useEffect(() => {
    if (activeTab === 'parent-details' && !parentProfile?.isPermanentGpsVerified && hubGpsStatus === 'idle') {
      detectHubLiveLocation(false);
    }
  }, [activeTab, parentProfile?.isPermanentGpsVerified]);

  const handleConfirmPermanentGps = () => {
    updateParentProfile({
      isPermanentGpsVerified: true,
      permanentCoordinates: hubCoords,
      homeCoordinates: hubCoords,
      addressDetails: {
        ...(parentProfile?.addressDetails || {}),
        coordinates: hubCoords,
        accuracy: hubGpsAccuracy,
        detectedLocality: hubLocality,
      },
    });
    showToast('🔒 Permanent Doorstep GPS Verified & Locked for Rider Pickups!', 'success');
  };

  const handleRevertToSignupGps = () => {
    const origCoords = parentProfile?.addressDetails?.coordinates || parentProfile?.homeCoordinates || null;
    setHubCoords(origCoords);
    setHubLocality(parentProfile?.addressDetails?.detectedLocality || parentProfile?.deliveryAddress || '');
    showToast('📌 Set back to registered signup location coordinates.', 'info');
  };

  const [showAddressChangeModal, setShowAddressChangeModal] = useState(false);
  const [changeScope, setChangeScope] = useState('both');
  const [changeReason, setChangeReason] = useState('relocation');
  const [changeReasonNotes, setChangeReasonNotes] = useState('');
  const [newDoor, setNewDoor] = useState(hubDoor);
  const [newVillage, setNewVillage] = useState(hubVillage);
  const [newCity, setNewCity] = useState(hubCity);
  const [newPincode, setNewPincode] = useState(hubPincode);
  const [newCoords, setNewCoords] = useState(hubCoords);
  const [newLocality, setNewLocality] = useState(hubLocality);
  const [newGpsStatus, setNewGpsStatus] = useState('idle');
  const [, setNewGpsAccuracy] = useState(null);
  const [newSchoolDistrict, setNewSchoolDistrict] = useState(parentProfile?.addressDetails?.schoolDistrict || 'Chennai');
  const [newSchoolName, setNewSchoolName] = useState(parentProfile?.schoolName || '');
  const [newSchoolMapsLink, setNewSchoolMapsLink] = useState(parentProfile?.schoolMapsLink || '');
  const [newSchoolCoords, setNewSchoolCoords] = useState(null);

  const openAddressChangeModal = () => {
    setNewDoor(hubDoor);
    setNewVillage(hubVillage);
    setNewCity(hubCity);
    setNewPincode(hubPincode);
    setNewCoords(hubCoords);
    setNewLocality(hubLocality);
    setNewSchoolDistrict(parentProfile?.addressDetails?.schoolDistrict || 'Chennai');
    setNewSchoolName(parentProfile?.schoolName || '');
    setNewSchoolMapsLink(parentProfile?.schoolMapsLink || '');
    setNewSchoolCoords(null);
    setChangeReasonNotes('');
    setShowAddressChangeModal(true);
  };

  const detectNewHomeLiveLocation = () => {
    detectDevicePositionWithAddress({
      onStart: () => setNewGpsStatus('locating'),
      onPosition: ({ lat, lng, accuracy }) => {
        setNewCoords({ lat, lng });
        setNewGpsAccuracy(accuracy);
        setNewGpsStatus('success');
      },
      onAddress: ({ resolved, street, village, city, postcode, matchedAddress }) => {
        setNewLocality(resolved);
        if (matchedAddress) {
          if (village) setNewVillage(village);
          if (city) setNewCity(city);
          if (postcode) setNewPincode(postcode);
          if (street && !newDoor) setNewDoor(street);
        }
      },
      onError: () => setNewGpsStatus('fallback'),
      timeout: 10000,
    });
  };

  const handleSaveAddressChange = (e) => {
    e.preventDefault();
    if (!changeReasonNotes.trim()) return showToast('Please provide the reason / details for change of address.', 'error');
    const isUpdatingHome = changeScope === 'home' || changeScope === 'both';
    const isUpdatingSchool = changeScope === 'school' || changeScope === 'both';

    if (isUpdatingHome && (!newDoor.trim() || !newVillage.trim() || newPincode.trim().length !== 6)) {
      return showToast('Please fill in complete doorstep address details.', 'error');
    }
    if (isUpdatingSchool && !newSchoolName.trim()) {
      return showToast('Please search or select a new school delivery destination.', 'error');
    }

    const finalSchool = isUpdatingSchool ? newSchoolName.trim() : (parentProfile?.schoolName || '');
    const finalSchoolCoords = isUpdatingSchool
      ? (newSchoolCoords || lookupTnSchoolCoordinates(finalSchool, newSchoolDistrict, newSchoolMapsLink))
      : (parentProfile?.schoolCoordinates || (finalSchool ? lookupTnSchoolCoordinates(finalSchool, newSchoolDistrict) : null));
    const finalSchoolMapsLink = isUpdatingSchool
      ? (newSchoolMapsLink || finalSchoolCoords?.mapsLink || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(finalSchool + ', ' + newSchoolDistrict + ', Tamil Nadu')}`)
      : (parentProfile?.schoolMapsLink || finalSchoolCoords?.mapsLink || (finalSchool ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(finalSchool + ', Tamil Nadu')}` : ''));

    const finalDoor = isUpdatingHome ? newDoor.trim() : hubDoor;
    const finalVillage = isUpdatingHome ? newVillage.trim() : hubVillage;
    const finalCity = isUpdatingHome ? newCity.trim() : hubCity;
    const finalPincode = isUpdatingHome ? newPincode.trim() : hubPincode;
    const finalCoords = isUpdatingHome ? newCoords : hubCoords;
    const finalLocality = isUpdatingHome ? (newLocality || `${finalVillage}, ${finalCity}`) : hubLocality;
    const finalFormatted = `${finalDoor ? `${finalDoor}, ` : ''}${finalVillage}, ${finalCity} - ${finalPincode}`;
    const calculatedDist = calculateHaversineRoadDistance(finalCoords.lat, finalCoords.lng, finalSchoolCoords.lat, finalSchoolCoords.lng);

    if (isUpdatingSchool && finalSchool && typeof submitCustomSchool === 'function') {
      submitCustomSchool({
        name: finalSchool,
        district: newSchoolDistrict,
        mapsLink: finalSchoolMapsLink,
        lat: finalSchoolCoords?.lat,
        lng: finalSchoolCoords?.lng,
        parentName: parentProfile?.parentName,
        studentName: parentProfile?.studentName,
      });
    }

    const profilePatch = {
      deliveryAddress: finalFormatted,
      addressDetails: {
        doorStreet: finalDoor,
        areaVillage: finalVillage,
        city: finalCity,
        pincode: finalPincode,
        coordinates: finalCoords,
        accuracy: hubGpsAccuracy,
        detectedLocality: finalLocality,
        schoolDistrict: newSchoolDistrict,
      },
      homeCoordinates: finalCoords,
      schoolName: finalSchool,
      schoolDistrict: newSchoolDistrict,
      schoolCoordinates: finalSchoolCoords,
      schoolMapsLink: finalSchoolMapsLink,
      distanceKm: calculatedDist,
      isPermanentGpsVerified: true,
      lastAddressChangeReason: `${changeReason}: ${changeReasonNotes.trim()}`,
      lastAddressChangeDate: new Date().toLocaleDateString('en-IN'),
    };
    updateParentProfile(profilePatch);
    syncParentAccountWithDb({ ...parentProfile, ...profilePatch }).catch(() => {});

    if (isUpdatingHome) {
      setHubDoor(finalDoor);
      setHubVillage(finalVillage);
      setHubCity(finalCity);
      setHubPincode(finalPincode);
      setHubCoords(finalCoords);
      setHubLocality(finalLocality);
    }
    setSelectedDistance(calculatedDist);
    setEmergencyPickupAddress(finalFormatted);
    setEmergencyDistance(calculatedDist);
    setShowAddressChangeModal(false);
    showToast(`✅ Address & School Updated Everywhere! New corridor distance: ${calculatedDist} km to ${finalSchool}.`, 'success');
  };

  const handleDoorstepLocationSaved = ({ coords, formattedAddress, addressDetails, accuracy }) => {
    if (pinpointTargetContext === 'hub') {
      setHubCoords(coords);
      setHubLocality(formattedAddress);
      if (addressDetails.areaVillage) setHubVillage(addressDetails.areaVillage);
      if (addressDetails.city) setHubCity(addressDetails.city);
      if (addressDetails.pincode) setHubPincode(addressDetails.pincode);
      if (addressDetails.doorStreet) setHubDoor(addressDetails.doorStreet);
      setHubGpsAccuracy(accuracy || 3);
      setHubGpsStatus('success');

      const targetSchool = parentProfile?.schoolCoordinates || getSchoolCoordinates(parentProfile?.schoolName, parentProfile?.schoolDistrict);
      const calculatedDist = (targetSchool?.lat && targetSchool?.lng)
        ? calculateHaversineRoadDistance(coords.lat, coords.lng, targetSchool.lat, targetSchool.lng)
        : 0;
      setSelectedDistance(calculatedDist);
      const hubPatch = {
        deliveryAddress: formattedAddress,
        homeCoordinates: coords,
        addressDetails: { ...parentProfile?.addressDetails, ...addressDetails, coordinates: coords, accuracy: accuracy || 3 },
        distanceKm: calculatedDist,
        isPermanentGpsVerified: true,
      };
      updateParentProfile(hubPatch);
      syncParentAccountWithDb({ ...parentProfile, ...hubPatch }).catch(() => {});
      showToast(`Exact doorstep locked with ±${accuracy || 3}m accuracy! Road distance: ${calculatedDist} km to school.`, 'success');
    } else if (pinpointTargetContext === 'emergency') {
      setLiveCoords(coords);
      setGpsAccuracy(accuracy || 3);
      setGpsStatus('success');
      setDetectedLocationName(formattedAddress);
      setEmergencyPickupAddress(formattedAddress);
      const dist = (targetSchoolCoords?.lat && targetSchoolCoords?.lng)
        ? calculateHaversineRoadDistance(coords.lat, coords.lng, targetSchoolCoords.lat, targetSchoolCoords.lng)
        : 0;
      setEmergencyDistance(dist);
      showToast(`Exact emergency pickup pinned at ${formattedAddress}`, 'success');
    } else if (pinpointTargetContext === 'modal') {
      setNewCoords(coords);
      setNewLocality(formattedAddress);
      if (addressDetails.doorStreet) setNewDoor(addressDetails.doorStreet);
      if (addressDetails.areaVillage) setNewVillage(addressDetails.areaVillage);
      if (addressDetails.city) setNewCity(addressDetails.city);
      if (addressDetails.pincode) setNewPincode(addressDetails.pincode);
      setNewGpsAccuracy(accuracy || 3);
      setNewGpsStatus('success');
      showToast('New doorstep position pinpointed!', 'success');
    }
  };

  const detectLiveLocation = () => {
    detectDevicePositionWithAddress({
      onStart: () => setGpsStatus('locating'),
      onPosition: ({ lat, lng, accuracy }) => {
        setLiveCoords({ lat, lng });
        setGpsAccuracy(accuracy);
        setGpsStatus('success');
        const dist = (targetSchoolCoords?.lat && targetSchoolCoords?.lng)
          ? calculateHaversineRoadDistance(lat, lng, targetSchoolCoords.lat, targetSchoolCoords.lng)
          : 0;
        setEmergencyDistance(dist);
      },
      onAddress: ({ resolved }) => {
        setDetectedLocationName(resolved);
        setEmergencyPickupAddress(customBuildingNote.trim() ? `${customBuildingNote.trim()}, ${resolved}` : resolved);
      },
      onError: () => {
        setGpsStatus('fallback');
        const fallbackLat = parentProfile?.homeCoordinates?.lat || null;
        const fallbackLng = parentProfile?.homeCoordinates?.lng || null;
        if (fallbackLat && fallbackLng && targetSchoolCoords?.lat && targetSchoolCoords?.lng) {
          setLiveCoords({ lat: fallbackLat, lng: fallbackLng });
          setEmergencyDistance(calculateHaversineRoadDistance(fallbackLat, fallbackLng, targetSchoolCoords.lat, targetSchoolCoords.lng));
          const registeredAddr = parentProfile?.deliveryAddress || 'Registered Pickup Pin';
          setDetectedLocationName(registeredAddr);
          setEmergencyPickupAddress(customBuildingNote.trim() ? `${customBuildingNote.trim()}, ${registeredAddr}` : registeredAddr);
        } else {
          setDetectedLocationName('Enable browser GPS or use Pinpoint on Map');
        }
      },
      timeout: 8000,
    });
  };

  const handleCustomBuildingChange = (note) => {
    setCustomBuildingNote(note);
    if (addressType === 'custom') {
      const coordFallback = liveCoords?.lat ? `GPS (${liveCoords.lat.toFixed(4)}°, ${liveCoords.lng.toFixed(4)}°)` : 'Custom Location';
      const base = detectedLocationName || coordFallback;
      setEmergencyPickupAddress(note.trim() ? `${note.trim()}, ${base}` : base);
    }
  };

  const setTestLivePin = (lat, lng, name) => {
    setLiveCoords({ lat, lng });
    setDetectedLocationName(name);
    setGpsStatus('success');
    const dist = (targetSchoolCoords?.lat && targetSchoolCoords?.lng)
      ? calculateHaversineRoadDistance(lat, lng, targetSchoolCoords.lat, targetSchoolCoords.lng)
      : 0;
    setEmergencyDistance(dist);
    setEmergencyPickupAddress(customBuildingNote.trim() ? `${customBuildingNote.trim()}, ${name}` : name);
  };

  const extraEmergencyKm = Math.max(0, emergencyDistance - 3.0);
  const emergencyDistanceSurcharge = Math.round(extraEmergencyKm * 10);
  const emergencyTotalPrice = 65 + emergencyDistanceSurcharge;
  const emergencyRiderPayout = Math.round(emergencyTotalPrice * 0.85);
  const emergencyPlatformPayout = emergencyTotalPrice - emergencyRiderPayout;

  const handleQuickFoodReady = () => {
    if (!hasActiveSubscription) {
      if (pendingCharge) {
        showToast('Please complete your pending YouPI payment into LunchMate Escrow before starting daily delivery.', 'error');
        setActiveTab('payments');
      } else {
        showToast('Please select a subscription pass and pay via YouPI Escrow before starting daily deliveries.', 'error');
        setActiveTab('subscription');
      }
      return;
    }
    if (!parentProfile?.deliveryAddress || !parentProfile?.schoolName) {
      showToast('Please add your home pickup address and child’s school in Parent Details first.', 'error');
      setActiveTab('parent-details');
      return;
    }

    const cutoffRes = typeof isFoodReadyWithinCutoff === 'function'
      ? isFoodReadyWithinCutoff(parentProfile?.lunchTime || '12:30 PM')
      : { withinWindow: true };
    const cutoffOk = typeof cutoffRes === 'object' ? (cutoffRes?.withinWindow !== false) : Boolean(cutoffRes);
    if (!cutoffOk) {
      showToast(cutoffRes?.warning || `⏰ Food Ready Cutoff Reminder: Please mark Food Ready at least 45 mins before ${parentProfile?.lunchTime || '12:30 PM'} for guaranteed gate arrival.`, 'warning');
    }

    if (activeOrder && normStatus(activeOrder.status) === STATUS.ASSIGNED && typeof markFoodReady === 'function') {
      markFoodReady(activeOrder.id);
      setActiveTab('orders');
      return;
    }

    const homeCoords = parentProfile?.homeCoordinates || parentProfile?.addressDetails?.coordinates || null;
    const schoolCoords = parentProfile?.schoolCoordinates || targetSchoolCoords || null;
    const distKm = autoDistance || parentProfile?.distanceKm || 0;
    const extraKm = Math.max(0, distKm - 3.0);
    const calculatedPrice = hasActiveSubscription
      ? (parentProfile?.dailyRate || (40 + Math.round(extraKm * 8)))
      : (50 + Math.round(extraKm * 10));

    const payload = {
      parentName: parentProfile?.parentName || 'Parent',
      parentPhone: parentProfile?.parentPhone || '',
      studentName: parentProfile?.studentName || 'Student',
      schoolName: parentProfile.schoolName,
      schoolMapsLink: parentProfile?.schoolMapsLink || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(parentProfile.schoolName + ', Tamil Nadu')}`,
      schoolCoordinates: schoolCoords,
      homeCoordinates: homeCoords,
      classDept: parentProfile?.studentClass || '',
      lunchTime: parentProfile?.lunchTime || '12:30 PM',
      pickupAddress: parentProfile.deliveryAddress,
      deliveryAddress: `${parentProfile.schoolName} Gate`,
      distanceKm: distKm,
      price: calculatedPrice,
      paymentMode: hasActiveSubscription ? 'subscription' : 'daily',
      termsAccepted: true,
    };

    if (typeof markFoodReady === 'function') {
      markFoodReady(payload);
    } else {
      createOrder(payload);
    }
    setActiveTab('orders');
  };

  const handleEmergencySubmit = (e) => {
    e.preventDefault();
    if (!parentProfile?.schoolName) {
      showToast('Please set your child’s school under Parent Details before dispatching.', 'error');
      setActiveTab('parent-details');
      return;
    }
    const coordTag = liveCoords?.lat && liveCoords?.lng ? `[GPS: ${liveCoords.lat.toFixed(4)}°N, ${liveCoords.lng.toFixed(4)}°E]` : null;
    const fullPickupDetails = addressType === 'home'
      ? (parentProfile?.deliveryAddress || '')
      : [customBuildingNote.trim() ? `Door/Floor: ${customBuildingNote.trim()}` : null, detectedLocationName || null, coordTag].filter(Boolean).join(' • ');

    if (!fullPickupDetails) {
      return showToast('Please enter or detect a pickup location before dispatching.', 'error');
    }

    createOrder({
      parentName: `${parentProfile?.parentName || 'Parent'} (Emergency Solo)`,
      parentPhone: parentProfile?.parentPhone || '',
      studentName: parentProfile?.studentName || 'Student',
      schoolName: parentProfile.schoolName,
      schoolMapsLink: parentProfile?.schoolMapsLink || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(parentProfile.schoolName + ', Tamil Nadu')}`,
      schoolCoordinates: parentProfile?.schoolCoordinates || targetSchoolCoords,
      homeCoordinates: addressType === 'custom' ? liveCoords : (parentProfile?.homeCoordinates || parentProfile?.addressDetails?.coordinates),
      classDept: parentProfile?.studentClass || '',
      lunchTime: parentProfile?.lunchTime || '12:30 PM',
      pickupAddress: fullPickupDetails,
      landmark: customBuildingNote.trim(),
      distanceKm: emergencyDistance,
      price: emergencyTotalPrice,
      paymentMode: 'emergency',
      recipientType: 'School Staff / Gate Office',
      termsAccepted: true,
    });
    showToast(`⚡ Priority Emergency Rider dispatched for ${parentProfile?.studentName || 'your child'}! ₹${emergencyTotalPrice} secured in escrow.`, 'success');
    setActiveTab('orders');
  };

  return (
    <div className="lm-aurora-shell" style={{ minHeight: '100dvh', padding: 'clamp(16px, 3vw, 40px) 0 calc(64px + env(safe-area-inset-bottom, 0px))' }}>
      <AuroraBackdrop />
      <div className="noise-overlay" />
      <div className="container" style={{ position: 'relative', zIndex: 1 }}>
        <ParentHeroSection
          darkMode={darkMode}
          parentProfile={parentProfile}
          hasActiveSubscription={hasActiveSubscription}
          pendingCharge={pendingCharge}
          activeOrder={activeOrder}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          setIsTrackingActive={setIsTrackingActive}
          setShowTour={setShowTour}
          setEditSchoolForm={setEditSchoolForm}
          setShowSchoolModal={setShowSchoolModal}
          openLogin={openLogin}
          handleQuickFoodReady={handleQuickFoodReady}
          holidayPauseConfig={holidayPauseConfig}
          handleToggleHolidayPause={handleToggleHolidayPause}
          hubVillage={hubVillage}
        />

        <div id="lm-tab-panel" style={{ scrollMarginTop: 96 }} />
        {activeTab === 'orders' && (
          <ParentOrdersTab
            darkMode={darkMode}
            parentProfile={parentProfile}
            holidayPauseConfig={holidayPauseConfig}
            setShowHolidayModal={setShowHolidayModal}
            handleToggleHolidayPause={handleToggleHolidayPause}
            activeOrder={activeOrder}
            hasActiveSubscription={hasActiveSubscription}
            pendingCharge={pendingCharge}
            setActiveTab={setActiveTab}
            setShowTour={setShowTour}
            targetSchoolCoords={targetSchoolCoords}
            autoDistance={autoDistance}
            selectedSchool={selectedSchool}
            updateOrderStatus={updateOrderStatus}
            setIsTrackingActive={setIsTrackingActive}
            showToast={showToast}
            handleQuickFoodReady={handleQuickFoodReady}
            pendingRatingOrder={pendingRatingOrder}
            submitDailyDriverRating={submitDailyDriverRating}
          />
        )}

        {activeTab === 'emergency' && (
          <ParentEmergencyTab
            darkMode={darkMode}
            parentProfile={parentProfile}
            handleEmergencySubmit={handleEmergencySubmit}
            addressType={addressType}
            setAddressType={setAddressType}
            setEmergencyPickupAddress={setEmergencyPickupAddress}
            setEmergencyDistance={setEmergencyDistance}
            detectLiveLocation={detectLiveLocation}
            gpsStatus={gpsStatus}
            gpsAccuracy={gpsAccuracy}
            liveCoords={liveCoords}
            detectedLocationName={detectedLocationName}
            setPinpointTargetContext={setPinpointTargetContext}
            setShowDoorstepPinpointModal={setShowDoorstepPinpointModal}
            setTestLivePin={setTestLivePin}
            customBuildingNote={customBuildingNote}
            handleCustomBuildingChange={handleCustomBuildingChange}
            emergencyDistance={emergencyDistance}
            targetSchoolCoords={targetSchoolCoords}
            extraEmergencyKm={extraEmergencyKm}
            emergencyDistanceSurcharge={emergencyDistanceSurcharge}
            emergencyTotalPrice={emergencyTotalPrice}
            emergencyRiderPayout={emergencyRiderPayout}
            emergencyPlatformPayout={emergencyPlatformPayout}
          />
        )}

        {activeTab === 'subscription' && (
          <ParentSubscriptionTab
            darkMode={darkMode}
            parentProfile={parentProfile}
            holidayPauseConfig={holidayPauseConfig}
            handleToggleHolidayPause={handleToggleHolidayPause}
            autoDistance={autoDistance}
            hasActiveSubscription={hasActiveSubscription}
            isRenewalWindow={isRenewalWindow}
            remainingDays={remainingDays}
            pendingCharge={pendingCharge}
            isCreatingCharge={isCreatingCharge}
            setActiveTab={setActiveTab}
            visiblePlans={visiblePlans}
            calculatePlanBreakdown={calculatePlanBreakdown}
            showToast={showToast}
            onSelectPlanForPayment={handleSelectPlanForPayment}
            emergencyTotalPrice={emergencyTotalPrice}
            showSimSandbox={showSimSandbox}
            setShowSimSandbox={setShowSimSandbox}
            handleSimulateDelivery={handleSimulateDelivery}
            handleSimulateAutoPause={handleSimulateAutoPause}
            handleSimulateRenewalWindow={handleSimulateRenewalWindow}
            handleResetToFresh={handleResetToFresh}
          />
        )}

        {activeTab === 'payments' && (
          <ParentPaymentsTab
            darkMode={darkMode}
            parentProfile={parentProfile}
            hasActiveSubscription={hasActiveSubscription}
            pendingCharge={pendingCharge}
            selectedCheckoutPlan={selectedCheckoutPlan}
            dbTransactions={dbTransactions}
            dbSyncState={dbSyncState}
            dbSyncError={dbSyncError}
            onVerifyYoupiPayment={handleVerifyYoupiPayment}
            onCancelPendingPayment={handleCancelPendingPayment}
            onRefreshDbStatus={refreshPaymentStatusFromDb}
            onOpenPlanSelection={() => setActiveTab('subscription')}
            onStartDelivery={() => setActiveTab('orders')}
          />
        )}

        {activeTab === 'reports' && (
          <div id="reports-wallet-tab">
            <ParentReportsTab
              parentProfile={parentProfile}
              historyLogs={contextHistoryLogs && contextHistoryLogs.length > 0 ? contextHistoryLogs : historyLogs}
              dbTransactions={dbTransactions}
              orders={orders}
              holidayLeaves={holidayLeaves}
            />
          </div>
        )}

        {activeTab === 'parent-details' && (
          <ParentDetailsTab
            darkMode={darkMode}
            parentProfile={parentProfile}
            hasActiveSubscription={hasActiveSubscription}
            setShowSchoolModal={setShowSchoolModal}
            isPermanentGpsVerified={isPermanentGpsVerified}
            hubGpsStatus={hubGpsStatus}
            hubGpsAccuracy={hubGpsAccuracy}
            hubCoords={hubCoords}
            hubLocality={hubLocality}
            detectHubLiveLocation={detectHubLiveLocation}
            setPinpointTargetContext={setPinpointTargetContext}
            setShowDoorstepPinpointModal={setShowDoorstepPinpointModal}
            handleRevertToSignupGps={handleRevertToSignupGps}
            handleConfirmPermanentGps={handleConfirmPermanentGps}
            hubDoor={hubDoor}
            hubVillage={hubVillage}
            hubCity={hubCity}
            hubPincode={hubPincode}
            openAddressChangeModal={openAddressChangeModal}
            targetSchoolCoords={targetSchoolCoords}
          />
        )}

        <ParentAddressChangeModal
          isOpen={showAddressChangeModal}
          onClose={() => setShowAddressChangeModal(false)}
          darkMode={darkMode}
          parentProfile={parentProfile}
          handleSaveAddressChange={handleSaveAddressChange}
          changeScope={changeScope}
          setChangeScope={setChangeScope}
          changeReason={changeReason}
          setChangeReason={setChangeReason}
          changeReasonNotes={changeReasonNotes}
          setChangeReasonNotes={setChangeReasonNotes}
          detectNewHomeLiveLocation={detectNewHomeLiveLocation}
          newGpsStatus={newGpsStatus}
          setPinpointTargetContext={setPinpointTargetContext}
          setShowDoorstepPinpointModal={setShowDoorstepPinpointModal}
          newCoords={newCoords}
          newDoor={newDoor}
          setNewDoor={setNewDoor}
          newVillage={newVillage}
          setNewVillage={setNewVillage}
          newCity={newCity}
          setNewCity={setNewCity}
          newPincode={newPincode}
          setNewPincode={setNewPincode}
          newSchoolDistrict={newSchoolDistrict}
          setNewSchoolDistrict={setNewSchoolDistrict}
          newSchoolName={newSchoolName}
          setNewSchoolName={setNewSchoolName}
          newSchoolMapsLink={newSchoolMapsLink}
          setNewSchoolMapsLink={setNewSchoolMapsLink}
          setNewSchoolCoords={setNewSchoolCoords}
          hubCoords={hubCoords}
        />

        <ParentSchoolEditModal
          isOpen={showSchoolModal}
          onClose={() => setShowSchoolModal(false)}
          darkMode={darkMode}
          parentProfile={parentProfile}
          editSchoolForm={editSchoolForm}
          setEditSchoolForm={setEditSchoolForm}
          updateParentProfile={updateParentProfile}
          setSelectedDistance={setSelectedDistance}
          setHistoryLogs={setHistoryLogs}
          showToast={showToast}
        />

        <HolidayPauseModal
          isOpen={showHolidayModal}
          onClose={() => setShowHolidayModal(false)}
          darkMode={darkMode}
          holidayPauseConfig={holidayPauseConfig}
          parentProfile={parentProfile}
          onConfirmHolidayPause={handleConfirmHolidayPause}
          onConfirmCustomHoliday={handleConfirmCustomHoliday}
          customStartDate={customStartDate}
          setCustomStartDate={setCustomStartDate}
          customEndDate={customEndDate}
          setCustomEndDate={setCustomEndDate}
          calculateDateDiffDays={calculateDateDiffDays}
          presets={HOLIDAY_PRESETS}
        />

        <OnboardingTourModal
          isOpen={showTour}
          onClose={() => {
            setShowTour(false);
            updateParentProfile({ showOnboardingTour: false });
          }}
          onFinish={() => {
            setShowTour(false);
            updateParentProfile({ showOnboardingTour: false });
          }}
          darkMode={darkMode}
          onSelectTab={setActiveTab}
          onFoodReady={handleQuickFoodReady}
          onOpenHolidayPause={() => setShowHolidayModal(true)}
          onOpenSchoolEdit={() => setShowSchoolModal(true)}
          holidayPauseConfig={holidayPauseConfig}
          parentProfile={parentProfile}
        />

        <PaymentEscrowModal
          isOpen={!!paymentPlanModal}
          onClose={() => setPaymentPlanModal(null)}
          plan={paymentPlanModal?.plan}
          breakdown={paymentPlanModal?.breakdown}
          parentProfile={parentProfile}
          onPaymentSuccess={handlePaymentSuccess}
          darkMode={darkMode}
        />

        <DoorstepPinpointModal
          isOpen={showDoorstepPinpointModal}
          onClose={() => setShowDoorstepPinpointModal(false)}
          initialCoords={
            pinpointTargetContext === 'emergency'
              ? liveCoords
              : pinpointTargetContext === 'modal'
                ? newCoords
                : hubCoords
          }
          initialAddress={
            pinpointTargetContext === 'emergency'
              ? emergencyPickupAddress
              : pinpointTargetContext === 'modal'
                ? newLocality
                : (parentProfile?.deliveryAddress || hubLocality)
          }
          onSaveLocation={handleDoorstepLocationSaved}
          darkMode={darkMode}
        />
      </div>
    </div>
  );
};

export default ParentDashboard;
