/**
 * Password strength conditions and signup verification helpers for LunchMate.
 */
export const PASSWORD_RULES = [
  { id: 'length', label: '8+ characters', test: (pw) => pw.length >= 8 },
  { id: 'uppercase', label: 'Uppercase (A-Z)', test: (pw) => /[A-Z]/.test(pw) },
  { id: 'lowercase', label: 'Lowercase (a-z)', test: (pw) => /[a-z]/.test(pw) },
  { id: 'number', label: 'Number (0-9)', test: (pw) => /\d/.test(pw) },
  { id: 'special', label: 'Special char (!@#$...)', test: (pw) => /[^A-Za-z0-9\s]/.test(pw) },
];

export function evaluatePasswordStrength(password = '') {
  const pw = typeof password === 'string' ? password : '';
  const checks = PASSWORD_RULES.map((rule) => ({
    id: rule.id,
    label: rule.label,
    passed: rule.test(pw),
  }));
  const passedCount = checks.filter((c) => c.passed).length;
  const isStrong = passedCount === PASSWORD_RULES.length && !/\s/.test(pw);

  let strengthLabel = 'Weak';
  let strengthColor = '#EF4444';
  if (isStrong) {
    strengthLabel = 'Strong';
    strengthColor = '#10B981';
  } else if (passedCount >= 3) {
    strengthLabel = 'Medium';
    strengthColor = '#F59E0B';
  }

  return {
    checks,
    passedCount,
    totalCount: PASSWORD_RULES.length,
    hasWhitespace: /\s/.test(pw),
    isStrong,
    strengthLabel,
    strengthColor,
  };
}

export function validateSignupPassword(password = '', confirmPassword = '') {
  const status = evaluatePasswordStrength(password);
  if (status.hasWhitespace) {
    return { valid: false, error: 'Password cannot contain spaces.' };
  }
  const missing = status.checks.filter((c) => !c.passed).map((c) => c.label);
  if (missing.length > 0) {
    return {
      valid: false,
      error: `Password must include: ${missing.join(', ')}.`,
    };
  }
  if (!confirmPassword || password !== confirmPassword) {
    return {
      valid: false,
      error: 'Retyped password does not match. Please enter the exact same password to confirm.',
    };
  }
  return { valid: true, error: '' };
}
