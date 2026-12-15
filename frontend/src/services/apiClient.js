import { resolveApiBaseUrl } from './otpService';

export const AUTH_TOKEN_STORAGE_KEY = 'lm-auth-token';
export const AUTH_USER_STORAGE_KEY = 'lm-auth-user';

export function getStoredAuthToken() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_STORAGE_KEY) || '' : '';
  } catch {
    return '';
  }
}

export function setStoredAuthToken(token) {
  try {
    if (typeof localStorage === 'undefined') return;
    if (token) {
      localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export function getStoredAuthUser() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(AUTH_USER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    // Strip any accidental sensitive keys defensively
    const { password: _ignored, passwordHash: _ignoredHash, ...safeUser } = parsed;
    return safeUser;
  } catch {
    return null;
  }
}

export function setStoredAuthUser(user) {
  try {
    if (typeof localStorage === 'undefined') return;
    if (!user) {
      localStorage.removeItem(AUTH_USER_STORAGE_KEY);
      return;
    }
    const { password: _ignored, passwordHash: _ignoredHash, ...safeUser } = user;
    localStorage.setItem(AUTH_USER_STORAGE_KEY, JSON.stringify(safeUser));
  } catch {
    // Ignore storage quota failures
  }
}

export function clearStoredAuthSession() {
  setStoredAuthToken('');
  setStoredAuthUser(null);
}

async function parseJsonSafe(res) {
  const raw = await res.text();
  try {
    return { data: JSON.parse(raw), isJson: true };
  } catch {
    return { data: null, isJson: false, raw };
  }
}

/**
 * Authenticated HTTP JSON client targeting resolveApiBaseUrl().
 * Automatically attaches `Authorization: Bearer <jwt>` when a session token exists.
 */
export async function apiFetch(
  path,
  { method = 'GET', body = null, token = undefined, timeoutMs = 8000, headers = {} } = {}
) {
  const apiBase = resolveApiBaseUrl();
  const jwt = token !== undefined ? token : getStoredAuthToken();

  const requestHeaders = {
    'Content-Type': 'application/json',
    ...headers,
  };
  if (jwt) {
    requestHeaders.Authorization = `Bearer ${jwt}`;
  }

  const options = {
    method,
    headers: requestHeaders,
    signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(timeoutMs) : undefined,
  };
  if (body !== null && body !== undefined) {
    options.body = JSON.stringify(body);
  }

  const res = await fetch(`${apiBase}${path}`, options);
  const { data, isJson } = await parseJsonSafe(res);

  if (!isJson) {
    const err = new Error(`Unexpected response from server (${res.status}).`);
    err.status = res.status;
    throw err;
  }

  if (!res.ok || data?.success === false) {
    const err = new Error(data?.message || data?.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.code = data?.code;
    err.data = data;
    throw err;
  }

  return data;
}

/**
 * Distinguishes backend unavailability / transport errors from validation or auth errors (4xx).
 */
export function isBackendUnavailableError(err) {
  if (!err) return true;
  if (!err.status) return true;
  return err.status >= 500 || err.status === 404;
}
