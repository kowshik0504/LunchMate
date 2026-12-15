import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth } from '../config/firebase';
import { initialDrivers, initialOrders } from '../data/mockData';
import { getDistrictResidentialHub, lookupTnSchoolCoordinates } from '../data/tnSchoolsData';
import {
  ORDER_STATUSES,
  RIDER_SHARE_RATIO,
  OFF_ROUTE_THRESHOLD_METERS,
  normalizeOrderStatus,
  getOrderStatusLabel,
  generateFourDigitOtp,
} from '../utils/deliveryConstants';
import {
  getTomorrowDateIso,
  isPreviousDayLeaveAllowed,
  isFoodReadyWithinCutoff,
  getTomorrowLeaveStudents,
  buildDailyAttendancePrompt,
} from '../utils/leaveHelpers';
import { calculateHaversineRoadDistance, isOffRouteCorridor } from '../utils/roadRouting';
import { buildGoogleMapsPlaceUrl } from '../utils/mapsUrl';
import {
  getStoredAuthToken,
  getStoredAuthUser,
  setStoredAuthToken,
  setStoredAuthUser,
  clearStoredAuthSession,
} from '../services/apiClient';
import {
  fetchCurrentSession,
  fetchBackendOrders,
  createBackendOrder,
  acceptBackendOrder,
  markBackendFoodReady,
  postBackendOrderLocation,
  verifyBackendPickupOtp,
  verifyBackendGateOtp,
  rateBackendOrder,
  fetchBackendDrivers,
  fetchDriverWalletFromDb,
  verifyBackendDriver,
  submitDriverKyc,
  updateDriverOnlineStatus,
  fetchDriverRoutes,
  acceptDriverRoute,
  withdrawDriverWallet,
  updateBackendOrderStatus,
  fetchBackendLeaves,
  fetchTomorrowLeaveSkip,
  createBackendLeave,
  deleteBackendLeave,
  fetchBackendNotifications,
  markBackendNotificationRead,
  respondBackendAttendance,
  submitSchoolToDb,
  reviewSchoolInDb,
  fetchSupportTickets,
  createSupportTicket,
  updateSupportTicket,
} from '../services/authService';
import { buildSubscriptionPatchFromDb } from '../services/paymentService';

const AppStateContext = createContext();

const SYNC_CHANNEL_NAME = 'lunchmate-sync-v1';
const THEME_STORAGE_KEY = 'lunchmate-theme-v2';

const STORAGE_KEYS = {
  drivers: 'lm-drivers',
  orders: 'lm-orders',
  parentProfile: 'lm-parent-profile',
  escalatedChats: 'lm-escalated-chats',
  pendingSchools: 'lm-pending-schools',
  approvedSchools: 'lm-approved-schools',
  subRouteRequests: 'lm-sub-route-requests',
  holidayLeaves: 'lm-holiday-leaves',
  notifications: 'lm-notifications',
  historyLogs: 'lm-history-logs',
  driverWalletLedger: 'lm-driver-wallet-ledger',
  termsAccepted: 'lm-terms-accepted',
  attendanceReply: 'lm-attendance-reply',
};

const ROLE_TO_PATH = {
  landing: '/',
  parent: '/parent',
  driver: '/driver',
  admin: '/admin',
};

function readJsonStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore private mode / quota errors
  }
}

function normalizeDriverStatus(status) {
  const s = String(status || '').trim().toLowerCase();
  if (s === 'verified') return 'Verified';
  if (s === 'rejected') return 'Rejected';
  return 'Pending Verification';
}

function buildDefaultParentProfile() {
  return {
    parentName: '',
    parentPhone: '',
    studentName: '',
    studentDob: '',
    studentClass: '',
    schoolName: '',
    schoolDistrict: '',
    schoolCoordinates: null,
    schoolMapsLink: '',
    lunchTime: '12:30 PM',
    subscriptionPlan: null,
    selectedPlanId: null,
    isSubscriptionPaid: false,
    subscriptionStatus: 'INACTIVE',
    walletBalance: 0,
    passRemainingDays: 0,
    dailyRate: 0,
    escrowLockedAmount: 0,
    distanceKm: 0,
    deliveryAddress: '',
    addressDetails: {
      doorNo: '',
      street: '',
      locality: '',
      city: '',
      pincode: '',
      landmark: '',
      coordinates: null,
      schoolDistrict: '',
    },
    homeCoordinates: null,
    isPermanentGpsVerified: false,
    hasUsedTrial: false,
    showOnboardingTour: false,
    // Same-driver daily routing + 1-week trial + rating + standby fallback
    routeConfirmedByDriver: false,
    assignedDriverId: null,
    assignedDriverName: null,
    assignedDriverPhone: null,
    assignedDriverVehicle: null,
    assignedDriverRating: null,
    backupDriver: null,
    isUsingBackupDriver: false,
    driverUnavailableReason: '',
    trialStartDate: null,
    trialDay: 0,
    trialStatus: 'none',
    dailyRatings: [],
    pendingRatingOrderId: null,
  };
}

function hydrateParentProfile() {
  const defaults = buildDefaultParentProfile();
  const saved = readJsonStorage(STORAGE_KEYS.parentProfile, null);
  if (!saved || typeof saved !== 'object') return defaults;

  const schoolName = saved.schoolName || '';
  const schoolDistrict = saved.schoolDistrict || saved.addressDetails?.schoolDistrict || '';
  const homeCoordinates = saved.homeCoordinates || saved.addressDetails?.coordinates || null;
  let schoolCoordinates = saved.schoolCoordinates || null;
  if (!schoolCoordinates && schoolName) {
    const lookedUp = lookupTnSchoolCoordinates(schoolName, schoolDistrict);
    if (lookedUp?.lat && lookedUp?.lng) {
      schoolCoordinates = { lat: Number(lookedUp.lat), lng: Number(lookedUp.lng) };
    }
  }

  let distanceKm = Number(saved.distanceKm) || 0;
  if (!distanceKm && homeCoordinates?.lat && schoolCoordinates?.lat) {
    distanceKm = calculateHaversineRoadDistance(
      homeCoordinates.lat,
      homeCoordinates.lng,
      schoolCoordinates.lat,
      schoolCoordinates.lng
    );
  }

  return {
    ...defaults,
    ...saved,
    schoolName,
    schoolDistrict,
    schoolCoordinates,
    homeCoordinates,
    addressDetails: { ...defaults.addressDetails, ...(saved.addressDetails || {}) },
    distanceKm,
    dailyRatings: Array.isArray(saved.dailyRatings) ? saved.dailyRatings : [],
  };
}

function resolveInitialNavigation() {
  if (typeof window === 'undefined') return { role: 'landing', login: false, intended: 'parent' };
  const path = window.location.pathname.toLowerCase();
  const user = getStoredAuthUser();
  const hasToken = Boolean(getStoredAuthToken());

  if (path === '/login') {
    return { role: 'landing', login: true, intended: 'parent' };
  }
  if (path === '/parent' || path === '/driver' || path === '/admin') {
    const requested = path.slice(1);
    if (hasToken || user?.role) {
      return { role: requested, login: false, intended: requested };
    }
    return { role: 'landing', login: true, intended: requested };
  }
  if (hasToken && user?.role) {
    const roleLower = String(user.role).toLowerCase();
    if (roleLower === 'parent' || roleLower === 'driver' || roleLower === 'admin') {
      return { role: roleLower, login: false, intended: roleLower };
    }
  }
  return { role: 'landing', login: false, intended: 'parent' };
}

function hydrateDrivers() {
  const saved = readJsonStorage(STORAGE_KEYS.drivers, null);
  const source = Array.isArray(saved) && saved.length > 0 ? saved : initialDrivers;
  return source.map((d) => ({
    ...d,
    status: normalizeDriverStatus(d.status),
    tripsToday: Number(d.tripsToday) || 0,
    earningsToday: Number(d.earningsToday) || 0,
    walletBalance: Number(d.walletBalance) || 0,
  }));
}

function normalizeDriverFromBackend(d, fallbackUser = null) {
  if (!d) return null;
  const id = d.driverId || d.driver_id || d.id || fallbackUser?.id;
  return {
    id,
    driverId: id,
    name: d.name || fallbackUser?.name || 'Driver',
    phone: d.phone || fallbackUser?.phone || '',
    vehicle: d.vehicle || d.vehicleModel || d.vehicle_model || 'Two-Wheeler EV',
    vehicleModel: d.vehicleModel || d.vehicle_model || '',
    licenseNumber: d.licenseNumber || d.license_number || '',
    area: d.area || 'Chennai',
    rating: Number(d.rating ?? d.ratingAvg ?? d.rating_avg) || 5.0,
    ratingCount: Number(d.ratingCount ?? d.rating_count) || 0,
    status: normalizeDriverStatus(d.approvalStatus || d.approval_status || d.verificationStatus || d.status),
    isOnline: Boolean(d.isOnline ?? d.is_online),
    isAvailable: Boolean(d.isAvailable ?? d.is_available ?? true),
    walletBalance: Number(d.walletBalance ?? d.wallet_balance) || 0,
    tripsToday: Number(d.tripsToday) || 0,
    earningsToday: Number(d.earningsToday) || 0,
    documents: {
      aadhaar: d.documents?.aadhaar ?? d.aadhaar_file_path ?? null,
      pan: d.documents?.pan ?? d.pan_file_path ?? null,
      license: d.documents?.license ?? d.license_doc_path ?? null,
    },
  };
}

function normalizeStoredOrder(o) {
  const gateOtp = o.gateOtp || o.deliveryOtp || generateFourDigitOtp();
  return {
    ...o,
    id: o.id || o.orderId,
    price: Number(o.price ?? o.totalAmount ?? o.dailyRate ?? 45),
    status: normalizeOrderStatus(o.status),
    pickupOtp: o.pickupOtp || generateFourDigitOtp(),
    gateOtp,
    deliveryOtp: gateOtp,
    pickupOtpVerified: Boolean(o.pickupOtpVerified),
    gateOtpVerified: Boolean(o.gateOtpVerified),
  };
}

function hydrateOrders() {
  const legacyMockIds = new Set(['LUNCH-9901', 'LUNCH-9820', 'LUNCH-9744']);
  const saved = readJsonStorage(STORAGE_KEYS.orders, null);
  if (!Array.isArray(saved)) return initialOrders;
  return saved.filter((o) => o && !legacyMockIds.has(o.id)).map(normalizeStoredOrder);
}

