import React from 'react';
import { Lock, Eye, EyeOff } from 'lucide-react';
import { evaluatePasswordStrength } from '../../utils/passwordValidation';

/**
 * Renders password entry, live sign-up password rules + confirm field,
 * and non-sensitive password-reset guidance during sign-in.
 */
export const PasswordFieldsSection = ({
  authMode,
  pendingGoogleAuth,
  error,
  password,
  setPassword,
  confirmPassword,
  setConfirmPassword,
  showPassword,
  setShowPassword,
  showConfirmPassword,
  setShowConfirmPassword,
  showForgotHelp,
  setShowForgotHelp,
}) => {
  if (authMode === 'signup' && pendingGoogleAuth) {
    return null;
  }

  const pwStatus = authMode === 'signup' ? evaluatePasswordStrength(password) : null;
  const hasConfirmInput = confirmPassword.length > 0;
  const isMatch = hasConfirmInput && password === confirmPassword;

  return (
    <div>
      <div className="lm-auth-label-pill">
        <span className="lm-auth-label-text">
          {authMode === 'signup' ? 'Create Password' : 'Password'}
        </span>
      </div>

      <div style={{ position: 'relative' }}>
        <span className="lm-auth-icon-slot">
          <Lock size={16} />
        </span>
        <input
          type={showPassword ? 'text' : 'password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={authMode === 'signup' ? '8+ chars, Uppercase, Number & Special char' : '••••••••••••'}
          required
          className="lm-auth-input"
          style={{
            padding: '14px 48px 14px 46px',
            borderColor: error ? '#EF4444' : 'rgba(255,255,255,0.18)',
          }}
        />
        <button
          type="button"
          onClick={() => setShowPassword(!showPassword)}
          className="lm-auth-eye-btn"
          aria-label={showPassword ? 'Hide password' : 'Show password'}
        >
          {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>

      {authMode === 'signup' && pwStatus && (
        <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{
            background: 'rgba(255,255,255,0.05)',
            border: '1px solid rgba(255,255,255,0.12)',
            borderRadius: 12,
            padding: '10px 12px',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontSize: '0.68rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'rgba(255,255,255,0.7)' }}>
                Password Conditions
              </span>
              <span style={{ fontSize: '0.7rem', fontWeight: 800, color: password ? pwStatus.strengthColor : 'rgba(255,255,255,0.45)' }}>
                {password ? `${pwStatus.strengthLabel} (${pwStatus.passedCount}/${pwStatus.totalCount})` : `0/${pwStatus.totalCount}`}
              </span>
            </div>
            <div style={{ height: 4, borderRadius: 99, background: 'rgba(255,255,255,0.1)', overflow: 'hidden', marginBottom: 8 }}>
              <div style={{
                width: `${(pwStatus.passedCount / pwStatus.totalCount) * 100}%`,
                height: '100%',
                background: pwStatus.strengthColor,
                transition: 'width 0.25s ease, background 0.25s ease',
              }} />
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {pwStatus.checks.map((rule) => (
                <span
                  key={rule.id}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    padding: '3px 8px',
                    borderRadius: 99,
                    background: rule.passed ? 'rgba(16,185,129,0.16)' : 'rgba(255,255,255,0.06)',
                    border: `1px solid ${rule.passed ? 'rgba(16,185,129,0.45)' : 'rgba(255,255,255,0.12)'}`,
                    color: rule.passed ? '#6EE7B7' : 'rgba(255,255,255,0.6)',
                  }}
                >
                  {rule.passed ? '✓' : '○'} {rule.label}
                </span>
              ))}
            </div>
          </div>

          <div>
            <div className="lm-auth-label-pill">
              <span className="lm-auth-label-text">Retype Password (Confirm) *</span>
            </div>
            <div style={{ position: 'relative' }}>
              <span className="lm-auth-icon-slot">
                <Lock size={16} />
              </span>
              <input
                type={showConfirmPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                onPaste={(e) => e.preventDefault()}
                placeholder="Retype your password carefully"
                required
                className="lm-auth-input"
                style={{
                  padding: '14px 48px 14px 46px',
                  borderColor: hasConfirmInput ? (isMatch ? '#10B981' : '#EF4444') : 'rgba(255,255,255,0.18)',
                }}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                className="lm-auth-eye-btn"
              >
                {showConfirmPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
            {hasConfirmInput && (
              <div style={{ marginTop: 5, fontSize: '0.72rem', fontWeight: 700, color: isMatch ? '#6EE7B7' : '#FCA5A5' }}>
                {isMatch
                  ? '✓ Passwords match — confirmed!'
                  : '✕ Passwords do not match yet. Please check spelling.'}
              </div>
            )}
          </div>
        </div>
      )}

      {authMode === 'signin' && (
        <div style={{ marginTop: 6, display: 'flex', justifyContent: 'flex-end', alignItems: 'center', fontSize: '0.74rem' }}>
          <button
            type="button"
            onClick={() => setShowForgotHelp(!showForgotHelp)}
            style={{ background: 'none', border: 'none', color: '#F97316', cursor: 'pointer', fontWeight: 700, textDecoration: 'underline', padding: 0 }}
          >
            Forgot Password?
          </button>
        </div>
      )}

      {showForgotHelp && authMode === 'signin' && (
        <div style={{
          marginTop: 10,
          background: 'rgba(249,115,22,0.12)',
          border: '1px solid rgba(249,115,22,0.35)',
          borderRadius: 12,
          padding: '12px 14px',
          fontSize: '0.76rem',
          color: '#FFF',
          lineHeight: 1.5,
        }}>
          <div style={{ fontWeight: 800, color: '#F97316', marginBottom: 4 }}>
            Need help signing in?
          </div>
          <div style={{ color: 'rgba(255,255,255,0.82)' }}>
            Parents can re-verify via <strong>Sign Up + Mobile OTP</strong> or sign in with Google. Drivers and Admins should contact LunchMate Operations Support to reset credentials.
          </div>
        </div>
      )}
    </div>
  );
};
