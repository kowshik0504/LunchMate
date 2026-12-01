import { cleanIndianPhone, isValidIndianMobile, isValidOtpCode } from '../utils/phoneValidation';

const SANDBOX_STORAGE_KEY = 'lm-local-otp-sandbox';

export function isLocalhostRuntime() {
  if (typeof window === 'undefined') return false;
  return ['localhost', '127.0.0.1'].includes(window.location.hostname);
}

export function resolveApiBaseUrl() {
  const configured = (import.meta.env.VITE_API_URL || '').trim();
  const isLocalConfigured = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(configured);
  if (configured && (!isLocalConfigured || isLocalhostRuntime())) {
    return configured.replace(/\/$/, '');
  }
  if (isLocalhostRuntime()) return `http://${window.location.hostname}:5000`;
  return 'https://lunchmate-1hq9.onrender.com';
}

async function parseJsonSafe(res) {
  const raw = await res.text();
  try {
    return { data: JSON.parse(raw), isJson: true };
  } catch (_) {
    return { data: null, isJson: false, raw };
  }
}

export function getPhoneEmailClientId() {
  return (import.meta.env.VITE_PHONE_EMAIL_CLIENT_ID || '').trim();
}

function readLocalSandboxMap() {
  try {
    return JSON.parse(sessionStorage.getItem(SANDBOX_STORAGE_KEY) || '{}');
  } catch (_) {
    return {};
  }
}

function writeLocalSandboxMap(map) {
  try {
    sessionStorage.setItem(SANDBOX_STORAGE_KEY, JSON.stringify(map));
  } catch (_) {}
}

function generateCryptoOtp() {
  const buf = new Uint32Array(1);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(buf);
    return String(100000 + (buf[0] % 900000));
  }
  return String(Math.floor(100000 + Math.random() * 900000));
}

/**
 * Requests a 6-digit OTP from the LunchMate Express API.
 * Falls back cleanly to a localhost sandbox store only when running on localhost
 * without the Express server started, keeping production paths strictly server-verified.
 */
export async function requestMobileOtp(rawPhone) {
  const phone = cleanIndianPhone(rawPhone);
  if (!isValidIndianMobile(phone)) {
    throw new Error('Enter a valid 10-digit Indian mobile number starting with 6–9.');
  }

  const apiBase = resolveApiBaseUrl();
  try {
    const res = await fetch(`${apiBase}/api/auth/send-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone }),
      signal: AbortSignal.timeout(5000),
    });
    const { data, isJson } = await parseJsonSafe(res);
    // If localhost port has an older container/static server returning HTML or 404, use sandbox fallback cleanly
    if ((!isJson || res.status === 404) && isLocalhostRuntime()) {
      throw new Error('FALLBACK_LOCAL_SANDBOX');
    }
    if (!isJson) {
      throw new Error('OTP service returned an unexpected response.');
    }
    if (!res.ok || !data?.success) {
      throw new Error(data?.message || 'Unable to send OTP.');
    }
    return {
      ...data,
      source: 'backend',
    };
  } catch (err) {
    const isNetworkError =
      err?.message === 'FALLBACK_LOCAL_SANDBOX' ||
      err?.name === 'TypeError' ||
      err?.name === 'AbortError' ||
      /failed to fetch|network/i.test(String(err?.message || ''));

    if (!isNetworkError || !isLocalhostRuntime()) {
      throw err;
    }

    // Localhost offline sandbox fallback (mirrors backend 60s cooldown + 5-min TTL)
    const map = readLocalSandboxMap();
    const existing = map[phone];
    if (existing && existing.cooldownUntil > Date.now()) {
      const waitSec = Math.ceil((existing.cooldownUntil - Date.now()) / 1000);
      throw new Error(`Please wait ${waitSec}s before requesting another OTP.`);
    }

    const otp = generateCryptoOtp();
    map[phone] = {
      otp,
      attemptsLeft: 5,
      expiresAt: Date.now() + 5 * 60 * 1000,
      cooldownUntil: Date.now() + 60 * 1000,
    };
    writeLocalSandboxMap(map);

    return {
      success: true,
      source: 'local-sandbox',
      provider: 'dev',
      message: `Local sandbox OTP ready for +91 ${phone}`,
      expiresInSeconds: 300,
      cooldownSeconds: 60,
      devOtp: otp,
    };
  }
}

/**
 * Verifies a 6-digit OTP via backend API (or localhost sandbox fallback when active).
 */
export async function verifyMobileOtp(rawPhone, rawOtp, source = 'backend') {
  const phone = cleanIndianPhone(rawPhone);
  const otp = String(rawOtp || '').trim();

  if (!isValidIndianMobile(phone)) {
    throw new Error('Enter a valid 10-digit Indian mobile number.');
  }
  if (!isValidOtpCode(otp)) {
    throw new Error('Please enter all 6 numeric OTP digits.');
  }

  if (source === 'local-sandbox' && isLocalhostRuntime()) {
    const map = readLocalSandboxMap();
    const record = map[phone];
    if (!record || Date.now() > record.expiresAt) {
      delete map[phone];
      writeLocalSandboxMap(map);
      throw new Error('OTP expired. Please request a fresh OTP.');
    }
    if (record.otp !== otp) {
      record.attemptsLeft = Math.max(0, (record.attemptsLeft || 1) - 1);
      if (record.attemptsLeft <= 0) {
        delete map[phone];
        writeLocalSandboxMap(map);
        throw new Error('Too many wrong attempts. Please request a new OTP.');
      }
      writeLocalSandboxMap(map);
      throw new Error(`Incorrect OTP. ${record.attemptsLeft} attempt(s) remaining.`);
    }
    delete map[phone];
    writeLocalSandboxMap(map);
    return {
      success: true,
      verified: true,
      verifiedPhone: phone,
      verificationToken: `local_sandbox_${phone}_${Date.now()}`,
      provider: 'local-sandbox',
      message: `Mobile +91 ${phone} verified successfully.`,
    };
  }

  const apiBase = resolveApiBaseUrl();
  const res = await fetch(`${apiBase}/api/auth/verify-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone, otp }),
    signal: AbortSignal.timeout(5000),
  });
  const { data, isJson } = await parseJsonSafe(res);
  if (!isJson) {
    throw new Error('OTP verification server returned an unexpected response.');
  }
  if (!res.ok || !data?.verified) {
    throw new Error(data?.message || 'Invalid OTP code.');
  }
  return data;
}

