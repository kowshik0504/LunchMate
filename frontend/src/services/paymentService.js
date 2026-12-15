import { apiFetch, getStoredAuthToken } from './apiClient';
import { cleanIndianPhone } from '../utils/phoneValidation';

/**
 * Converts backend PostgreSQL subscription snapshot into ParentProfile fields so UI === DB.
 */
export function buildSubscriptionPatchFromDb(dbResponse) {
  const sub = dbResponse?.subscription;
  if (!sub) return null;
  const remainingDays = Math.max(0, Number(sub.passRemainingDays) || 0);
  const isPaid = Boolean(sub.isSubscriptionPaid) && sub.subscriptionStatus === 'ACTIVE' && remainingDays > 0;
  const homeCoordinates =
    sub.homeCoordinates ||
    (sub.homeLat != null && sub.homeLng != null ? { lat: Number(sub.homeLat), lng: Number(sub.homeLng) } : null);
  const schoolCoordinates =
    sub.schoolCoordinates ||
    (sub.schoolLat != null && sub.schoolLng != null ? { lat: Number(sub.schoolLat), lng: Number(sub.schoolLng) } : null);

  return {
    ...(sub.studentName ? { studentName: sub.studentName } : {}),
    ...(sub.studentDob ? { studentDob: sub.studentDob } : {}),
    ...(sub.studentClass || sub.classDept ? { studentClass: sub.studentClass || sub.classDept } : {}),
    ...(sub.schoolName ? { schoolName: sub.schoolName } : {}),
    ...(sub.schoolDistrict ? { schoolDistrict: sub.schoolDistrict } : {}),
    ...(schoolCoordinates ? { schoolCoordinates } : {}),
    ...(sub.schoolMapsLink ? { schoolMapsLink: sub.schoolMapsLink } : {}),
    ...(sub.deliveryAddress ? { deliveryAddress: sub.deliveryAddress } : {}),
    ...(homeCoordinates ? { homeCoordinates } : {}),
    ...(typeof sub.isPermanentGpsVerified === 'boolean' || typeof sub.isGpsVerified === 'boolean'
      ? { isPermanentGpsVerified: Boolean(sub.isPermanentGpsVerified ?? sub.isGpsVerified) }
      : {}),
    ...(sub.lunchTime ? { lunchTime: sub.lunchTime } : {}),
    ...(Number(sub.distanceKm) > 0 ? { distanceKm: Number(sub.distanceKm) } : {}),
    ...(sub.assignedDriverId ? { assignedDriverId: sub.assignedDriverId } : {}),
    ...(sub.backupDriverId ? { backupDriverId: sub.backupDriverId } : {}),
    ...(sub.mainDriver
      ? {
          mainDriver: sub.mainDriver,
          assignedDriverName: sub.mainDriver.name,
          assignedDriverPhone: sub.mainDriver.phone,
          assignedDriverVehicle: sub.mainDriver.vehicleModel,
          assignedDriverRating: sub.mainDriver.rating,
          routeConfirmedByDriver: true,
        }
      : {}),
    ...(sub.floaterDriver
      ? {
          floaterDriver: sub.floaterDriver,
          backupDriver: {
            id: sub.floaterDriver.id,
            name: sub.floaterDriver.name,
            phone: sub.floaterDriver.phone,
            vehicle: sub.floaterDriver.vehicleModel,
            rating: sub.floaterDriver.rating,
          },
        }
      : {}),
    ...(Number(sub.trialDay ?? sub.driverTrialDay) > 0
      ? { trialDay: Number(sub.trialDay ?? sub.driverTrialDay) }
      : {}),
    ...(sub.driverTrialStatus ? { trialStatus: String(sub.driverTrialStatus).toLowerCase() } : {}),
    selectedPlanId: sub.selectedPlanId || null,
    subscriptionPlan: sub.subscriptionPlan || null,
    subscriptionStatus: sub.subscriptionStatus || (isPaid ? 'ACTIVE' : 'INACTIVE'),
    isSubscriptionPaid: isPaid,
    passRemainingDays: remainingDays,
    dailyRate: Number(sub.dailyRate) || 0,
    walletBalance: Math.max(0, Number(sub.walletBalance) || 0),
    escrowLockedAmount: Math.max(0, Number(sub.escrowLockedAmount) || 0),
    hasUsedTrial: Boolean(sub.hasUsedTrial),
    pendingTxnId: sub.pendingTxnId || null,
    lastPaidTxnId: sub.lastPaidTxnId || null,
    lastUtrNumber: sub.lastUtrNumber || null,
    subscriptionPaidAt: sub.subscriptionPaidAt || null,
  };
}

