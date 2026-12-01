/**
 * Shared Indian mobile number & 6-digit OTP validation helpers for LunchMate.
 */
export function cleanIndianPhone(raw) {
  let digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  return digits.slice(0, 10);
}

export function isValidIndianMobile(phone) {
  return /^[6-9]\d{9}$/.test(cleanIndianPhone(phone));
}

export function isValidOtpCode(code) {
  return /^\d{6}$/.test(String(code || '').trim());
}
