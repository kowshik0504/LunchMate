import React from 'react';
import { Lock, Eye, EyeOff } from 'lucide-react';
import { evaluatePasswordStrength } from '../../utils/passwordValidation';

/**
 * Renders password entry, live sign-up password rules + confirm field,
 * and demo credential reveal helper for Driver/Admin sign-in.
 */
export const PasswordFieldsSection = ({
  authMode,
  pendingGoogleAuth,
  selectedRole,
  role,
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
  fillDemoCreds,
  savedAccounts,
  setPhone,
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

      {authMode === 'signin' && selectedRole.id !== 'parent' && (
        <div style={{ marginTop: 6, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.74rem' }}>
          <button
            type="button"
            onClick={() => setShowForgotHelp(!showForgotHelp)}
            style={{ background: 'none', border: 'none', color: '#F97316', cursor: 'pointer', fontWeight: 800, textDecoration: 'underline', padding: 0 }}
          >
            Forgot Password? Reveal Login
          </button>
          <button
            type="button"
            onClick={fillDemoCreds}
            style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.7)', cursor: 'pointer', fontWeight: 700, padding: 0 }}
          >
            ⚡ Auto-Fill
          </button>
        </div>
      )}

      {showForgotHelp && authMode === 'signin' && selectedRole.id !== 'parent' && (
        <div style={{
          marginTop: 10,
          background: 'rgba(249,115,22,0.12)',
          border: '1px solid rgba(249,115,22,0.35)',
          borderRadius: 12,
          padding: '12px 14px',
          fontSize: '0.78rem',
          color: '#FFF',
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
        }}>
          <div style={{ fontWeight: 800, color: '#F97316', display: 'flex', alignItems: 'center', gap: 6 }}>
            <span>🔑</span> System Login Credentials:
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'rgba(255,255,255,0.7)' }}>Phone:</span>
            <strong style={{ color: '#FFF', fontFamily: 'monospace' }}>{role.credentials.phone}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'rgba(255,255,255,0.7)' }}>Password:</span>
            <strong style={{ color: '#10B981', fontFamily: 'monospace' }}>{role.credentials.password}</strong>
          </div>

          {savedAccounts.some((acc) => acc.phone && acc.password) && (
            <div style={{ marginTop: 4, paddingTop: 6, borderTop: '1px dashed rgba(255,255,255,0.15)' }}>
              <div style={{ color: '#CBD5E1', fontSize: '0.70rem', marginBottom: 4 }}>Accounts created on this browser:</div>
              {savedAccounts.filter((acc) => acc.phone && acc.password).map((acc, idx) => (
                <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 3 }}>
                  <span style={{ fontSize: '0.72rem' }}>{acc.phone}: <strong style={{ color: '#F59E0B' }}>{acc.password}</strong> ({acc.name})</span>
                  <button
                    type="button"
                    onClick={() => { setPhone(acc.phone); setPassword(acc.password); setShowForgotHelp(false); }}
                    style={{ background: '#F97316', color: '#FFF', border: 'none', borderRadius: 4, padding: '2px 7px', fontSize: '0.68rem', fontWeight: 800, cursor: 'pointer' }}
                  >
                    Fill
                  </button>
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => { fillDemoCreds(); setShowForgotHelp(false); }}
            style={{
              marginTop: 6,
              background: 'linear-gradient(135deg, #F97316, #EA580C)',
              color: '#FFF',
              border: 'none',
              borderRadius: 8,
              padding: '8px 12px',
              fontWeight: 800,
              fontSize: '0.76rem',
              cursor: 'pointer',
            }}
          >
            ⚡ One-Click Fill ({role.credentials.phone} / {role.credentials.password})
          </button>
        </div>
      )}
    </div>
  );
};