export const AppStateProvider = ({ children }) => {
  const initialNav = useMemo(() => resolveInitialNavigation(), []);

  const [activeRole, setActiveRoleState] = useState(initialNav.role);
  const [showLogin, setShowLogin] = useState(initialNav.login);
  const [intendedRole, setIntendedRole] = useState(initialNav.intended);

  const [authToken, setAuthToken] = useState(() => getStoredAuthToken());
  const [currentUser, setCurrentUser] = useState(() => getStoredAuthUser());
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [authRestoring, setAuthRestoring] = useState(() => Boolean(getStoredAuthToken()));

  const [drivers, setDrivers] = useState(hydrateDrivers);
  const [orders, setOrders] = useState(hydrateOrders);
  const [activeDriverId, setActiveDriverId] = useState(() => drivers[0]?.id || 'DRV-101');
  const [toastNotification, setToastNotification] = useState(null);
  const [parentProfile, setParentProfile] = useState(hydrateParentProfile);

  const [subscriptionRouteRequests, setSubscriptionRouteRequests] = useState(() =>
    readJsonStorage(STORAGE_KEYS.subRouteRequests, [])
  );
  const [holidayLeaves, setHolidayLeaves] = useState(() =>
    readJsonStorage(STORAGE_KEYS.holidayLeaves, [])
  );
  const [notifications, setNotifications] = useState(() =>
    readJsonStorage(STORAGE_KEYS.notifications, [])
  );
  const [historyLogs, setHistoryLogs] = useState(() =>
    readJsonStorage(STORAGE_KEYS.historyLogs, [])
  );
  const [driverWalletLedger, setDriverWalletLedger] = useState(() =>
    readJsonStorage(STORAGE_KEYS.driverWalletLedger, [])
  );
  const [termsAccepted, setTermsAccepted] = useState(() => ({
    escrow: false,
    emergency: false,
    schoolEdit: false,
    holidayPause: false,
    ...readJsonStorage(STORAGE_KEYS.termsAccepted, {}),
  }));
  const [attendanceReply, setAttendanceReply] = useState(() =>
    readJsonStorage(STORAGE_KEYS.attendanceReply, null)
  );

  const [escalatedChats, setEscalatedChats] = useState(() =>
    readJsonStorage(STORAGE_KEYS.escalatedChats, [])
  );
  const [pendingSchools, setPendingSchools] = useState(() =>
    readJsonStorage(STORAGE_KEYS.pendingSchools, [])
  );
  const [approvedSchools, setApprovedSchools] = useState(() =>
    readJsonStorage(STORAGE_KEYS.approvedSchools, [])
  );

  const [showWhyModal, setShowWhyModal] = useState(false);
  const openWhyModal = useCallback(() => setShowWhyModal(true), []);
  const closeWhyModal = useCallback(() => setShowWhyModal(false), []);

  // Unified dark-mode key (`lunchmate-theme-v2`, defaulting false / light)
  const [darkMode, setDarkMode] = useState(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      return saved !== null ? JSON.parse(saved) : false;
    } catch {
      return false;
    }
  });

  const channelRef = useRef(null);
  const toastTimerRef = useRef(null);
  const activeRoleRef = useRef(activeRole);
  const showLoginRef = useRef(showLogin);
  activeRoleRef.current = activeRole;
  showLoginRef.current = showLogin;

  const broadcastSync = useCallback((type, payload) => {
    try {
      channelRef.current?.postMessage({ type, payload, ts: Date.now() });
    } catch {
      // BroadcastChannel may be unsupported in strict test environments
    }
  }, []);

  const showToast = useCallback((message, type = 'info') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastNotification({ message, type, id: Date.now() });
    toastTimerRef.current = setTimeout(() => {
      setToastNotification(null);
    }, 4500);
  }, []);

  // Sync HTML `.dark` class and persist theme preference
  useEffect(() => {
    writeJsonStorage(THEME_STORAGE_KEY, darkMode);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', Boolean(darkMode));
    }
  }, [darkMode]);

  const toggleDarkMode = useCallback(() => {
    setDarkMode((prev) => {
      const next = !prev;
      broadcastSync('THEME', next);
      return next;
    });
  }, [broadcastSync]);

  // History API route sync helper
  const syncBrowserUrl = useCallback((role, isLoginOpen) => {
    if (typeof window === 'undefined' || !window.history?.pushState) return;
    const targetPath = isLoginOpen ? '/login' : ROLE_TO_PATH[role] || '/';
    const hash = !isLoginOpen && role !== 'landing' ? window.location.hash || '' : '';
    const nextUrl = `${targetPath}${hash}`;
    const currentUrl = `${window.location.pathname}${window.location.hash}`;
    if (currentUrl !== nextUrl) {
      window.history.pushState({ role, isLoginOpen }, '', nextUrl);
    }
  }, []);

  const setActiveRole = useCallback(
    (role) => {
      const safeRole = ROLE_TO_PATH[role] ? role : 'landing';
      activeRoleRef.current = safeRole;
      showLoginRef.current = false;
      setActiveRoleState(safeRole);
      setShowLogin(false);
      syncBrowserUrl(safeRole, false);
    },
    [syncBrowserUrl]
  );

  const openLogin = useCallback(
    (role = 'parent') => {
      const safeIntended = role === 'driver' || role === 'admin' ? role : 'parent';
      setIntendedRole(safeIntended);
      showLoginRef.current = true;
      setShowLogin(true);
      syncBrowserUrl(activeRoleRef.current, true);
    },
    [syncBrowserUrl]
  );

  const closeLogin = useCallback(() => {
    if (!showLoginRef.current) return;
    showLoginRef.current = false;
    setShowLogin(false);
    syncBrowserUrl(activeRoleRef.current, false);
  }, [syncBrowserUrl]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handlePopState = () => {
      const p = window.location.pathname.toLowerCase();
      if (p === '/login') {
        setShowLogin(true);
        return;
      }
      setShowLogin(false);
      if (p === '/parent' || p === '/driver' || p === '/admin') {
        setActiveRoleState(p.slice(1));
      } else {
        setActiveRoleState('landing');
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Firebase listener (retains Google sign-in email/display fallback only)
  useEffect(() => {
    try {
      const unsubscribe = onAuthStateChanged(auth, (user) => {
        setFirebaseUser(user);
      });
      return () => unsubscribe();
    } catch {
      return undefined;
    }
  }, []);

  // Cross-tab BroadcastChannel + localStorage event sync
  useEffect(() => {
    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel(SYNC_CHANNEL_NAME);
      channelRef.current = bc;
      bc.onmessage = (event) => {
        const { type, payload } = event?.data || {};
        if (!type) return;
        if (type === 'ORDERS' && Array.isArray(payload)) setOrders(payload);
        else if (type === 'DRIVERS' && Array.isArray(payload)) setDrivers(payload);
        else if (type === 'PARENT_PROFILE' && payload) setParentProfile(payload);
        else if (type === 'SUB_ROUTE_REQUESTS' && Array.isArray(payload)) setSubscriptionRouteRequests(payload);
        else if (type === 'HOLIDAY_LEAVES' && Array.isArray(payload)) setHolidayLeaves(payload);
        else if (type === 'NOTIFICATIONS' && Array.isArray(payload)) setNotifications(payload);
        else if (type === 'HISTORY_LOGS' && Array.isArray(payload)) setHistoryLogs(payload);
        else if (type === 'DRIVER_LEDGER' && Array.isArray(payload)) setDriverWalletLedger(payload);
        else if (type === 'ESCALATED_CHATS' && Array.isArray(payload)) setEscalatedChats(payload);
        else if (type === 'PENDING_SCHOOLS' && Array.isArray(payload)) setPendingSchools(payload);
        else if (type === 'APPROVED_SCHOOLS' && Array.isArray(payload)) setApprovedSchools(payload);
        else if (type === 'TERMS_ACCEPTED' && payload) setTermsAccepted(payload);
        else if (type === 'THEME' && typeof payload === 'boolean') setDarkMode(payload);
      };
    }

    const handleStorage = (e) => {
      if (!e.key || e.newValue === null) return;
      try {
        const parsed = JSON.parse(e.newValue);
        if (e.key === STORAGE_KEYS.orders && Array.isArray(parsed)) setOrders(parsed);
        else if (e.key === STORAGE_KEYS.drivers && Array.isArray(parsed)) setDrivers(parsed);
        else if (e.key === STORAGE_KEYS.parentProfile && parsed) setParentProfile(parsed);
        else if (e.key === STORAGE_KEYS.subRouteRequests && Array.isArray(parsed)) setSubscriptionRouteRequests(parsed);
        else if (e.key === STORAGE_KEYS.holidayLeaves && Array.isArray(parsed)) setHolidayLeaves(parsed);
        else if (e.key === STORAGE_KEYS.notifications && Array.isArray(parsed)) setNotifications(parsed);
        else if (e.key === STORAGE_KEYS.historyLogs && Array.isArray(parsed)) setHistoryLogs(parsed);
        else if (e.key === STORAGE_KEYS.driverWalletLedger && Array.isArray(parsed)) setDriverWalletLedger(parsed);
        else if (e.key === STORAGE_KEYS.pendingSchools && Array.isArray(parsed)) setPendingSchools(parsed);
        else if (e.key === STORAGE_KEYS.approvedSchools && Array.isArray(parsed)) setApprovedSchools(parsed);
        else if (e.key === STORAGE_KEYS.escalatedChats && Array.isArray(parsed)) setEscalatedChats(parsed);
        else if (e.key === THEME_STORAGE_KEY && typeof parsed === 'boolean') setDarkMode(parsed);
      } catch {
        // Ignore non-JSON updates
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
      if (channelRef.current) {
        channelRef.current.close();
        channelRef.current = null;
      }
    };
  }, []);

  // Helper to commit collection state atomically across React state, localStorage, and BroadcastChannel
  const commitCollection = useCallback(
    (setter, storageKey, channelType, updater) => {
      setter((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        writeJsonStorage(storageKey, next);
        broadcastSync(channelType, next);
        return next;
      });
    },
    [broadcastSync]
  );

  const appendHistoryLog = useCallback(
    (entry) => {
      const record = {
        id: `LOG-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
        timestamp: new Date().toISOString(),
        ...entry,
      };
      commitCollection(setHistoryLogs, STORAGE_KEYS.historyLogs, 'HISTORY_LOGS', (prev) =>
        [record, ...prev].slice(0, 120)
      );
      return record;
    },
    [commitCollection]
  );

  const addNotification = useCallback(
    ({ targetRole = 'all', title, message, type = 'info', actionHref = null }) => {
      const note = {
        id: `NTF-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
        targetRole: String(targetRole).toLowerCase(),
        title: title || 'LunchMate Alert',
        message: message || '',
        type,
        actionHref,
        read: false,
        createdAt: new Date().toISOString(),
      };
      commitCollection(setNotifications, STORAGE_KEYS.notifications, 'NOTIFICATIONS', (prev) =>
        [note, ...prev].slice(0, 60)
      );
      return note;
    },
    [commitCollection]
  );

  const markNotificationRead = useCallback(
    (notificationId) => {
      commitCollection(setNotifications, STORAGE_KEYS.notifications, 'NOTIFICATIONS', (prev) =>
        prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n))
      );
      if (getStoredAuthToken()) {
        markBackendNotificationRead(notificationId).catch(() => {});
      }
    },
    [commitCollection]
  );

  const markAllNotificationsRead = useCallback(() => {
    commitCollection(setNotifications, STORAGE_KEYS.notifications, 'NOTIFICATIONS', (prev) =>
      prev.map((n) => ({ ...n, read: true }))
    );
  }, [commitCollection]);

  const updateParentProfile = useCallback(
    (newDetails) => {
      commitCollection(setParentProfile, STORAGE_KEYS.parentProfile, 'PARENT_PROFILE', (prev) => {
        const merged = { ...prev, ...newDetails };
        const homeCoords = merged.homeCoordinates || merged.addressDetails?.coordinates;
        let schoolCoords = merged.schoolCoordinates;
        if (!schoolCoords && merged.schoolName) {
          const matched = lookupTnSchoolCoordinates(merged.schoolName, merged.schoolDistrict);
          if (matched?.lat && matched?.lng) {
            schoolCoords = { lat: Number(matched.lat), lng: Number(matched.lng) };
          }
        }
        let distanceKm = Number(newDetails.distanceKm ?? merged.distanceKm) || 0;
        if (
          newDetails.distanceKm === undefined &&
          homeCoords?.lat &&
          schoolCoords?.lat
        ) {
          distanceKm = calculateHaversineRoadDistance(
            homeCoords.lat,
            homeCoords.lng,
            schoolCoords.lat,
            schoolCoords.lng
          );
        }
        return {
          ...merged,
          schoolCoordinates: schoolCoords,
          distanceKm,
          schoolMapsLink:
            merged.schoolMapsLink ||
            (schoolCoords ? buildGoogleMapsPlaceUrl(schoolCoords, merged.schoolName) : ''),
        };
      });
    },
    [commitCollection]
  );

  // Sync authenticated state from backend `/api/auth/me` and active domain collections
  const hydrateFromBackend = useCallback(
    async (token) => {
      if (!token) {
        setAuthRestoring(false);
        return;
      }
      try {
        const me = await fetchCurrentSession(token);
        let sessionRoleLower = '';
        if (me?.user) {
          setCurrentUser(me.user);
          setStoredAuthUser(me.user);
          const roleLower = String(me.user.role || '').toLowerCase();
          sessionRoleLower = roleLower;
          if (roleLower === 'parent' || roleLower === 'driver' || roleLower === 'admin') {
            setActiveRoleState((prev) => (prev === 'landing' ? roleLower : prev));
          }
          if (roleLower === 'driver') {
            setActiveDriverId(me.user.id);
            const hydratedDriver = normalizeDriverFromBackend(
              me.driverDetails || { driver_id: me.user.id },
              me.user
            );
            if (hydratedDriver) {
              commitCollection(setDrivers, STORAGE_KEYS.drivers, 'DRIVERS', (prev) => {
                const others = prev.filter((d) => d.id !== hydratedDriver.id && d.id !== 'DRV-101');
                return [hydratedDriver, ...others];
              });
            }
          }
          const subPatch = buildSubscriptionPatchFromDb(me);
          if (subPatch) {
            updateParentProfile({
              parentName: me.user.name || undefined,
              parentPhone: me.user.phone || undefined,
              studentName: me.user.studentName || undefined,
              schoolName: me.user.schoolName || undefined,
              schoolDistrict: me.user.schoolDistrict || undefined,
              lunchTime: me.user.lunchTime || undefined,
              distanceKm: me.user.distanceKm || undefined,
              ...subPatch,
            });
          }
        }

        const isDriverRole = sessionRoleLower === 'driver';
        const [
          ordersRes,
          notifRes,
          leavesRes,
          driversRes,
          ticketsRes,
          walletRes,
          routesRes,
          skipRes,
        ] = await Promise.allSettled([
          fetchBackendOrders(),
          fetchBackendNotifications(),
          isDriverRole ? Promise.resolve(null) : fetchBackendLeaves(),
          isDriverRole ? Promise.resolve(null) : fetchBackendDrivers(),
          fetchSupportTickets(),
          isDriverRole ? fetchDriverWalletFromDb() : Promise.resolve(null),
          isDriverRole ? fetchDriverRoutes() : Promise.resolve(null),
          isDriverRole ? fetchTomorrowLeaveSkip() : Promise.resolve(null),
        ]);

        if (ordersRes.status === 'fulfilled' && Array.isArray(ordersRes.value?.orders)) {
          commitCollection(
            setOrders,
            STORAGE_KEYS.orders,
            'ORDERS',
            ordersRes.value.orders.map(normalizeStoredOrder)
          );
        }
        if (notifRes.status === 'fulfilled' && Array.isArray(notifRes.value?.notifications)) {
          commitCollection(
            setNotifications,
            STORAGE_KEYS.notifications,
            'NOTIFICATIONS',
            notifRes.value.notifications
          );
        }
        if (leavesRes.status === 'fulfilled' && Array.isArray(leavesRes.value?.leaves)) {
          commitCollection(
            setHolidayLeaves,
            STORAGE_KEYS.holidayLeaves,
            'HOLIDAY_LEAVES',
            leavesRes.value.leaves
          );
        }
        if (driversRes.status === 'fulfilled' && Array.isArray(driversRes.value?.drivers)) {
          const normalized = driversRes.value.drivers.map((d) => normalizeDriverFromBackend(d)).filter(Boolean);
          if (normalized.length > 0) {
            commitCollection(setDrivers, STORAGE_KEYS.drivers, 'DRIVERS', normalized);
          }
        }
        if (ticketsRes.status === 'fulfilled' && Array.isArray(ticketsRes.value?.tickets)) {
          commitCollection(
            setEscalatedChats,
            STORAGE_KEYS.escalatedChats,
            'ESCALATED_CHATS',
            ticketsRes.value.tickets
          );
        }
        if (walletRes.status === 'fulfilled' && walletRes.value?.success) {
          const bal = Number(walletRes.value.walletBalance) || 0;
          if (me?.user?.id) {
            commitCollection(setDrivers, STORAGE_KEYS.drivers, 'DRIVERS', (prev) =>
              prev.map((d) => (d.id === me.user.id ? { ...d, walletBalance: bal } : d))
            );
          }
          if (Array.isArray(walletRes.value.ledger)) {
            const mappedLedger = walletRes.value.ledger.map((t) => ({
              id: t.transaction_id,
              orderId: t.order_ref || (t.metadata?.withdrawal ? 'UPI WITHDRAWAL' : 'PAYOUT'),
              driverId: t.user_id,
              schoolName: t.upi_vpa ? `UPI: ${t.upi_vpa}` : 'School Drop',
              amount: Number(t.amount) || 0,
              status: t.status,
              settledAt: t.verified_at || t.timestamp,
            }));
            commitCollection(
              setDriverWalletLedger,
              STORAGE_KEYS.driverWalletLedger,
              'DRIVER_LEDGER',
              mappedLedger
            );
          }
        }
        if (routesRes.status === 'fulfilled' && Array.isArray(routesRes.value?.routes)) {
          commitCollection(
            setSubscriptionRouteRequests,
            STORAGE_KEYS.subRouteRequests,
            'SUB_ROUTE_REQUESTS',
            routesRes.value.routes
          );
        }
        if (skipRes.status === 'fulfilled' && Array.isArray(skipRes.value?.skipList)) {
          const tomorrowIso = skipRes.value.date || getTomorrowDateIso();
          const mappedLeaves = skipRes.value.skipList.map((s) => ({
            id: s.id,
            parentPhone: s.parentPhone,
            studentName: s.studentName,
            schoolName: s.schoolName,
            holidayName: s.holidayName,
            startDate: tomorrowIso,
            endDate: tomorrowIso,
            days: s.days || 1,
            status: 'ACTIVE',
          }));
          commitCollection(
            setHolidayLeaves,
            STORAGE_KEYS.holidayLeaves,
            'HOLIDAY_LEAVES',
            mappedLeaves
          );
        }
      } catch (err) {
        if (err?.status === 401 || err?.status === 403) {
          clearStoredAuthSession();
          setAuthToken('');
          setCurrentUser(null);
        }
      } finally {
        setAuthRestoring(false);
      }
    },
    [commitCollection, updateParentProfile]
  );

  useEffect(() => {
    if (authToken) {
      hydrateFromBackend(authToken);
    } else {
      setAuthRestoring(false);
    }
  }, [authToken, hydrateFromBackend]);

  const loginWithSession = useCallback(
    ({ token, user, profile, subscription, targetRole }) => {
      if (token) {
        setStoredAuthToken(token);
        setAuthToken(token);
      }
      if (user) {
        setStoredAuthUser(user);
        setCurrentUser(user);
      }
      const subPatch = subscription ? buildSubscriptionPatchFromDb({ subscription }) : null;
      if (profile || subPatch) {
        updateParentProfile({ ...(profile || {}), ...(subPatch || {}) });
      }
      const nextRole = targetRole || String(user?.role || intendedRole || 'parent').toLowerCase();
      setActiveRole(nextRole);
      if (token) {
        hydrateFromBackend(token);
      }
    },
    [hydrateFromBackend, intendedRole, setActiveRole, updateParentProfile]
  );

  const logout = useCallback(() => {
    signOut(auth).catch(() => {});
    clearStoredAuthSession();
    setAuthToken('');
    setCurrentUser(null);
    setActiveRole('landing');
    showToast('Signed out safely.', 'info');
  }, [setActiveRole, showToast]);

  const acceptTerms = useCallback(
    (scope, accepted = true) => {
      commitCollection(setTermsAccepted, STORAGE_KEYS.termsAccepted, 'TERMS_ACCEPTED', (prev) => {
        if (scope && typeof scope === 'object') return { ...prev, ...scope };
        return { ...prev, [scope]: Boolean(accepted) };
      });
    },
    [commitCollection]
  );

  const activeDriverWalletStats = useMemo(() => {
    const entries = driverWalletLedger.filter(
      (entry) => !activeDriverId || entry.driverId === activeDriverId
    );
    const balance = entries.reduce((sum, entry) => sum + (Number(entry.amount) || 0), 0);
    return { balance, entries };
  }, [driverWalletLedger, activeDriverId]);

  const activeDriverObj = drivers.find((d) => d.id === activeDriverId);
  const driverWalletBalance =
    authToken && activeDriverObj && typeof activeDriverObj.walletBalance === 'number'
      ? activeDriverObj.walletBalance
      : activeDriverWalletStats.balance;

  const tomorrowLeaveStudents = useMemo(
    () => getTomorrowLeaveStudents(holidayLeaves),
    [holidayLeaves]
  );

  const holidayPauseConfig = useMemo(() => {
    const activeLeave = (Array.isArray(holidayLeaves) ? holidayLeaves : []).find(
      (l) => l && l.status !== 'CANCELLED'
    );
    return {
      paused: Boolean(activeLeave),
      activeLeave: activeLeave || null,
      totalLeaveDays: holidayLeaves
        .filter((l) => l && l.status !== 'CANCELLED')
        .reduce((sum, l) => sum + (Number(l.days) || 0), 0),
    };
  }, [holidayLeaves]);

  const dailyAttendancePrompt = useMemo(
    () => buildDailyAttendancePrompt(parentProfile, holidayLeaves, new Date(), attendanceReply),
    [parentProfile, holidayLeaves, attendanceReply]
  );

  const respondDailyAttendance = useCallback(
    (choice) => {
      const targetDate = getTomorrowDateIso();
      const record = {
        targetDate,
        choice: choice === 'leave' ? 'leave' : 'going',
        respondedAt: new Date().toISOString(),
      };
      setAttendanceReply(record);
      writeJsonStorage(STORAGE_KEYS.attendanceReply, record);

      if (getStoredAuthToken()) {
        respondBackendAttendance(choice === 'going').catch(() => {});
      }

      if (choice === 'going') {
        addNotification({
          targetRole: 'driver',
          title: 'Tomorrow Pickup Confirmed',
          message: `${parentProfile.studentName || 'Student'} confirmed for tomorrow's lunchbox pickup.`,
          type: 'success',
        });
        showToast('Confirmed! Your daily rider schedule stays active for tomorrow.', 'success');
      } else {
        showToast('Opening Leave Scheduler — submit before 9:00 PM tonight for wallet credit.', 'info');
      }
      return record;
    },
    [addNotification, parentProfile.studentName, showToast]
  );

  const activateSubscription = useCallback(
    ({ plan, breakdown, txnId, utrNumber, termsAcceptedAt }) => {
      const days = Number(plan?.days) || 20;
      const dailyRate = Number(breakdown?.dailyRate || plan?.dailyRate || 42);
      const planLabel = plan?.name || `${days}-Day LunchMate Pass`;
      const todayIso = new Date().toISOString().slice(0, 10);

      updateParentProfile({
        selectedPlanId: plan?.id || 'monthly',
        subscriptionPlan: planLabel,
        subscriptionStatus: 'ACTIVE',
        isSubscriptionPaid: true,
        passRemainingDays: days,
        dailyRate,
        escrowLockedAmount: Number(breakdown?.total) || days * dailyRate,
        lastPaidTxnId: txnId || null,
        lastUtrNumber: utrNumber || null,
        subscriptionPaidAt: termsAcceptedAt || new Date().toISOString(),
        routeConfirmedByDriver: false,
        assignedDriverId: null,
        assignedDriverName: null,
        assignedDriverPhone: null,
        assignedDriverVehicle: null,
        assignedDriverRating: null,
        isUsingBackupDriver: false,
        trialStartDate: todayIso,
        trialDay: 1,
        trialStatus: 'in_trial',
      });

      const reqEntry = {
        id: `SUBREQ-${Date.now()}`,
        parentPhone: parentProfile.parentPhone || currentUser?.phone || '',
        parentName: parentProfile.parentName || currentUser?.name || 'Parent',
        studentName: parentProfile.studentName || 'Student',
        schoolName: parentProfile.schoolName || 'Registered School',
        schoolMapsLink: parentProfile.schoolMapsLink || '',
        schoolCoordinates: parentProfile.schoolCoordinates || null,
        homeCoordinates: parentProfile.homeCoordinates || null,
        pickupAddress: parentProfile.deliveryAddress || 'Verified Doorstep Pin',
        distanceKm: Number(parentProfile.distanceKm) || 3.0,
        lunchTime: parentProfile.lunchTime || '12:30 PM',
        subscriptionPlan: planLabel,
        dailyRate,
        status: ORDER_STATUSES.WAITING_DRIVER,
        driverId: null,
        driverName: null,
        createdAt: new Date().toISOString(),
      };

      commitCollection(setSubscriptionRouteRequests, STORAGE_KEYS.subRouteRequests, 'SUB_ROUTE_REQUESTS', (prev) => [
        reqEntry,
        ...prev.filter((r) => r.status !== ORDER_STATUSES.WAITING_DRIVER || r.parentPhone !== reqEntry.parentPhone),
      ]);

      addNotification({
        targetRole: 'parent',
        title: 'Subscription Activated (1-Week Trial Ready)',
        message: `${planLabel} is active (${days} days). Waiting for a verified rider to confirm your daily route.`,
        type: 'success',
        actionHref: '#subscription',
      });
      addNotification({
        targetRole: 'driver',
        title: 'New Daily Subscription Route Available',
        message: `${reqEntry.studentName} -> ${reqEntry.schoolName} (${reqEntry.distanceKm} km @ ₹${dailyRate}/day).`,
        type: 'info',
      });
      appendHistoryLog({
        type: 'SUBSCRIPTION_ACTIVATED',
        studentName: reqEntry.studentName,
        schoolName: reqEntry.schoolName,
        plan: planLabel,
        txnId,
      });

      return reqEntry;
    },
    [
      addNotification,
      appendHistoryLog,
      commitCollection,
      currentUser,
      parentProfile,
      updateParentProfile,
    ]
  );

  const confirmSubscriptionDriver = useCallback(
    async (driverId, requestId = null, roleSlot = 'MAIN') => {
      const normalizedSlot = String(roleSlot || 'MAIN').toUpperCase() === 'FLOATER' ? 'FLOATER' : 'MAIN';
      const chosenId = driverId || activeDriverId;
      const driver = drivers.find((d) => d.id === chosenId);
      if (!driver) {
        showToast('Driver profile not found.', 'error');
        return false;
      }
      if (driver.status !== 'Verified') {
        showToast('Only Admin-verified riders can confirm recurring school routes.', 'error');
        return false;
      }

      if (getStoredAuthToken() && requestId && !String(requestId).startsWith('SUBREQ-')) {
        try {
          await acceptDriverRoute(requestId, normalizedSlot);
        } catch (err) {
          showToast(err?.message || 'Failed to accept daily route.', 'error');
          return false;
        }
      }

      commitCollection(setSubscriptionRouteRequests, STORAGE_KEYS.subRouteRequests, 'SUB_ROUTE_REQUESTS', (prev) =>
        prev.map((req, idx) => {
          const matches = requestId ? req.id === requestId : idx === 0 || req.status === ORDER_STATUSES.WAITING_DRIVER;
          if (!matches) return req;
          if (normalizedSlot === 'FLOATER') {
            return {
              ...req,
              needsFloater: false,
              backupDriverId: driver.id,
              floaterDriver: {
                id: driver.id,
                name: driver.name,
                phone: driver.phone,
                vehicleModel: driver.vehicle,
                rating: driver.rating,
              },
            };
          }
          return {
            ...req,
            needsMain: false,
            status: ORDER_STATUSES.ASSIGNED,
            driverId: driver.id,
            driverName: driver.name,
            mainDriver: {
              id: driver.id,
              name: driver.name,
              phone: driver.phone,
              vehicleModel: driver.vehicle,
              rating: driver.rating,
            },
          };
        })
      );

      if (normalizedSlot === 'FLOATER') {
        updateParentProfile({
          backupDriverId: driver.id,
          floaterDriver: {
            id: driver.id,
            name: driver.name,
            phone: driver.phone,
            vehicleModel: driver.vehicle,
            rating: driver.rating,
          },
          backupDriver: {
            id: driver.id,
            name: driver.name,
            phone: driver.phone,
            vehicle: driver.vehicle,
            rating: driver.rating,
          },
        });

        addNotification({
          targetRole: 'parent',
          title: 'Backup Floater Driver Confirmed!',
          message: `${driver.name} (${driver.vehicle}) is confirmed as your Backup Floater — steps in automatically if your Main Driver is unavailable.`,
          type: 'success',
          actionHref: '#subscription',
        });
        showToast(`Confirmed as Backup Floater!`, 'success');
        return true;
      }

      const standbyDriver =
        drivers.find((d) => d.id !== driver.id && d.status === 'Verified' && d.isOnline) ||
        drivers.find((d) => d.id !== driver.id && d.status === 'Verified') ||
        null;

      updateParentProfile({
        routeConfirmedByDriver: true,
        assignedDriverId: driver.id,
        assignedDriverName: driver.name,
        assignedDriverPhone: driver.phone,
        assignedDriverVehicle: driver.vehicle,
        assignedDriverRating: driver.rating,
        mainDriver: {
          id: driver.id,
          name: driver.name,
          phone: driver.phone,
          vehicleModel: driver.vehicle,
          rating: driver.rating,
        },
        backupDriver: parentProfile.backupDriver || (standbyDriver
          ? {
              id: standbyDriver.id,
              name: standbyDriver.name,
              phone: standbyDriver.phone,
              vehicle: standbyDriver.vehicle,
              rating: standbyDriver.rating,
            }
          : null),
        isUsingBackupDriver: false,
        driverUnavailableReason: '',
        trialStatus: parentProfile.trialStatus === 'none' ? 'in_trial' : parentProfile.trialStatus,
        trialDay: parentProfile.trialDay || 1,
      });

      addNotification({
        targetRole: 'parent',
        title: 'Daily Driver Confirmed!',
        message: `${driver.name} (${driver.vehicle}) locked for daily doorstep-to-school tiffin runs. Your 1-week trial has started.`,
        type: 'success',
        actionHref: '#subscription',
      });
      appendHistoryLog({
        type: 'DRIVER_ROUTE_CONFIRMED',
        driverId: driver.id,
        driverName: driver.name,
        studentName: parentProfile.studentName || 'Student',
      });
      showToast(`Confirmed daily route with ${driver.name}. Parent notified!`, 'success');
      return true;
    },
    [
      activeDriverId,
      addNotification,
      appendHistoryLog,
      commitCollection,
      drivers,
      parentProfile.studentName,
      parentProfile.trialDay,
      parentProfile.trialStatus,
      showToast,
      updateParentProfile,
    ]
  );

  const toggleBackupDriverFallback = useCallback(
    (isUnavailable, reason = 'Primary rider reported unavailability for today') => {
      const enableBackup = Boolean(isUnavailable);
      const fallbackRider =
        parentProfile.backupDriver ||
        drivers.find((d) => d.id !== parentProfile.assignedDriverId && d.status === 'Verified') ||
        null;

      if (enableBackup && !fallbackRider) {
        showToast('No verified standby backup rider is available right now.', 'error');
        return false;
      }

      updateParentProfile({
        isUsingBackupDriver: enableBackup,
        driverUnavailableReason: enableBackup ? reason : '',
      });

      const activeRider = enableBackup
        ? fallbackRider
        : drivers.find((d) => d.id === parentProfile.assignedDriverId) || {
            id: parentProfile.assignedDriverId,
            name: parentProfile.assignedDriverName,
            phone: parentProfile.assignedDriverPhone,
            vehicle: parentProfile.assignedDriverVehicle,
          };

      if (activeRider?.id) {
        commitCollection(setOrders, STORAGE_KEYS.orders, 'ORDERS', (prev) =>
          prev.map((o) => {
            if (o.status === ORDER_STATUSES.DELIVERED) return o;
            return {
              ...o,
              driverId: activeRider.id,
              driverName: activeRider.name,
              driverPhone: activeRider.phone,
              driverVehicle: activeRider.vehicle,
              isBackupDriver: enableBackup,
            };
          })
        );
      }

      addNotification({
        targetRole: 'parent',
        title: enableBackup ? 'Standby Backup Driver Activated' : 'Primary Rider Restored',
        message: enableBackup
          ? `${parentProfile.assignedDriverName || 'Primary rider'} is unavailable (${reason}). Verified backup rider ${fallbackRider.name} is assigned seamlessly.`
          : `Primary rider ${parentProfile.assignedDriverName || 'your rider'} is back on your daily lunchbox route.`,
        type: enableBackup ? 'warning' : 'success',
      });

      appendHistoryLog({
        type: enableBackup ? 'BACKUP_DRIVER_ACTIVATED' : 'PRIMARY_DRIVER_RESTORED',
        driverName: activeRider?.name || '',
        reason,
      });
      return true;
    },
    [
      addNotification,
      appendHistoryLog,
      commitCollection,
      drivers,
      parentProfile,
      showToast,
      updateParentProfile,
    ]
  );

  const submitDailyDriverRating = useCallback(
    ({ orderId, driverId, rating, feedback = '', postTrialDecision }) => {
      const stars = Math.max(1, Math.min(5, Math.round(Number(rating) || 5)));
      const targetDriverId = driverId || parentProfile.assignedDriverId;
      const entry = {
        id: `RAT-${Date.now()}`,
        orderId: orderId || null,
        driverId: targetDriverId,
        rating: stars,
        feedback: String(feedback || '').trim(),
        postTrialDecision: postTrialDecision || null,
        trialDay: parentProfile.trialDay || 1,
        createdAt: new Date().toISOString(),
      };

      const nextRatings = [entry, ...(parentProfile.dailyRatings || [])].slice(0, 30);
      const profilePatch = {
        dailyRatings: nextRatings,
        pendingRatingOrderId:
          parentProfile.pendingRatingOrderId === orderId ? null : parentProfile.pendingRatingOrderId,
      };

      if (postTrialDecision === 'continue') {
        profilePatch.trialStatus = 'completed_continue';
      } else if (postTrialDecision === 'switch') {
        profilePatch.trialStatus = 'switch_requested';
        profilePatch.routeConfirmedByDriver = false;
        profilePatch.assignedDriverId = null;
        profilePatch.assignedDriverName = null;
        profilePatch.assignedDriverPhone = null;
        profilePatch.assignedDriverVehicle = null;
      }

      updateParentProfile(profilePatch);

      if (orderId) {
        commitCollection(setOrders, STORAGE_KEYS.orders, 'ORDERS', (prev) =>
          prev.map((o) =>
            o.id === orderId
              ? { ...o, parentRated: true, parentRating: stars, ratedAt: entry.createdAt }
              : o
          )
        );
      }

      if (targetDriverId) {
        commitCollection(setDrivers, STORAGE_KEYS.drivers, 'DRIVERS', (prev) =>
          prev.map((d) => {
            if (d.id !== targetDriverId) return d;
            const currentRating = Number(d.rating) || 4.8;
            const blended = Number((currentRating * 0.8 + stars * 0.2).toFixed(1));
            return { ...d, rating: blended };
          })
        );
      }

      if (orderId && getStoredAuthToken()) {
        rateBackendOrder(orderId, { stars, feedback, trialDecision: postTrialDecision }).catch(() => {});
      }

      appendHistoryLog({
        type: 'DRIVER_RATED',
        orderId,
        driverId: targetDriverId,
        stars,
        postTrialDecision,
      });

      showToast(
        postTrialDecision === 'switch'
          ? 'Driver switch requested — another verified rider can now claim your daily route.'
          : `Rated ${stars}★ — thank you for helping keep LunchMate safe!`,
        'success'
      );
      return entry;
    },
    [appendHistoryLog, commitCollection, parentProfile, showToast, updateParentProfile]
  );

  // Core order dispatch & real distance (no 3.5 km clamping)
  const createOrder = useCallback(
    (orderData = {}) => {
      if (orderData.termsAccepted === false) {
        showToast('Please accept the LunchMate Terms & Conditions before requesting dispatch.', 'error');
        return null;
      }

      const rawDist = Number(orderData.distanceKm ?? parentProfile.distanceKm) || 3.0;
      const finalDist = Math.max(0.5, Number(rawDist.toFixed(1)));
      const paymentMode = orderData.paymentMode || 'subscription';
      const isEmergency = paymentMode === 'emergency' || String(paymentMode).toLowerCase().includes('one-time');

      const useLockedSubDriver =
        !isEmergency && Boolean(parentProfile.routeConfirmedByDriver && parentProfile.assignedDriverId);
      const backupRider = parentProfile.isUsingBackupDriver ? parentProfile.backupDriver : null;
      const assignedRider = useLockedSubDriver
        ? backupRider || {
            id: parentProfile.assignedDriverId,
            name: parentProfile.assignedDriverName,
            phone: parentProfile.assignedDriverPhone,
            vehicle: parentProfile.assignedDriverVehicle,
          }
        : null;

      const pickupOtp = generateFourDigitOtp();
      const gateOtp = generateFourDigitOtp();
      const initialStatus = orderData.foodReady
        ? ORDER_STATUSES.FOOD_READY
        : assignedRider
          ? ORDER_STATUSES.ASSIGNED
          : ORDER_STATUSES.WAITING_DRIVER;

      const districtHub = getDistrictResidentialHub(parentProfile.schoolDistrict);
      const schoolCoords =
        orderData.schoolCoordinates || parentProfile.schoolCoordinates || null;
      const homeCoords =
        orderData.homeCoordinates ||
        parentProfile.homeCoordinates ||
        districtHub;

      const newOrder = {
        id: `LUNCH-${Math.floor(1000 + Math.random() * 9000)}`,
        parentId: currentUser?.id || parentProfile.parentPhone || 'parent-local',
        parentName: orderData.parentName || parentProfile.parentName || 'Parent',
        parentPhone: orderData.parentPhone || parentProfile.parentPhone || '',
        studentName: orderData.studentName || parentProfile.studentName || 'Student',
        schoolName: orderData.schoolName || parentProfile.schoolName || 'School',
        schoolMapsLink:
          orderData.schoolMapsLink ||
          parentProfile.schoolMapsLink ||
          buildGoogleMapsPlaceUrl(schoolCoords, orderData.schoolName || parentProfile.schoolName),
        schoolCoordinates: schoolCoords,
        homeCoordinates: homeCoords,
        classDept: orderData.classDept || parentProfile.studentClass || '',
        lunchTime: orderData.lunchTime || parentProfile.lunchTime || '12:30 PM',
        pickupAddress: orderData.pickupAddress || parentProfile.deliveryAddress || 'Verified Doorstep',
        deliveryAddress:
          orderData.deliveryAddress || orderData.schoolName || parentProfile.schoolName || 'School Gate',
        distanceKm: finalDist,
        price: Number(orderData.price) || Number(parentProfile.dailyRate) || 45,
        paymentMode: isEmergency ? 'emergency' : 'subscription',
        status: normalizeOrderStatus(initialStatus),
        driverId: assignedRider?.id || null,
        driverName: assignedRider?.name || null,
        driverPhone: assignedRider?.phone || null,
        driverVehicle: assignedRider?.vehicle || null,
        isBackupDriver: Boolean(parentProfile.isUsingBackupDriver && assignedRider),
        pickupOtp,
        gateOtp,
        deliveryOtp: gateOtp,
        pickupOtpVerified: false,
        gateOtpVerified: false,
        driverCoords: null,
        offRouteAlert: null,
        createdAt: new Date().toISOString(),
        foodReadyAt: orderData.foodReady ? new Date().toISOString() : null,
        pickedUpAt: null,
        arrivedAtGateAt: null,
        deliveredAt: null,
      };

      commitCollection(setOrders, STORAGE_KEYS.orders, 'ORDERS', (prev) => [newOrder, ...prev]);
      appendHistoryLog({
        type: 'ORDER_CREATED',
        orderId: newOrder.id,
        studentName: newOrder.studentName,
        schoolName: newOrder.schoolName,
        distanceKm: finalDist,
        paymentMode: newOrder.paymentMode,
      });

      addNotification({
        targetRole: assignedRider ? 'driver' : 'all',
        title: isEmergency ? 'Emergency Tiffin Request' : 'Tiffin Dispatch Created',
        message: `${newOrder.studentName} -> ${newOrder.schoolName} (${finalDist} km).`,
        type: 'info',
        actionHref: '#orders',
      });

      if (getStoredAuthToken()) {
        createBackendOrder({
          studentName: newOrder.studentName,
          schoolName: newOrder.schoolName,
          pickupAddress: newOrder.pickupAddress,
          deliveryAddress: newOrder.deliveryAddress,
          distanceKm: newOrder.distanceKm,
          lunchTime: newOrder.lunchTime,
          paymentMode: newOrder.paymentMode,
          termsAccepted: true,
        })
          .then((res) => {
            if (res?.order?.id) {
              const serverOrder = normalizeStoredOrder(res.order);
              commitCollection(setOrders, STORAGE_KEYS.orders, 'ORDERS', (prev) =>
                prev.map((o) => (o.id === newOrder.id ? { ...o, ...serverOrder } : o))
              );
            }
          })
          .catch(() => {});
      }

      showToast(
        isEmergency
          ? `Emergency dispatch ${newOrder.id} created! Broadcasting to nearest verified rider.`
          : `Tiffin order ${newOrder.id} ready — Pickup OTP ${pickupOtp}.`,
        'success'
      );
      return newOrder;
    },
    [
      addNotification,
      appendHistoryLog,
      commitCollection,
      currentUser?.id,
      parentProfile,
      showToast,
    ]
  );

  const markFoodReady = useCallback(
    (orderDataOrId) => {
      const targetId = typeof orderDataOrId === 'string' ? orderDataOrId : orderDataOrId?.id;
      const existing = targetId
        ? orders.find((o) => o.id === targetId)
        : orders.find((o) => o.status !== ORDER_STATUSES.DELIVERED);

      const lunchTime = existing?.lunchTime || orderDataOrId?.lunchTime || parentProfile.lunchTime;
      const sla = isFoodReadyWithinCutoff(lunchTime);

      if (!existing) {
        const created = createOrder({
          ...(typeof orderDataOrId === 'object' ? orderDataOrId : {}),
          foodReady: true,
        });
        if (created && sla.warning) showToast(sla.warning, 'warning');
        return created;
      }

      const freshPickupOtp = existing.pickupOtp || generateFourDigitOtp();
      const freshGateOtp = existing.gateOtp || generateFourDigitOtp();
      const readyOrder = {
        ...existing,
        status:
          existing.driverId && existing.status !== ORDER_STATUSES.WAITING_DRIVER
            ? ORDER_STATUSES.FOOD_READY
            : ORDER_STATUSES.FOOD_READY,
        pickupOtp: freshPickupOtp,
        gateOtp: freshGateOtp,
        deliveryOtp: freshGateOtp,
        foodReadyAt: existing.foodReadyAt || new Date().toISOString(),
      };

      commitCollection(setOrders, STORAGE_KEYS.orders, 'ORDERS', (prev) =>
        prev.map((o) => (o.id === existing.id ? readyOrder : o))
      );

      addNotification({
        targetRole: 'driver',
        title: 'Hot Tiffin Packed & Ready!',
        message: `${readyOrder.studentName} (${readyOrder.pickupAddress}) is packed and ready for pickup.`,
        type: 'success',
      });

      if (getStoredAuthToken()) {
        markBackendFoodReady(existing.id).catch(() => {});
      }

      showToast(
        sla.warning || `Food marked ready! Pickup OTP: ${freshPickupOtp} • School Gate OTP: ${freshGateOtp}`,
        sla.warning ? 'warning' : 'success'
      );
      return readyOrder;
    },
    [addNotification, commitCollection, createOrder, orders, parentProfile.lunchTime, showToast]
  );

  const updateOrderStatus = useCallback(
    (orderId, newStatus) => {
      const canonical = normalizeOrderStatus(newStatus);
      const target = orders.find((o) => o.id === orderId);
      if (!target) return false;

      // Enforce strict School Gate OTP settlement before marking DELIVERED
      if (canonical === ORDER_STATUSES.DELIVERED && !target.gateOtpVerified) {
        showToast('Enter and verify the 4-digit School Gate OTP to complete delivery.', 'error');
        return false;
      }

      const nowIso = new Date().toISOString();
      commitCollection(setOrders, STORAGE_KEYS.orders, 'ORDERS', (prev) =>
        prev.map((o) => {
          if (o.id !== orderId) return o;
          return {
            ...o,
            status: canonical,
            ...(canonical === ORDER_STATUSES.FOOD_READY ? { foodReadyAt: o.foodReadyAt || nowIso } : {}),
            ...(canonical === ORDER_STATUSES.PICKED_UP ? { pickedUpAt: o.pickedUpAt || nowIso } : {}),
            ...(canonical === ORDER_STATUSES.AT_SCHOOL_GATE
              ? { arrivedAtGateAt: o.arrivedAtGateAt || nowIso }
              : {}),
            ...(canonical === ORDER_STATUSES.DELIVERED ? { deliveredAt: o.deliveredAt || nowIso } : {}),
          };
        })
      );

      if (
        canonical === ORDER_STATUSES.DRIVER_EN_ROUTE_HOME ||
        canonical === ORDER_STATUSES.AT_DOORSTEP ||
        canonical === ORDER_STATUSES.AT_SCHOOL_GATE
      ) {
        if (getStoredAuthToken()) {
          updateBackendOrderStatus(orderId, canonical).catch(() => {});
        }
        addNotification({
          targetRole: 'parent',
          title: getOrderStatusLabel(canonical),
          message: `Order ${orderId} for ${target.studentName}: ${getOrderStatusLabel(canonical)}.`,
          type: 'info',
          actionHref: '#orders',
        });
      }

      return true;
    },
    [addNotification, commitCollection, orders, showToast]
  );

  const updatePaymentStatus = useCallback(
    (orderId, newPaymentStatus) => {
      commitCollection(setOrders, STORAGE_KEYS.orders, 'ORDERS', (prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, paymentStatus: newPaymentStatus } : o))
      );
      showToast(`Payment status updated to ${newPaymentStatus}`, 'success');
    },
    [commitCollection, showToast]
  );

  const acceptOrder = useCallback(
    (orderId, driverId = activeDriverId) => {
      const chosenDriverId = driverId || activeDriverId;
      const driver = drivers.find((d) => d.id === chosenDriverId);
      if (!driver) {
        showToast('Rider profile not found.', 'error');
        return false;
      }
      if (driver.status !== 'Verified') {
        showToast('Only Verified riders can accept school tiffin dispatches.', 'error');
        return false;
      }

      const target = orders.find((o) => o.id === orderId);
      if (!target) return false;

      const standbyDriver =
        drivers.find((d) => d.id !== driver.id && d.status === 'Verified') || null;

      commitCollection(setOrders, STORAGE_KEYS.orders, 'ORDERS', (prev) =>
        prev.map((o) => {
          if (o.id !== orderId) return o;
          const nextStatus =
            o.foodReadyAt && o.status === ORDER_STATUSES.WAITING_DRIVER
              ? ORDER_STATUSES.FOOD_READY
              : ORDER_STATUSES.ASSIGNED;
          return {
            ...o,
            driverId: driver.id,
            driverName: driver.name,
            driverPhone: driver.phone,
            driverVehicle: driver.vehicle,
            status: nextStatus,
          };
        })
      );

      if (target.paymentMode !== 'emergency' && !parentProfile.routeConfirmedByDriver) {
        updateParentProfile({
          routeConfirmedByDriver: true,
          assignedDriverId: driver.id,
          assignedDriverName: driver.name,
          assignedDriverPhone: driver.phone,
          assignedDriverVehicle: driver.vehicle,
          assignedDriverRating: driver.rating,
          backupDriver: standbyDriver
            ? {
                id: standbyDriver.id,
                name: standbyDriver.name,
                phone: standbyDriver.phone,
                vehicle: standbyDriver.vehicle,
                rating: standbyDriver.rating,
              }
            : null,
          trialStatus: parentProfile.trialStatus === 'none' ? 'in_trial' : parentProfile.trialStatus,
          trialDay: parentProfile.trialDay || 1,
        });
      }

      addNotification({
        targetRole: 'parent',
        title: 'Rider Accepted Dispatch',
        message: `${driver.name} accepted ${orderId} (${target.studentName}).`,
        type: 'success',
        actionHref: '#orders',
      });

      if (getStoredAuthToken()) {
        acceptBackendOrder(orderId).catch(() => {});
      }

      showToast(`Accepted ${orderId}. Ready for Pickup OTP at ${target.pickupAddress}!`, 'success');
      return true;
    },
    [
      activeDriverId,
      addNotification,
      commitCollection,
      drivers,
      orders,
      parentProfile.routeConfirmedByDriver,
      parentProfile.trialDay,
      parentProfile.trialStatus,
      showToast,
      updateParentProfile,
    ]
  );

  const updateDriverLocation = useCallback(
    (orderId, { lat, lng, bearing = 0, speedKmh = 24, arrivalStage } = {}) => {
      if (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) return null;
      const target = orders.find((o) => o.id === orderId);
      if (!target) return null;

      const corridor = [target.homeCoordinates, target.schoolCoordinates].filter(Boolean);
      const deviation =
        corridor.length >= 2
          ? isOffRouteCorridor({ lat, lng }, corridor, OFF_ROUTE_THRESHOLD_METERS)
          : { isOffRoute: false, deviationMeters: 0, thresholdMeters: OFF_ROUTE_THRESHOLD_METERS };

      const offRouteAlert = deviation.isOffRoute
        ? {
            isOffRoute: true,
            deviationMeters: deviation.deviationMeters,
            message: `Safety Alert: Rider is ${deviation.deviationMeters}m off the Home-to-School corridor.`,
          }
        : { isOffRoute: false, deviationMeters: deviation.deviationMeters, message: null };

      const wasOffRoute = Boolean(target.offRouteAlert?.isOffRoute);
      const driverCoords = {
        lat: Number(lat),
        lng: Number(lng),
        bearing: Number(bearing) || 0,
        speedKmh: Number(speedKmh) || 0,
        updatedAt: new Date().toISOString(),
      };

      const nextStageStatus = arrivalStage ? normalizeOrderStatus(arrivalStage) : null;

      commitCollection(setOrders, STORAGE_KEYS.orders, 'ORDERS', (prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                driverCoords,
                offRouteAlert,
                ...(nextStageStatus && nextStageStatus !== ORDER_STATUSES.DELIVERED
                  ? { status: nextStageStatus }
                  : {}),
              }
            : o
        )
      );

      if (!wasOffRoute && offRouteAlert.isOffRoute) {
        addNotification({
          targetRole: 'parent',
          title: 'Off-Route Safety Alert',
          message: offRouteAlert.message,
          type: 'urgent',
          actionHref: '#orders',
        });
        addNotification({
          targetRole: 'admin',
          title: `Off-Route Alert (${orderId})`,
          message: `${target.driverName || 'Rider'} deviated ${deviation.deviationMeters}m from route.`,
          type: 'urgent',
        });
      }

      if (getStoredAuthToken()) {
        postBackendOrderLocation(orderId, {
          lat: driverCoords.lat,
          lng: driverCoords.lng,
          offRoute: offRouteAlert.isOffRoute,
          offRouteMeters: deviation.deviationMeters,
          ...(arrivalStage ? { arrivalStage } : {}),
        }).catch(() => {});
      }

      return { driverCoords, offRouteAlert };
    },
    [addNotification, commitCollection, orders]
  );

  const verifyPickupOtp = useCallback(
    (orderId, otp) => {
      const order = orders.find((o) => o.id === orderId);
      if (!order) return false;
      if (String(otp || '').trim() !== String(order.pickupOtp)) {
        showToast('Invalid Doorstep Pickup OTP. Please check the Parent dashboard OTP.', 'error');
        return false;
      }

      const nowIso = new Date().toISOString();
      commitCollection(setOrders, STORAGE_KEYS.orders, 'ORDERS', (prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                pickupOtpVerified: true,
                status: ORDER_STATUSES.PICKED_UP,
                pickedUpAt: o.pickedUpAt || nowIso,
              }
            : o
        )
      );

      addNotification({
        targetRole: 'parent',
        title: 'Tiffin Picked Up!',
        message: `${order.driverName || 'Rider'} verified Pickup OTP for ${order.studentName} and is heading to school.`,
        type: 'info',
        actionHref: '#orders',
      });

      if (getStoredAuthToken()) {
        verifyBackendPickupOtp(orderId, String(otp).trim()).catch(() => {});
      }

      showToast(`Pickup OTP verified! Live GPS route active to ${order.schoolName}.`, 'success');
      return true;
    },
    [addNotification, commitCollection, orders, showToast]
  );

  const verifyGateOtp = useCallback(
    (orderId, otp) => {
      const order = orders.find((o) => o.id === orderId);
      if (!order) return false;

      const expectedOtp = String(order.gateOtp || order.deliveryOtp);
      if (String(otp || '').trim() !== expectedOtp) {
        showToast('Invalid School Gate OTP. Confirm with school gate security / parent.', 'error');
        return false;
      }

      // Idempotent guard: never double-deduct pass days or double-credit rider wallet
      if (order.gateOtpVerified && order.status === ORDER_STATUSES.DELIVERED) {
        return true;
      }

      const nowIso = new Date().toISOString();
      const targetDriverId = order.driverId || activeDriverId;
      const fare = Number(order.price) || Number(parentProfile.dailyRate) || 45;
      const riderShare = Math.round(fare * RIDER_SHARE_RATIO);

      commitCollection(setOrders, STORAGE_KEYS.orders, 'ORDERS', (prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                gateOtpVerified: true,
                status: ORDER_STATUSES.DELIVERED,
                deliveredAt: o.deliveredAt || nowIso,
              }
            : o
        )
      );

      // Only deduct passRemainingDays AFTER verified Gate OTP handover
      if (order.paymentMode === 'subscription') {
        const currentRemaining = Math.max(0, Number(parentProfile.passRemainingDays) || 0);
        const nextRemaining = Math.max(0, currentRemaining - 1);
        const nextTrialDay =
          parentProfile.trialStatus === 'in_trial'
            ? Math.min(7, (Number(parentProfile.trialDay) || 1) + 1)
            : parentProfile.trialDay;

        updateParentProfile({
          passRemainingDays: nextRemaining,
          trialDay: nextTrialDay,
          pendingRatingOrderId: orderId,
          ...(nextRemaining === 0 ? { isSubscriptionPaid: false, subscriptionStatus: 'EXPIRED' } : {}),
        });
      } else {
        updateParentProfile({ pendingRatingOrderId: orderId });
      }

      // Credit 85% rider payout idempotently into real driver wallet ledger
      const alreadyCredited = driverWalletLedger.some((entry) => entry.orderId === orderId);
      if (!alreadyCredited) {
        const ledgerEntry = {
          id: `PAY-${Date.now()}`,
          orderId,
          driverId: targetDriverId,
          studentName: order.studentName,
          schoolName: order.schoolName,
          grossFare: fare,
          amount: riderShare,
          status: 'SETTLED',
          settledAt: nowIso,
        };
        commitCollection(
          setDriverWalletLedger,
          STORAGE_KEYS.driverWalletLedger,
          'DRIVER_LEDGER',
          (prev) => [ledgerEntry, ...prev]
        );

        commitCollection(setDrivers, STORAGE_KEYS.drivers, 'DRIVERS', (prev) =>
          prev.map((d) =>
            d.id === targetDriverId
              ? {
                  ...d,
                  tripsToday: (Number(d.tripsToday) || 0) + 1,
                  earningsToday: (Number(d.earningsToday) || 0) + riderShare,
                  walletBalance: (Number(d.walletBalance) || 0) + riderShare,
                }
              : d
          )
        );
      }

      appendHistoryLog({
        type: 'DELIVERY_SETTLED',
        orderId,
        studentName: order.studentName,
        schoolName: order.schoolName,
        driverId: targetDriverId,
        driverName: order.driverName || 'Verified Rider',
        riderShare,
      });

      addNotification({
        targetRole: 'parent',
        title: 'Tiffin Delivered Safely!',
        message: `${order.studentName}'s lunchbox reached ${order.schoolName} gate. Tap to rate your rider today!`,
        type: 'success',
        actionHref: '#orders',
      });

      if (getStoredAuthToken()) {
        verifyBackendGateOtp(orderId, String(otp).trim()).catch(() => {});
      }

      showToast(
        `Gate OTP verified! ₹${riderShare} credited to rider wallet & delivery settled.`,
        'success'
      );
      return true;
    },
    [
      activeDriverId,
      addNotification,
      appendHistoryLog,
      commitCollection,
      driverWalletLedger,
      orders,
      parentProfile.dailyRate,
      parentProfile.passRemainingDays,
      parentProfile.trialDay,
      parentProfile.trialStatus,
      showToast,
      updateParentProfile,
    ]
  );

  // Backwards-compatible alias
  const verifyDeliveryOtp = verifyGateOtp;

  const verifyDriverStatus = useCallback(
    (driverId, status = 'Verified') => {
      const normalized = normalizeDriverStatus(status);
      commitCollection(setDrivers, STORAGE_KEYS.drivers, 'DRIVERS', (prev) =>
        prev.map((d) =>
          d.id === driverId
            ? {
                ...d,
                status: normalized,
                ...(normalized === 'Rejected' ? { isOnline: false } : {}),
              }
            : d
        )
      );

      if (getStoredAuthToken()) {
        verifyBackendDriver(driverId, normalized === 'Rejected' ? 'REJECTED' : 'VERIFIED').catch(
          () => {}
        );
      }

      appendHistoryLog({
        type: 'DRIVER_VERIFICATION',
        driverId,
        status: normalized,
      });
      showToast(
        normalized === 'Rejected'
          ? `Driver ${driverId} onboarding rejected.`
          : `Driver ${driverId} verified and unlocked for live school routes.`,
        normalized === 'Rejected' ? 'warning' : 'success'
      );
    },
    [appendHistoryLog, commitCollection, showToast]
  );

  const toggleDriverOnline = useCallback(
    async (driverId = activeDriverId) => {
      const target = drivers.find((d) => d.id === driverId);
      if (!target) return;
      const nextOnline = !target.isOnline;
      if (target.status !== 'Verified' && nextOnline) {
        showToast('Only Admin-verified riders can go online for school runs.', 'error');
        return;
      }
      commitCollection(setDrivers, STORAGE_KEYS.drivers, 'DRIVERS', (prev) =>
        prev.map((d) => (d.id === driverId ? { ...d, isOnline: nextOnline } : d))
      );
      if (getStoredAuthToken()) {
        try {
          const res = await updateDriverOnlineStatus(nextOnline);
          if (res?.driver) {
            const norm = normalizeDriverFromBackend(res.driver);
            commitCollection(setDrivers, STORAGE_KEYS.drivers, 'DRIVERS', (prev) =>
              prev.map((d) => (d.id === driverId ? { ...d, ...norm } : d))
            );
          }
          showToast(
            nextOnline ? 'Driver status: Online & receiving nearby requests!' : 'Driver status: Offline',
            nextOnline ? 'success' : 'info'
          );
        } catch (err) {
          commitCollection(setDrivers, STORAGE_KEYS.drivers, 'DRIVERS', (prev) =>
            prev.map((d) => (d.id === driverId ? { ...d, isOnline: !nextOnline } : d))
          );
          showToast(err?.message || 'Unable to update online status.', 'error');
        }
      }
    },
    [activeDriverId, commitCollection, drivers, showToast]
  );

  const submitDriverKycDocs = useCallback(
    async (formData) => {
      const res = await submitDriverKyc(formData);
      if (res?.driver) {
        const norm = normalizeDriverFromBackend(res.driver, currentUser);
        if (norm) {
          commitCollection(setDrivers, STORAGE_KEYS.drivers, 'DRIVERS', (prev) => {
            const exists = prev.some((d) => d.id === norm.id);
            return exists ? prev.map((d) => (d.id === norm.id ? { ...d, ...norm } : d)) : [norm, ...prev];
          });
        }
      }
      showToast(res?.message || 'KYC documents submitted for Admin review.', 'success');
      return res?.driver;
    },
    [commitCollection, currentUser, showToast]
  );

  const requestDriverWithdrawal = useCallback(
    async ({ amount, upiId }) => {
      const res = await withdrawDriverWallet({ amount, upiId });
      const newBal = Number(res?.walletBalance ?? 0);
      const targetId = currentUser?.id || activeDriverId;
      commitCollection(setDrivers, STORAGE_KEYS.drivers, 'DRIVERS', (prev) =>
        prev.map((d) => (d.id === targetId ? { ...d, walletBalance: newBal } : d))
      );
      if (res?.payout) {
        const p = res.payout;
        const entry = {
          id: p.transaction_id,
          orderId: 'UPI WITHDRAWAL',
          driverId: targetId,
          schoolName: `UPI: ${p.upi_vpa || upiId}`,
          amount: Number(p.amount) || -Math.abs(Number(amount)),
          status: p.status || 'PROCESSED',
          settledAt: p.verified_at || p.timestamp || new Date().toISOString(),
        };
        commitCollection(setDriverWalletLedger, STORAGE_KEYS.driverWalletLedger, 'DRIVER_LEDGER', (prev) => [
          entry,
          ...prev,
        ]);
      }
      showToast(res?.message || `Withdrawal of ₹${amount} initiated to ${upiId}.`, 'success');
      return res;
    },
    [activeDriverId, commitCollection, currentUser?.id, showToast]
  );

  // Holiday Leave with strict 9:00 PM previous-day cutoff
  const applyHolidayLeave = useCallback(
    (leavePayload = {}) => {
      if (leavePayload.termsAccepted === false) {
        showToast('Please accept Holiday Leave & Cutoff Terms before submitting.', 'error');
        return { success: false, reason: 'Terms not accepted' };
      }

      const startDate = leavePayload.startDate || getTomorrowDateIso();
      const check = isPreviousDayLeaveAllowed(startDate);
      if (!check.allowed) {
        showToast(check.reason, 'error');
        return { success: false, reason: check.reason };
      }

      const days = Math.max(1, Number(leavePayload.days) || 1);
      const dailyRate = Number(parentProfile.dailyRate) || 42;
      const creditAmount = days * dailyRate;

      const leaveRecord = {
        id: `LVE-${Date.now()}`,
        parentPhone: parentProfile.parentPhone || currentUser?.phone || '',
        parentName: parentProfile.parentName || currentUser?.name || 'Parent',
        studentName: parentProfile.studentName || 'Subscribed Student',
        schoolName: parentProfile.schoolName || 'Registered School',
        lunchTime: parentProfile.lunchTime || '12:30 PM',
        presetId: leavePayload.presetId || 'custom',
        holidayName: leavePayload.holidayName || 'Planned Holiday Leave',
        startDate,
        endDate: leavePayload.endDate || startDate,
        days,
        dailyRate,
        creditedAmount: creditAmount,
        status: 'ACTIVE',
        createdAt: new Date().toISOString(),
      };

      commitCollection(setHolidayLeaves, STORAGE_KEYS.holidayLeaves, 'HOLIDAY_LEAVES', (prev) => [
        leaveRecord,
        ...prev,
      ]);

      updateParentProfile({
        walletBalance: (Number(parentProfile.walletBalance) || 0) + creditAmount,
      });

      addNotification({
        targetRole: 'driver',
        title: 'Skip List Updated (Leave Logged)',
        message: `Skip pickup for ${leaveRecord.studentName} (${leaveRecord.schoolName}) on ${startDate}${days > 1 ? ` for ${days} days` : ''}.`,
        type: 'info',
      });

      appendHistoryLog({
        type: 'HOLIDAY_LEAVE_APPLIED',
        studentName: leaveRecord.studentName,
        startDate,
        days,
        creditedAmount: creditAmount,
      });

      if (getStoredAuthToken()) {
        createBackendLeave({
          presetId: leaveRecord.presetId,
          holidayName: leaveRecord.holidayName,
          startDate: leaveRecord.startDate,
          endDate: leaveRecord.endDate,
          days: leaveRecord.days,
          termsAccepted: true,
        }).catch(() => {});
      }

      showToast(
        `Leave scheduled for ${startDate}. ₹${creditAmount} credited to your LunchMate wallet!`,
        'success'
      );
      return { success: true, leave: leaveRecord, creditedAmount: creditAmount };
    },
    [
      addNotification,
      appendHistoryLog,
      commitCollection,
      currentUser,
      parentProfile,
      showToast,
      updateParentProfile,
    ]
  );

  const cancelHolidayLeave = useCallback(
    (leaveId = null) => {
      const target = leaveId
        ? holidayLeaves.find((l) => l.id === leaveId && l.status !== 'CANCELLED')
        : holidayLeaves.find((l) => l.status !== 'CANCELLED');

      if (!target) return false;

      commitCollection(setHolidayLeaves, STORAGE_KEYS.holidayLeaves, 'HOLIDAY_LEAVES', (prev) =>
        prev.map((l) => (l.id === target.id ? { ...l, status: 'CANCELLED' } : l))
      );

      const refundBack = Number(target.creditedAmount) || 0;
      if (refundBack > 0) {
        updateParentProfile({
          walletBalance: Math.max(0, (Number(parentProfile.walletBalance) || 0) - refundBack),
        });
      }

      if (getStoredAuthToken()) {
        deleteBackendLeave(target.id).catch(() => {});
      }

      showToast(`Cancelled leave "${target.holidayName}". Regular pickup restored.`, 'info');
      return true;
    },
    [commitCollection, holidayLeaves, parentProfile.walletBalance, showToast, updateParentProfile]
  );

  // Escalated Support Tickets
  const escalateChatToAdmin = useCallback(
    (chatData) => {
      const generatedId = `TKT-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
      const normalizedPriority = String(chatData.priority || chatData.urgency || 'NORMAL').toUpperCase();
      const ticket = {
        id: generatedId,
        parentName: chatData.parentName || parentProfile.parentName || 'Parent',
        studentName: chatData.studentName || parentProfile.studentName || '',
        orderId: chatData.orderId || null,
        utrRef: chatData.utrRef || '',
        policyHint: chatData.policyHint || '',
        category: chatData.category || 'Support Request',
        priority: normalizedPriority,
        urgency: normalizedPriority,
        status: 'Open',
        createdAt: new Date().toISOString(),
        messages: [
          ...(chatData.messages || []),
          {
            sender: 'system',
            role: 'system',
            text: 'Ticket escalated to LunchMate Admin Specialist.',
            content: 'Ticket escalated to LunchMate Admin Specialist.',
            timestamp: new Date().toISOString(),
          },
        ],
      };

      commitCollection(setEscalatedChats, STORAGE_KEYS.escalatedChats, 'ESCALATED_CHATS', (prev) => [
        ticket,
        ...prev,
      ]);

      if (getStoredAuthToken()) {
        createSupportTicket({
          id: ticket.id,
          orderId: ticket.orderId,
          category: ticket.category,
          urgency: ticket.urgency,
          messages: ticket.messages,
        })
          .then((res) => {
            if (res?.ticket?.id) {
              commitCollection(setEscalatedChats, STORAGE_KEYS.escalatedChats, 'ESCALATED_CHATS', (prev) =>
                prev.map((t) => (t.id === ticket.id ? { ...t, ...res.ticket } : t))
              );
            }
          })
          .catch(() => {});
      }

      addNotification({
        targetRole: 'admin',
        title: `New Support Escalation ${ticket.id}`,
        message: `${ticket.parentName}: ${ticket.category}`,
        type: normalizedPriority === 'CRITICAL' || normalizedPriority === 'URGENT' ? 'urgent' : 'warning',
      });

      showToast(`Ticket ${ticket.id} escalated to Admin Support Desk.`, 'success');
      return ticket;
    },
    [addNotification, commitCollection, parentProfile, showToast]
  );

  const appendEscalatedMessage = useCallback(
    (chatId, messageObj) => {
      const normalizedMsg = {
        ...messageObj,
        sender: messageObj.sender || messageObj.role || 'user',
        role: messageObj.role || messageObj.sender || 'user',
        text: messageObj.text || messageObj.content || '',
        content: messageObj.content || messageObj.text || '',
        timestamp: messageObj.timestamp || new Date().toISOString(),
      };
      commitCollection(setEscalatedChats, STORAGE_KEYS.escalatedChats, 'ESCALATED_CHATS', (prev) =>
        prev.map((t) =>
          t.id === chatId
            ? {
                ...t,
                messages: [...(t.messages || []), normalizedMsg],
              }
            : t
        )
      );
      if (getStoredAuthToken()) {
        updateSupportTicket(chatId, { message: normalizedMsg }).catch(() => {});
      }
    },
    [commitCollection]
  );

  const resolveEscalatedChat = useCallback(
    (chatId, adminReply = '', keepOpen = false) => {
      const adminMsg = adminReply
        ? {
            sender: 'admin',
            role: 'admin',
            text: adminReply,
            content: adminReply,
            timestamp: new Date().toISOString(),
          }
        : null;
      commitCollection(setEscalatedChats, STORAGE_KEYS.escalatedChats, 'ESCALATED_CHATS', (prev) =>
        prev.map((t) => {
          if (t.id !== chatId) return t;
          const nextMsgs = adminMsg ? [...(t.messages || []), adminMsg] : (t.messages || []);
          return {
            ...t,
            status: keepOpen ? 'Open' : 'Resolved',
            messages: nextMsgs,
          };
        })
      );
      if (getStoredAuthToken()) {
        updateSupportTicket(chatId, {
          status: keepOpen ? 'OPEN' : 'RESOLVED',
          ...(adminMsg ? { message: adminMsg } : {}),
        }).catch(() => {});
      }
      if (!keepOpen) {
        showToast(`Support ticket ${chatId} marked resolved.`, 'success');
      }
    },
    [commitCollection, showToast]
  );

  // Custom Unlisted Schools Registry
  const submitCustomSchool = useCallback(
    (schoolData) => {
      const submission = {
        id: `SCH-${Date.now()}`,
        name: String(schoolData.name || '').trim(),
        district: schoolData.district || parentProfile.schoolDistrict || 'Chennai',
        board: schoolData.board || 'Matriculation / CBSE',
        lat: Number(schoolData.lat) || null,
        lng: Number(schoolData.lng) || null,
        mapsLink:
          schoolData.mapsLink ||
          buildGoogleMapsPlaceUrl(
            schoolData.lat && schoolData.lng ? { lat: schoolData.lat, lng: schoolData.lng } : null,
            `${schoolData.name || ''} ${schoolData.district || ''}`
          ),
        submittedBy: schoolData.parentName || parentProfile.parentName || 'Parent',
        studentName: schoolData.studentName || parentProfile.studentName || '',
        studentClass: schoolData.studentClass || parentProfile.studentClass || '',
        submittedAt: new Date().toISOString(),
        status: 'pending',
      };

      commitCollection(setPendingSchools, STORAGE_KEYS.pendingSchools, 'PENDING_SCHOOLS', (prev) => [
        submission,
        ...prev.filter((s) => s.name.toLowerCase() !== submission.name.toLowerCase()),
      ]);

      addNotification({
        targetRole: 'admin',
        title: 'Custom School Review Pending',
        message: `"${submission.name}" (${submission.district}) awaits gate coordinate approval.`,
        type: 'info',
      });

      if (getStoredAuthToken()) {
        submitSchoolToDb(submission).catch(() => {});
      }

      showToast(`Custom school "${submission.name}" submitted for Admin verification!`, 'success');
      return submission;
    },
    [addNotification, commitCollection, parentProfile, showToast]
  );

  const approveCustomSchool = useCallback(
    (schoolId) => {
      const school = pendingSchools.find((s) => s.id === schoolId);
      if (!school) return;

      const approvedItem = {
        ...school,
        status: 'approved',
        approvedAt: new Date().toISOString(),
      };

      commitCollection(
        setApprovedSchools,
        STORAGE_KEYS.approvedSchools,
        'APPROVED_SCHOOLS',
        (prev) => [
          approvedItem,
          ...prev.filter(
            (s) => s.id !== schoolId && s.name.toLowerCase() !== school.name.toLowerCase()
          ),
        ]
      );
      commitCollection(setPendingSchools, STORAGE_KEYS.pendingSchools, 'PENDING_SCHOOLS', (prev) =>
        prev.filter((s) => s.id !== schoolId)
      );

      if (getStoredAuthToken()) {
        reviewSchoolInDb(schoolId, 'APPROVED').catch(() => {});
      }

      showToast(`"${school.name}" approved and added to the verified School Registry!`, 'success');
    },
    [commitCollection, pendingSchools, showToast]
  );

  const rejectCustomSchool = useCallback(
    (schoolId, reason = 'Could not verify school gate entrance') => {
      commitCollection(setPendingSchools, STORAGE_KEYS.pendingSchools, 'PENDING_SCHOOLS', (prev) =>
        prev.filter((s) => s.id !== schoolId)
      );
      if (getStoredAuthToken()) {
        reviewSchoolInDb(schoolId, 'REJECTED', reason).catch(() => {});
      }
      showToast(`School submission rejected: ${reason}`, 'error');
    },
    [commitCollection, showToast]
  );

  const unreadNotificationCount = useMemo(() => {
    const roleLower = String(activeRole || 'landing').toLowerCase();
    return notifications.filter(
      (n) => !n.read && (n.targetRole === 'all' || n.targetRole === roleLower)
    ).length;
  }, [activeRole, notifications]);

  const contextValue = {
    ORDER_STATUSES,
    activeRole,
    setActiveRole,
    showLogin,
    intendedRole,
    openLogin,
    closeLogin,
    logout,
    authToken,
    currentUser,
    authRestoring,
    loginWithSession,
    firebaseUser,
    drivers,
    orders,
    activeDriverId,
    setActiveDriverId,
    toggleDriverOnline,
    submitDriverKycDocs,
    requestDriverWithdrawal,
    verifyDriverStatus,
    driverWalletBalance,
    driverWalletLedger,
    createOrder,
    markFoodReady,
    updateOrderStatus,
    updatePaymentStatus,
    acceptOrder,
    updateDriverLocation,
    verifyPickupOtp,
    verifyDeliveryOtp,
    verifyGateOtp,
    termsAccepted,
    acceptTerms,
    subscriptionRouteRequests,
    activateSubscription,
    confirmSubscriptionDriver,
    toggleBackupDriverFallback,
    submitDailyDriverRating,
    holidayLeaves,
    holidayPauseConfig,
    tomorrowLeaveStudents,
    isPreviousDayLeaveAllowed,
    isFoodReadyWithinCutoff,
    applyHolidayLeave,
    cancelHolidayLeave,
    notifications,
    unreadNotificationCount,
    addNotification,
    markNotificationRead,
    markAllNotificationsRead,
    dailyAttendancePrompt,
    respondDailyAttendance,
    historyLogs,
    appendHistoryLog,
    escalatedChats,
    escalateChatToAdmin,
    appendEscalatedMessage,
    resolveEscalatedChat,
    pendingSchools,
    approvedSchools,
    submitCustomSchool,
    approveCustomSchool,
    rejectCustomSchool,
    toastNotification,
    showToast,
    parentProfile,
    updateParentProfile,
    darkMode,
    toggleDarkMode,
    showWhyModal,
    openWhyModal,
    closeWhyModal,
  };

  return <AppStateContext.Provider value={contextValue}>{children}</AppStateContext.Provider>;
};

export const useAppState = () => useContext(AppStateContext);
