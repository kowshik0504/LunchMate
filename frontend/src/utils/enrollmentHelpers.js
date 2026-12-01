import { cleanIndianPhone, isValidIndianMobile } from './phoneValidation';

/**
 * Checks whether a Parent profile has completed minimum required enrollment
 * (Student name, destination school, and valid 10-digit mobile number).
 */
export function isParentProfileEnrolled(profile, fallbackPhone = '') {
  if (!profile || typeof profile !== 'object') return false;
  const phoneVal = cleanIndianPhone(profile.parentPhone || fallbackPhone || '');
  return Boolean(
    String(profile.studentName || '').trim() &&
    String(profile.schoolName || '').trim() &&
    isValidIndianMobile(phoneVal)
  );
}
