const {
  normalizeIndianPhone,
  isValidIndianMobile,
  issueOtp,
  checkOtp,
  markPhoneVerifiedExternal,
} = require('../utils/otpStore');

async function dispatchOtpViaProvider(phone, otp) {
  const provider = (process.env.OTP_PROVIDER || 'dev').toLowerCase().trim();

  if (provider === 'msg91') {
    const authKey = process.env.MSG91_AUTH_KEY;
    const templateId = process.env.MSG91_TEMPLATE_ID;
    if (!authKey || !templateId) {
      throw new Error('MSG91_AUTH_KEY and MSG91_TEMPLATE_ID must be configured for msg91 provider.');
    }
    const resp = await fetch('https://control.msg91.com/api/v5/otp', {
      method: 'POST',
      headers: {
        authkey: authKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        template_id: templateId,
        mobile: `91${phone}`,
        otp,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!resp.ok) {
      throw new Error(`MSG91 gateway error (${resp.status})`);
    }
    return { provider: 'msg91', deliveredToDevice: true };
  }

  if (provider === '2factor') {
    const apiKey = process.env.TWOFACTOR_API_KEY;
    if (!apiKey) {
      throw new Error('TWOFACTOR_API_KEY must be configured for 2factor provider.');
    }
    const resp = await fetch(
      `https://2factor.in/API/V1/${encodeURIComponent(apiKey)}/SMS/+91${phone}/${otp}`,
      { signal: AbortSignal.timeout(8000) }
    );
    if (!resp.ok) {
      throw new Error(`2Factor gateway error (${resp.status})`);
    }
    return { provider: '2factor', deliveredToDevice: true };
  }

  // Default free local/staging sandbox provider
  if (process.env.NODE_ENV !== 'test') {
    console.log(`[LunchMate OTP] +91 ${phone} -> ${otp} (valid for 5 mins)`);
  }
  return { provider: 'dev', deliveredToDevice: false };
}

/**
 * POST /api/auth/send-otp
 * Generates and dispatches a 6-digit OTP to a valid 10-digit Indian mobile number.
 */
exports.sendOtp = async (req, res) => {
  try {
    const cleanPhone = normalizeIndianPhone(req.body?.phone);
    if (!isValidIndianMobile(cleanPhone)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid 10-digit Indian mobile number starting with 6–9.',
      });
    }

    const issued = await issueOtp(cleanPhone);
    if (!issued.ok) {
      return res.status(issued.status).json({
        success: false,
        message: issued.error,
        retryAfterSeconds: issued.retryAfterSeconds,
      });
    }

    const dispatchResult = await dispatchOtpViaProvider(cleanPhone, issued.otp);
    const isDevExposureAllowed =
      process.env.NODE_ENV !== 'production' && dispatchResult.provider === 'dev';

    return res.status(200).json({
      success: true,
      message: dispatchResult.deliveredToDevice
        ? `OTP sent to +91 ${cleanPhone}`
        : `Sandbox OTP generated for +91 ${cleanPhone}`,
      provider: dispatchResult.provider,
      expiresInSeconds: issued.expiresInSeconds,
      cooldownSeconds: issued.cooldownSeconds,
      ...(isDevExposureAllowed ? { devOtp: issued.otp } : {}),
    });
  } catch (err) {
    console.error('Error sending OTP:', err);
    return res.status(500).json({
      success: false,
      message: err.message || 'Failed to send OTP. Please try again.',
    });
  }
};

/**
 * POST /api/auth/verify-otp
 * Verifies the 6-digit OTP and returns a signed verification token.
 */
exports.verifyOtp = async (req, res) => {
  try {
    const cleanPhone = normalizeIndianPhone(req.body?.phone);
    const otp = String(req.body?.otp || '').trim();

    if (!isValidIndianMobile(cleanPhone)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid 10-digit Indian mobile number.',
      });
    }
    if (!/^\d{6}$/.test(otp)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter the exact 6-digit numeric OTP.',
      });
    }

    const result = await checkOtp(cleanPhone, otp, process.env.OTP_PROVIDER || 'dev');
    if (!result.ok) {
      return res.status(result.status).json({
        success: false,
        verified: false,
        attemptsLeft: result.attemptsLeft,
        message: result.error,
      });
    }

    return res.status(200).json({
      success: true,
      verified: true,
      verifiedPhone: result.verifiedPhone,
      verificationToken: result.verificationToken,
      message: `Mobile +91 ${result.verifiedPhone} verified successfully.`,
    });
  } catch (err) {
    console.error('Error verifying OTP:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to verify OTP.',
    });
  }
};

/**
 * POST /api/auth/verify-phone-email
 * Securely fetches Phone.Email's hosted verification JSON URL server-side (SSRF-guarded)
 * and confirms the verified SMS phone number matches the user's signup phone.
 */
exports.verifyPhoneEmail = async (req, res) => {
  try {
    const { user_json_url: rawUrl, expectedPhone } = req.body || {};
    if (!rawUrl || typeof rawUrl !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Missing Phone.Email verification URL.',
      });
    }

    let parsedUrl;
    try {
      parsedUrl = new URL(rawUrl);
    } catch (_) {
      return res.status(400).json({
        success: false,
        message: 'Invalid verification URL format.',
      });
    }

    // Strict SSRF whitelist: only Phone.Email's HTTPS JSON endpoint is permitted
    if (parsedUrl.protocol !== 'https:' || parsedUrl.hostname !== 'user.phone.email') {
      return res.status(400).json({
        success: false,
        message: 'Untrusted Phone.Email verification host.',
      });
    }

    const upstream = await fetch(parsedUrl.toString(), {
      method: 'GET',
      signal: AbortSignal.timeout(8000),
    });
    if (!upstream.ok) {
      return res.status(502).json({
        success: false,
        message: 'Unable to validate Phone.Email token upstream.',
      });
    }

    const data = await upstream.json();
    const verifiedPhone = normalizeIndianPhone(data?.user_phone_number);
    if (!isValidIndianMobile(verifiedPhone)) {
      return res.status(400).json({
        success: false,
        message: 'Phone.Email did not return a valid 10-digit Indian mobile number.',
      });
    }

    if (expectedPhone) {
      const cleanedExpected = normalizeIndianPhone(expectedPhone);
      if (cleanedExpected && cleanedExpected !== verifiedPhone) {
        return res.status(400).json({
          success: false,
          message: `Verified number (+91 ${verifiedPhone}) does not match signup number (+91 ${cleanedExpected}).`,
        });
      }
    }

    const verified = await markPhoneVerifiedExternal(verifiedPhone, 'phone.email');
    return res.status(200).json({
      success: true,
      verified: true,
      verifiedPhone: verified.verifiedPhone,
      verificationToken: verified.verificationToken,
      provider: 'phone.email',
      message: `SMS verification confirmed for +91 ${verified.verifiedPhone}.`,
    });
  } catch (err) {
    console.error('Error verifying Phone.Email payload:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to verify SMS confirmation from Phone.Email.',
    });
  }
};
