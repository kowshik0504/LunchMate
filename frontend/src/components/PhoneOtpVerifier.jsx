import React, { useState, useEffect, useRef } from 'react';
import { CheckCircle2, ShieldCheck, RefreshCw, MessageSquare, Sparkles } from 'lucide-react';
import { cleanIndianPhone, isValidIndianMobile } from '../utils/phoneValidation';
import {
  getPhoneEmailClientId,
  requestMobileOtp,
  verifyMobileOtp,
  verifyPhoneEmailJsonUrl,
} from '../services/otpService';
import { CircularSpinner } from './ui/Loaders';

/**
 * Interactive Indian mobile OTP verifier for Sign-Up.
 * Supports:
 * 1. Phone.Email free real-SMS widget (when VITE_PHONE_EMAIL_CLIENT_ID is set)
 * 2. Express /api/auth/send-otp + verify-otp 6-digit flow (with localhost sandbox fallback)
 */
export const PhoneOtpVerifier = ({
  phone,
  roleColor = '#F97316',
  verifiedPhone,
  onVerified,
  onClearVerified,
  showToast,
}) => {
  const cleanPhone = cleanIndianPhone(phone);
  const isPhoneValid = isValidIndianMobile(cleanPhone);
  const isVerified = isPhoneValid && verifiedPhone === cleanPhone;
  const phoneEmailClientId = getPhoneEmailClientId();

  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [otpSentForPhone, setOtpSentForPhone] = useState('');
  const [otpSource, setOtpSource] = useState('backend');
  const [devOtpHint, setDevOtpHint] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [otpError, setOtpError] = useState('');
  const [verifiedProvider, setVerifiedProvider] = useState('otp');

  const inputRefs = useRef([]);
  const lastPhoneRef = useRef(cleanPhone);

  // Clear stale OTP session & cooldown whenever typed mobile number changes
  useEffect(() => {
    if (cleanPhone !== lastPhoneRef.current) {
      lastPhoneRef.current = cleanPhone;
      setOtpDigits(['', '', '', '', '', '']);
      setOtpSentForPhone('');
      setDevOtpHint('');
      setOtpError('');
      setCooldown(0);
    }
  }, [cleanPhone]);

  // Countdown timer for Resend OTP
  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const id = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  // Mount official Phone.Email real-SMS button if Client ID is configured
  useEffect(() => {
    if (!phoneEmailClientId || !isPhoneValid || isVerified) return undefined;

    window.phoneEmailListener = async (userObj) => {
      if (!userObj?.user_json_url) return;
      setVerifying(true);
      setOtpError('');
      try {
        const res = await verifyPhoneEmailJsonUrl(userObj.user_json_url, cleanPhone);
        setVerifiedProvider(res.provider || 'phone.email');
        onVerified({
          phone: res.verifiedPhone,
          token: res.verificationToken,
          provider: res.provider || 'phone.email',
        });
        showToast?.(`Mobile +91 ${res.verifiedPhone} verified via SMS!`, 'success');
      } catch (err) {
        setOtpError(err.message || 'SMS verification failed.');
      } finally {
        setVerifying(false);
      }
    };

    const existing = document.querySelector('script[data-lunchmate-phone-email="1"]');
    if (existing) existing.remove();

    const script = document.createElement('script');
    script.src = 'https://www.phone.email/sign_in_button_v1.js';
    script.async = true;
    script.setAttribute('data-lunchmate-phone-email', '1');
    document.body.appendChild(script);

    return () => {
      if (script.parentNode) script.parentNode.removeChild(script);
      delete window.phoneEmailListener;
    };
  }, [phoneEmailClientId, isPhoneValid, isVerified, cleanPhone, onVerified, showToast]);

  const handleSendOtp = async () => {
    if (!isPhoneValid || sending || cooldown > 0) return;
    setSending(true);
    setOtpError('');
    setOtpDigits(['', '', '', '', '', '']);

    try {
      const res = await requestMobileOtp(cleanPhone);
      setOtpSentForPhone(cleanPhone);
      setOtpSource(res.source || 'backend');
      setDevOtpHint(res.devOtp || '');
      setCooldown(res.cooldownSeconds || 60);
      showToast?.(
        res.devOtp
          ? `Test OTP ready for +91 ${cleanPhone}: ${res.devOtp}`
          : `6-digit OTP sent to +91 ${cleanPhone}`,
        'info'
      );
      setTimeout(() => inputRefs.current[0]?.focus(), 60);
    } catch (err) {
      setOtpError(err.message || 'Could not send OTP.');
    } finally {
      setSending(false);
    }
  };

  const submitOtpVerification = async (codeOverride = null) => {
    const code = codeOverride || otpDigits.join('');
    if (code.length !== 6 || verifying) return;

    setVerifying(true);
    setOtpError('');
    try {
      const res = await verifyMobileOtp(cleanPhone, code, otpSource);
      setVerifiedProvider(res.provider || otpSource);
      setDevOtpHint('');
      setOtpSentForPhone('');
      setCooldown(0);
      onVerified({
        phone: res.verifiedPhone || cleanPhone,
        token: res.verificationToken,
        provider: res.provider || otpSource,
      });
      showToast?.(`Mobile +91 ${cleanPhone} verified!`, 'success');
    } catch (err) {
      setOtpError(err.message || 'Invalid OTP.');
      setOtpDigits(['', '', '', '', '', '']);
      setTimeout(() => inputRefs.current[0]?.focus(), 30);
    } finally {
      setVerifying(false);
    }
  };

  const handleDigitChange = (idx, rawVal) => {
    const digit = rawVal.replace(/\D/g, '').slice(-1);
    const next = [...otpDigits];
    next[idx] = digit;
    setOtpDigits(next);
    setOtpError('');

    if (digit && idx < 5) {
      inputRefs.current[idx + 1]?.focus();
    }
    const joined = next.join('');
    if (digit && idx === 5 && joined.length === 6 && !next.includes('')) {
      submitOtpVerification(joined);
    }
  };

  const handleDigitKeyDown = (idx, e) => {
    if (e.key === 'Backspace' && !otpDigits[idx] && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    } else if (e.key === 'ArrowRight' && idx < 5) {
      inputRefs.current[idx + 1]?.focus();
    }
  };

  const handleOtpPaste = (e) => {
    const pasted = e.clipboardData?.getData('text')?.replace(/\D/g, '').slice(0, 6) || '';
    if (!pasted) return;
    e.preventDefault();
    const padded = pasted.split('').concat(Array(6).fill('')).slice(0, 6);
    setOtpDigits(padded);
    setOtpError('');
    const focusIdx = Math.min(pasted.length, 5);
    inputRefs.current[focusIdx]?.focus();
    if (pasted.length === 6) {
      submitOtpVerification(pasted);
    }
  };

  const fillDevOtpHint = () => {
    if (!devOtpHint || devOtpHint.length !== 6) return;
    const digits = devOtpHint.split('');
    setOtpDigits(digits);
    setOtpError('');
    submitOtpVerification(devOtpHint);
  };

  if (isVerified) {
    return (
      <div
        data-testid="mobile-verified-badge"
        style={{
          marginTop: 8,
          padding: '8px 12px',
          borderRadius: 12,
          background: 'rgba(16, 185, 129, 0.14)',
          border: '1px solid rgba(16, 185, 129, 0.45)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          flexWrap: 'wrap',
        }}
      >
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            color: '#6EE7B7',
            fontSize: '0.78rem',
            fontWeight: 800,
          }}
        >
          <CheckCircle2 size={15} /> Verified +91 {cleanPhone}
          {verifiedProvider === 'phone.email' ? ' (SMS)' : ''}
        </span>
        <button
          type="button"
          onClick={() => onClearVerified?.()}
          style={{
            background: 'none',
            border: 'none',
            color: 'rgba(255,255,255,0.65)',
            fontSize: '0.72rem',
            fontWeight: 700,
            cursor: 'pointer',
            textDecoration: 'underline',
          }}
        >
          Re-verify
        </button>
      </div>
    );
  }

  return (
    <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
      {/* Action Row: Send OTP + Optional Phone.Email Real SMS Widget */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <button
          type="button"
          data-testid="send-otp-btn"
          disabled={!isPhoneValid || sending || cooldown > 0}
          onClick={handleSendOtp}
          style={{
            background:
              isPhoneValid && cooldown === 0
                ? 'rgba(249, 115, 22, 0.18)'
                : 'rgba(255, 255, 255, 0.06)',
            border: `1px solid ${
              isPhoneValid && cooldown === 0 ? 'rgba(249, 115, 22, 0.55)' : 'rgba(255, 255, 255, 0.14)'
            }`,
            color: isPhoneValid && cooldown === 0 ? '#FDBA74' : 'rgba(255,255,255,0.45)',
            borderRadius: 10,
            padding: '7px 12px',
            fontSize: '0.76rem',
            fontWeight: 800,
            cursor: !isPhoneValid || sending || cooldown > 0 ? 'not-allowed' : 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            transition: 'all 0.2s ease',
          }}
        >
          {sending ? (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <CircularSpinner size={13} color="#FFFFFF" /> Sending OTP...
            </span>
          ) : cooldown > 0 ? (
            <>
              <RefreshCw size={13} /> Resend in {cooldown}s
            </>
          ) : (
            <>
              <MessageSquare size={13} />{' '}
              {!isPhoneValid
                ? 'Verify via OTP (Enter 10 digits)'
                : otpSentForPhone === cleanPhone
                ? 'Resend 6-Digit OTP'
                : 'Send 6-Digit OTP'}
            </>
          )}
        </button>

        {!isPhoneValid && cleanPhone.length > 0 && (
          <span style={{ fontSize: '0.72rem', color: '#FCA5A5', fontWeight: 600 }}>
            {cleanPhone.length < 10
              ? `${10 - cleanPhone.length} more digit${10 - cleanPhone.length === 1 ? '' : 's'} required`
              : 'Must start with 6, 7, 8, or 9'}
          </span>
        )}

        {phoneEmailClientId && isPhoneValid && (
          <div
            className="pe_signin_button"
            data-client-id={phoneEmailClientId}
            style={{ minHeight: 34 }}
          />
        )}
      </div>

      {/* 6-Digit OTP Input Boxes (only shown when valid 10-digit phone is awaiting OTP verification) */}
      {isPhoneValid && otpSentForPhone === cleanPhone && !isVerified && (
        <div
          data-testid="otp-verification-panel"
          style={{
            background: 'rgba(255, 255, 255, 0.05)',
            border: '1px solid rgba(255, 255, 255, 0.14)',
            borderRadius: 12,
            padding: '10px 12px',
            display: 'flex',
            flexDirection: 'column',
            gap: 9,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'rgba(255,255,255,0.8)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <ShieldCheck size={13} color={roleColor} /> Enter 6-digit OTP for +91 {cleanPhone}
            </span>
          </div>

          <div
            onPaste={handleOtpPaste}
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(6, minmax(0, 1fr))',
              gap: 6,
            }}
          >
            {otpDigits.map((digit, idx) => (
              <input
                key={idx}
                ref={(el) => {
                  inputRefs.current[idx] = el;
                }}
                type="text"
                inputMode="numeric"
                maxLength={1}
                aria-label={`OTP digit ${idx + 1}`}
                data-testid={`otp-digit-${idx}`}
                value={digit}
                onChange={(e) => handleDigitChange(idx, e.target.value)}
                onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                style={{
                  width: '100%',
                  height: 44,
                  textAlign: 'center',
                  fontSize: '1.1rem',
                  fontWeight: 800,
                  color: '#FFFFFF',
                  background: 'rgba(0, 0, 0, 0.35)',
                  border: `1.5px solid ${digit ? roleColor : 'rgba(255,255,255,0.2)'}`,
                  borderRadius: 10,
                  outline: 'none',
                }}
              />
            ))}
          </div>

          {devOtpHint && (
            <button
              type="button"
              data-testid="dev-otp-autofill"
              onClick={fillDevOtpHint}
              style={{
                background: 'rgba(245, 158, 11, 0.14)',
                border: '1px dashed rgba(245, 158, 11, 0.5)',
                color: '#FDE68A',
                borderRadius: 8,
                padding: '6px 10px',
                fontSize: '0.73rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              <Sparkles size={12} /> Local Dev OTP: <strong>{devOtpHint}</strong> (Tap to Verify)
            </button>
          )}

          <button
            type="button"
            data-testid="verify-otp-btn"
            disabled={otpDigits.join('').length !== 6 || verifying}
            onClick={() => submitOtpVerification()}
            style={{
              width: '100%',
              background:
                otpDigits.join('').length === 6
                  ? 'linear-gradient(135deg, #10B981, #059669)'
                  : 'rgba(255,255,255,0.08)',
              border: 'none',
              borderRadius: 10,
              padding: '9px 12px',
              color: otpDigits.join('').length === 6 ? '#FFFFFF' : 'rgba(255,255,255,0.45)',
              fontSize: '0.82rem',
              fontWeight: 800,
              cursor: otpDigits.join('').length === 6 && !verifying ? 'pointer' : 'not-allowed',
            }}
          >
            {verifying ? (
              <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <CircularSpinner size={14} color="#FFFFFF" /> Verifying OTP...
              </span>
            ) : (
              'Confirm OTP Code'
            )}
          </button>
        </div>
      )}

      {otpError && (
        <div
          data-testid="otp-error-msg"
          style={{
            fontSize: '0.75rem',
            fontWeight: 700,
            color: '#FCA5A5',
            background: 'rgba(239, 68, 68, 0.14)',
            border: '1px solid rgba(239, 68, 68, 0.35)',
            borderRadius: 8,
            padding: '6px 10px',
          }}
        >
          {otpError}
        </div>
      )}
    </div>
  );
};