export async function syncParentAccountWithDb(profile) {
  const token = getStoredAuthToken();
  const parentPhone = cleanIndianPhone(profile?.parentPhone || profile?.phone);
  if (!token) {
    return { skipped: true, reason: 'unauthenticated' };
  }
  if (!parentPhone || parentPhone.length !== 10) {
    return { skipped: true, reason: 'missing_phone' };
  }
  const homeCoords = profile?.homeCoordinates || profile?.addressDetails?.coordinates || null;
  const schoolCoords = profile?.schoolCoordinates || null;
  return apiFetch('/api/users/sync-parent', {
    method: 'POST',
    body: {
      parentPhone,
      parentName: profile?.parentName || profile?.name || 'Parent',
      studentName: profile?.studentName || '',
      studentDob: profile?.studentDob || '',
      studentClass: profile?.studentClass || profile?.classDept || '',
      classDept: profile?.classDept || profile?.studentClass || '',
      schoolName: profile?.schoolName || '',
      schoolDistrict: profile?.schoolDistrict || profile?.addressDetails?.schoolDistrict || '',
      schoolCoordinates: schoolCoords,
      schoolLat: schoolCoords?.lat ?? profile?.schoolLat ?? null,
      schoolLng: schoolCoords?.lng ?? profile?.schoolLng ?? null,
      schoolMapsLink: profile?.schoolMapsLink || '',
      deliveryAddress: profile?.deliveryAddress || '',
      homeCoordinates: homeCoords,
      homeLat: homeCoords?.lat ?? profile?.homeLat ?? null,
      homeLng: homeCoords?.lng ?? profile?.homeLng ?? null,
      isPermanentGpsVerified: Boolean(profile?.isPermanentGpsVerified ?? profile?.isGpsVerified),
      isGpsVerified: Boolean(profile?.isGpsVerified ?? profile?.isPermanentGpsVerified),
      trialDay: Number(profile?.trialDay ?? profile?.driverTrialDay) || 0,
      assignedDriverId: profile?.assignedDriverId || null,
      lunchTime: profile?.lunchTime || '12:30 PM',
      distanceKm: Number(profile?.distanceKm) || 3.0,
    },
  });
}

export async function fetchYoupiStatusFromDb(rawPhone) {
  const token = getStoredAuthToken();
  const phone = cleanIndianPhone(rawPhone);
  if (!token) {
    return { skipped: true, exists: false, isPaid: false, subscription: null, pendingCharge: null, transactions: [] };
  }
  const suffix = phone && phone.length === 10 ? `?phone=${encodeURIComponent(phone)}` : '';
  return apiFetch(`/api/payments/youpi/status${suffix}`, {
    method: 'GET',
  });
}

export async function createYoupiEscrowCharge({
  parentPhone,
  parentName,
  studentName,
  schoolName,
  schoolDistrict,
  lunchTime,
  distanceKm,
  plan,
  termsAccepted = true,
}) {
  const cleanPhone = cleanIndianPhone(parentPhone);
  if (!cleanPhone || cleanPhone.length !== 10) {
    throw new Error('Please sign in with a valid 10-digit Indian mobile number before selecting a plan.');
  }
  return apiFetch('/api/payments/youpi/select-plan', {
    method: 'POST',
    body: {
      parentPhone: cleanPhone,
      parentName: parentName || 'Parent',
      studentName: studentName || 'Student',
      schoolName: schoolName || '',
      schoolDistrict: schoolDistrict || '',
      lunchTime: lunchTime || '12:30 PM',
      distanceKm: Number(distanceKm) || 3.0,
      planId: plan?.id,
      planName: plan?.name,
      days: plan?.days,
      termsAccepted: Boolean(termsAccepted),
    },
  });
}

export async function verifyYoupiUtrPayment({ parentPhone, txnId, utrNumber, amount }) {
  const cleanPhone = cleanIndianPhone(parentPhone);
  return apiFetch('/api/payments/youpi/verify-utr', {
    method: 'POST',
    body: {
      parentPhone: cleanPhone,
      txnId,
      utrNumber,
      amount,
    },
  });
}

export async function cancelYoupiEscrowCharge({ parentPhone, txnId }) {
  const token = getStoredAuthToken();
  const cleanPhone = cleanIndianPhone(parentPhone);
  if (!token || !cleanPhone || cleanPhone.length !== 10) return null;
  return apiFetch('/api/payments/youpi/cancel-charge', {
    method: 'POST',
    body: {
      parentPhone: cleanPhone,
      txnId,
    },
  });
}

export async function syncWalletActionWithDb({ parentPhone, action, days, reason }) {
  const token = getStoredAuthToken();
  const cleanPhone = cleanIndianPhone(parentPhone);
  if (!token || !cleanPhone || cleanPhone.length !== 10) {
    return { skipped: true };
  }
  return apiFetch('/api/payments/wallet/sync', {
    method: 'POST',
    body: {
      parentPhone: cleanPhone,
      action,
      days,
      reason,
    },
  });
}

export async function requestRazorpayXPayout({ orderId, driverVpa }) {
  return apiFetch('/api/payments/razorpayx/payout', {
    method: 'POST',
    body: {
      orderId,
      ...(driverVpa ? { driverVpa } : {}),
    },
  });
}
