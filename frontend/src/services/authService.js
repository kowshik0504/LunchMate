import { apiFetch, getStoredAuthToken } from './apiClient';
import { resolveApiBaseUrl } from './otpService';
import { cleanIndianPhone } from '../utils/phoneValidation';

export async function loginWithPassword({ phone, email, identifier, password, role }) {
  const raw = String(identifier || email || phone || '').trim();
  const isEmail = raw.includes('@');
  return apiFetch('/api/auth/login', {
    method: 'POST',
    token: '',
    body: {
      ...(isEmail
        ? { email: raw.toLowerCase(), identifier: raw.toLowerCase() }
        : { phone: cleanIndianPhone(raw) }),
      password,
      ...(role ? { role: String(role).toUpperCase() } : {}),
    },
  });
}

export async function registerAccount({
  name,
  phone,
  password,
  role,
  otpVerificationToken,
  studentName,
  schoolName,
  schoolDistrict,
  lunchTime,
  distanceKm,
  siblingParentPhone,
  vehicleModel,
  licenseNumber,
}) {
  const cleanPhone = cleanIndianPhone(phone);
  return apiFetch('/api/auth/register', {
    method: 'POST',
    token: '',
    body: {
      name,
      phone: cleanPhone,
      password,
      role: String(role || 'PARENT').toUpperCase(),
      otpVerificationToken,
      ...(studentName ? { studentName } : {}),
      ...(schoolName ? { schoolName } : {}),
      ...(schoolDistrict ? { schoolDistrict } : {}),
      ...(lunchTime ? { lunchTime } : {}),
      ...(siblingParentPhone ? { siblingParentPhone: cleanIndianPhone(siblingParentPhone) } : {}),
      ...(distanceKm ? { distanceKm: Number(distanceKm) } : {}),
      ...(vehicleModel ? { vehicleModel } : {}),
      ...(licenseNumber ? { licenseNumber } : {}),
    },
  });
}

export async function fetchCurrentSession(token) {
  return apiFetch('/api/auth/me', {
    method: 'GET',
    token,
  });
}

export async function fetchBackendOrders() {
  return apiFetch('/api/orders', { method: 'GET' });
}

export async function createBackendOrder(payload) {
  return apiFetch('/api/orders', {
    method: 'POST',
    body: {
      ...payload,
      termsAccepted: payload?.termsAccepted ?? true,
    },
  });
}

export async function acceptBackendOrder(orderId) {
  return apiFetch(`/api/orders/${encodeURIComponent(orderId)}/accept`, {
    method: 'POST',
  });
}

export async function markBackendFoodReady(orderId) {
  return apiFetch(`/api/orders/${encodeURIComponent(orderId)}/food-ready`, {
    method: 'POST',
  });
}

export async function postBackendOrderLocation(orderId, payload) {
  return apiFetch(`/api/orders/${encodeURIComponent(orderId)}/location`, {
    method: 'POST',
    body: payload,
  });
}

export async function verifyBackendPickupOtp(orderId, otp) {
  return apiFetch(`/api/orders/${encodeURIComponent(orderId)}/verify-pickup-otp`, {
    method: 'POST',
    body: { otp },
  });
}

export async function verifyBackendGateOtp(orderId, otp) {
  return apiFetch(`/api/orders/${encodeURIComponent(orderId)}/verify-gate-otp`, {
    method: 'POST',
    body: { otp },
  });
}

export async function rateBackendOrder(orderId, { stars, feedback, trialDecision }) {
  return apiFetch(`/api/orders/${encodeURIComponent(orderId)}/rate`, {
    method: 'POST',
    body: {
      stars,
      feedback,
      ...(trialDecision ? { trialDecision: String(trialDecision).toUpperCase() } : {}),
    },
  });
}

export async function fetchBackendDrivers() {
  return apiFetch('/api/drivers', { method: 'GET' });
}

export async function fetchDriverWalletFromDb() {
  return apiFetch('/api/drivers/me/wallet', { method: 'GET' });
}

export async function verifyBackendDriver(driverId, status) {
  return apiFetch(`/api/admin/drivers/${encodeURIComponent(driverId)}/verify`, {
    method: 'PATCH',
    body: { status: String(status).toUpperCase() },
  });
}