/**
 * Verifies a Phone.Email real-SMS callback token (`user_json_url`) via our backend API
 * to prevent client-side spoofing of the verified phone number.
 */
export async function verifyPhoneEmailJsonUrl(userJsonUrl, expectedPhone) {
  const cleanExpected = cleanIndianPhone(expectedPhone);
  const apiBase = resolveApiBaseUrl();

  try {
    const res = await fetch(`${apiBase}/api/auth/verify-phone-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_json_url: userJsonUrl,
        expectedPhone: cleanExpected,
      }),
      signal: AbortSignal.timeout(8000),
    });
    const { data, isJson } = await parseJsonSafe(res);
    if ((!isJson || res.status === 404) && isLocalhostRuntime()) {
      throw new Error('FALLBACK_LOCAL_SANDBOX');
    }
    if (!isJson) {
      throw new Error('Phone.Email server returned an unexpected response.');
    }
    if (!res.ok || !data?.verified) {
      throw new Error(data?.message || 'Phone.Email server verification failed.');
    }
    return data;
  } catch (err) {
    const isNetworkError =
      err?.message === 'FALLBACK_LOCAL_SANDBOX' ||
      err?.name === 'TypeError' ||
      err?.name === 'AbortError' ||
      /failed to fetch|network/i.test(String(err?.message || ''));

    if (!isNetworkError || !isLocalhostRuntime()) {
      throw err;
    }

    // Fallback when running frontend standalone on localhost: fetch Phone.Email public JSON directly
    let parsedUrl;
    try {
      parsedUrl = new URL(userJsonUrl);
    } catch (_) {
      throw new Error('Invalid Phone.Email callback URL.');
    }
    if (parsedUrl.protocol !== 'https:' || parsedUrl.hostname !== 'user.phone.email') {
      throw new Error('Untrusted Phone.Email URL.');
    }
    const directRes = await fetch(parsedUrl.toString());
    const directData = await directRes.json();
    const verifiedPhone = cleanIndianPhone(directData?.user_phone_number);
    if (!isValidIndianMobile(verifiedPhone)) {
      throw new Error('Verified Phone.Email number is not a valid Indian mobile.');
    }
    if (cleanExpected && cleanExpected !== verifiedPhone) {
      throw new Error(`SMS verified +91 ${verifiedPhone}, which does not match +91 ${cleanExpected}.`);
    }
    return {
      success: true,
      verified: true,
      verifiedPhone,
      verificationToken: `phone_email_${verifiedPhone}_${Date.now()}`,
      provider: 'phone.email',
      message: `SMS verification confirmed for +91 ${verifiedPhone}.`,
    };
  }
}