export async function submitDriverKyc(formData) {
  const apiBase = resolveApiBaseUrl();
  const jwt = getStoredAuthToken();
  const res = await fetch(`${apiBase}/api/drivers/me/kyc`, {
    method: 'POST',
    headers: jwt ? { Authorization: `Bearer ${jwt}` } : {},
    body: formData,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || data?.success === false) {
    const err = new Error(data?.message || `KYC upload failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function openDriverKycDoc(filename) {
  const apiBase = resolveApiBaseUrl();
  const jwt = getStoredAuthToken();
  const res = await fetch(`${apiBase}/api/drivers/kyc-doc/${encodeURIComponent(filename)}`, {
    method: 'GET',
    headers: jwt ? { Authorization: `Bearer ${jwt}` } : {},
  });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.message || `Unable to open document (${res.status})`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank', 'noopener,noreferrer');
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function updateDriverOnlineStatus(isOnline) {
  return apiFetch('/api/drivers/me/status', {
    method: 'PATCH',
    body: { isOnline: Boolean(isOnline) },
  });
}

export async function fetchDriverRoutes() {
  return apiFetch('/api/drivers/routes', { method: 'GET' });
}

export async function acceptDriverRoute(subscriptionId, roleSlot = 'MAIN') {
  return apiFetch(`/api/drivers/routes/${encodeURIComponent(subscriptionId)}/accept`, {
    method: 'POST',
    body: { roleSlot: String(roleSlot || 'MAIN').toUpperCase() === 'FLOATER' ? 'FLOATER' : 'MAIN' },
  });
}

export async function withdrawDriverWallet({ amount, upiId }) {
  return apiFetch('/api/drivers/me/withdraw', {
    method: 'POST',
    body: { amount: Number(amount), upiId },
  });
}

export async function updateBackendOrderStatus(orderId, status) {
  return apiFetch(`/api/orders/${encodeURIComponent(orderId)}/status`, {
    method: 'PATCH',
    body: { status: String(status).toUpperCase() },
  });
}

export async function fetchBackendLeaves() {
  return apiFetch('/api/leaves', { method: 'GET' });
}

export async function createBackendLeave(payload) {
  return apiFetch('/api/leaves', {
    method: 'POST',
    body: {
      ...payload,
      termsAccepted: payload?.termsAccepted ?? true,
    },
  });
}

export async function deleteBackendLeave(leaveId) {
  return apiFetch(`/api/leaves/${encodeURIComponent(leaveId)}`, {
    method: 'DELETE',
  });
}

export async function fetchTomorrowLeaveSkip() {
  return apiFetch('/api/leaves/tomorrow-skip', { method: 'GET' });
}

export async function fetchBackendNotifications() {
  return apiFetch('/api/notifications', { method: 'GET' });
}

export async function markBackendNotificationRead(notificationId) {
  return apiFetch(`/api/notifications/${encodeURIComponent(notificationId)}/read`, {
    method: 'POST',
  });
}

export async function respondBackendAttendance(going) {
  return apiFetch('/api/notifications/attendance-reply', {
    method: 'POST',
    body: { going: Boolean(going) },
  });
}

export async function fetchApprovedSchoolsFromDb() {
  return apiFetch('/api/schools/approved', { method: 'GET', token: '' });
}

export async function fetchPendingSchoolsFromDb() {
  return apiFetch('/api/schools/pending', { method: 'GET' });
}

export async function submitSchoolToDb(payload) {
  return apiFetch('/api/schools/submit', {
    method: 'POST',
    body: payload,
  });
}

export async function reviewSchoolInDb(schoolId, status, reason = '') {
  return apiFetch(`/api/schools/${encodeURIComponent(schoolId)}/review`, {
    method: 'PATCH',
    body: {
      status: String(status).toUpperCase(),
      ...(reason ? { reason } : {}),
    },
  });
}

export async function postSupportAiChat({ message, history = [], context = {} }) {
  return apiFetch('/api/support/ai', {
    method: 'POST',
    body: { message, history, context },
  });
}

export async function fetchSupportTickets() {
  return apiFetch('/api/support/tickets', { method: 'GET' });
}

export async function createSupportTicket(payload) {
  return apiFetch('/api/support/tickets', {
    method: 'POST',
    body: payload,
  });
}

export async function updateSupportTicket(ticketId, payload) {
  return apiFetch(`/api/support/tickets/${encodeURIComponent(ticketId)}`, {
    method: 'PATCH',
    body: payload,
  });
}
