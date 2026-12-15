const {
  normalizeIndianPhone,
  isValidIndianMobile,
  issueOtp,
  checkOtp,
  markPhoneVerifiedExternal,
  verifyVerificationToken,
} = require('../utils/otpStore');
const { prisma, isDatabaseUnavailableError } = require('../utils/prisma');
const { generateCustomId } = require('../utils/generateCustomId');
const { hashPassword, verifyPassword, issueAuthJwt } = require('../utils/security');
const { serializeParentSubscription, serializeTransaction } = require('./userController');

const ALLOWED_SIGNUP_ROLES = new Set(['PARENT', 'DRIVER']);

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

  if (process.env.NODE_ENV !== 'test') {
    console.log(`[LunchMate OTP] +91 ${phone} -> ${otp} (valid for 5 mins)`);
  }
  return { provider: 'dev', deliveredToDevice: false };
}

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
      message: 'Failed to send OTP. Please try again.',
    });
  }
};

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

    if (parsedUrl.protocol !== 'https:' || parsedUrl.hostname !== 'user.phone.email') {
      return res.status(400).json({
        success: false,
        message: 'Untrusted Phone.Email verification host.',
      });
    }

    const upstream = await fetch(parsedUrl.toString(), {
      method: 'GET',
      redirect: 'error',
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

    if (expectedPhone !== undefined && expectedPhone !== null && String(expectedPhone).trim() !== '') {
      const cleanedExpected = normalizeIndianPhone(expectedPhone);
      if (!isValidIndianMobile(cleanedExpected) || cleanedExpected !== verifiedPhone) {
        return res.status(400).json({
          success: false,
          message: `Verified number (+91 ${verifiedPhone}) does not match signup number.`,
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

/**
 * POST /api/auth/register
 * Requires verified OTP token, hashes password with scrypt, blocks public ADMIN creation, and issues JWT.
 */
exports.register = async (req, res) => {
  try {
    const rawName = String(req.body?.name || '').trim();
    const cleanPhone = normalizeIndianPhone(req.body?.phone);
    const password = String(req.body?.password || '');
    const normalizedRole = String(req.body?.role || 'PARENT').toUpperCase().trim();
    const otpVerificationToken = req.body?.otpVerificationToken || req.body?.verificationToken;

    if (!rawName || rawName.length < 2) {
      return res.status(400).json({ success: false, message: 'Full name must be at least 2 characters.' });
    }
    if (!isValidIndianMobile(cleanPhone)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid 10-digit Indian mobile number.' });
    }
    if (!ALLOWED_SIGNUP_ROLES.has(normalizedRole)) {
      return res.status(400).json({
        success: false,
        message: 'Public registration is restricted to PARENT or DRIVER accounts.',
      });
    }
    if (password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
    }

    const tokenCheck = verifyVerificationToken(otpVerificationToken, cleanPhone);
    if (!tokenCheck.valid) {
      return res.status(401).json({
        success: false,
        message: tokenCheck.reason || 'Valid OTP verification token is required before registration.',
      });
    }

    const passwordHash = hashPassword(password);
    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({ where: { phone: cleanPhone } });
      if (existing) {
        return { conflict: true };
      }

      const customId = await generateCustomId(normalizedRole, tx);
      const user = await tx.user.create({
        data: {
          id: customId,
          role: normalizedRole,
          name: rawName.slice(0, 120),
          phone: cleanPhone,
          password_hash: passwordHash,
        },
      });

      let subscription = null;
      let driverDetails = null;
      if (normalizedRole === 'PARENT') {
        const distNum = Number(req.body?.distanceKm);
        const hLat = Number(req.body?.homeLat ?? req.body?.homeCoordinates?.lat);
        const hLng = Number(req.body?.homeLng ?? req.body?.homeCoordinates?.lng);
        const sLat = Number(req.body?.schoolLat ?? req.body?.schoolCoordinates?.lat);
        const sLng = Number(req.body?.schoolLng ?? req.body?.schoolCoordinates?.lng);
        subscription = await tx.parentSubscription.create({
          data: {
            user_id: user.id,
            parent_phone: cleanPhone,
            student_name: req.body?.studentName ? String(req.body.studentName).trim().slice(0, 120) : null,
            student_dob: req.body?.studentDob ? String(req.body.studentDob).trim().slice(0, 30) : null,
            class_dept: (req.body?.classDept || req.body?.studentClass)
              ? String(req.body.classDept || req.body.studentClass).trim().slice(0, 60)
              : null,
            school_name: req.body?.schoolName ? String(req.body.schoolName).trim().slice(0, 200) : null,
            school_district: req.body?.schoolDistrict ? String(req.body.schoolDistrict).trim().slice(0, 80) : null,
            school_lat: Number.isFinite(sLat) ? sLat : null,
            school_lng: Number.isFinite(sLng) ? sLng : null,
            school_maps_link: req.body?.schoolMapsLink ? String(req.body.schoolMapsLink).trim().slice(0, 500) : null,
            delivery_address: req.body?.deliveryAddress ? String(req.body.deliveryAddress).trim().slice(0, 400) : null,
            home_lat: Number.isFinite(hLat) ? hLat : null,
            home_lng: Number.isFinite(hLng) ? hLng : null,
            is_gps_verified: Boolean(req.body?.isGpsVerified ?? req.body?.isPermanentGpsVerified),
            lunch_time: req.body?.lunchTime ? String(req.body.lunchTime).trim().slice(0, 30) : '12:30 PM',
            distance_km: Number.isFinite(distNum) && distNum >= 0.5 ? Number(distNum.toFixed(1)) : 3.0,
            subscription_status: 'INACTIVE',
            is_subscription_paid: false,
          },
        });
      } else if (normalizedRole === 'DRIVER') {
        driverDetails = await tx.driverDetails.create({
          data: {
            driver_id: user.id,
            vehicle_model: req.body?.vehicleModel ? String(req.body.vehicleModel).trim().slice(0, 120) : null,
            license_number: req.body?.licenseNumber ? String(req.body.licenseNumber).trim().slice(0, 60) : null,
            approval_status: 'PENDING',
          },
        });
      }

      let siblingMatched = false;
      const cleanSiblingPhone = normalizeIndianPhone(req.body?.siblingParentPhone);
      if (normalizedRole === 'PARENT' && isValidIndianMobile(cleanSiblingPhone) && cleanSiblingPhone !== cleanPhone) {
        const siblingSub = await tx.parentSubscription.findUnique({
          where: { parent_phone: cleanSiblingPhone },
        });
        const newSchool = String(req.body?.schoolName || '').trim().toLowerCase();
        const sibSchool = String(siblingSub?.school_name || '').trim().toLowerCase();
        if (siblingSub && newSchool && sibSchool === newSchool) {
          siblingMatched = true;
          const driverIdsToNotify = [siblingSub.assigned_driver_id, siblingSub.backup_driver_id].filter(Boolean);
          for (const drvId of driverIdsToNotify) {
            if (tx.notification?.create) {
              await tx.notification.create({
                data: {
                  user_id: drvId,
                  type: 'SIBLING_ROUTE_REQUEST',
                  title: 'Same-Family Sibling Route Request!',
                  message: `Sibling ${req.body?.studentName || 'Student'} enrolled at ${siblingSub.school_name} (same family as +91 ${cleanSiblingPhone}). Check Route Dashboard to accept as Main/Floater.`,
                  action_hash: '#home',
                },
              });
            }
          }
        }
      }

      return { conflict: false, user, subscription, driverDetails, siblingMatched };
    });

    if (result.conflict) {
      return res.status(409).json({
        success: false,
        message: 'An account with this mobile number already exists. Please sign in instead.',
      });
    }

    const token = issueAuthJwt(result.user);
    return res.status(201).json({
      success: true,
      token,
      user: {
        id: result.user.id,
        name: result.user.name,
        phone: result.user.phone,
        role: result.user.role,
      },
      subscription: serializeParentSubscription(result.subscription),
      driverDetails: result.driverDetails,
    });
  } catch (err) {
    console.error('Error registering user:', err);
    if (isDatabaseUnavailableError(err)) {
      return res.status(503).json({ success: false, code: 'DB_UNAVAILABLE', message: 'Database unavailable.' });
    }
    return res.status(500).json({ success: false, message: 'Registration failed.' });
  }
};

/**
 * POST /api/auth/login
 */
exports.login = async (req, res) => {
  try {
    const rawIdentifier = String(req.body?.identifier || req.body?.email || req.body?.phone || '').trim();
    const isEmailLogin = rawIdentifier.includes('@');
    const cleanEmail = isEmailLogin ? rawIdentifier.toLowerCase() : '';
    const cleanPhone = isEmailLogin ? '' : normalizeIndianPhone(rawIdentifier);
    const password = String(req.body?.password || '');
    const requestedRole = req.body?.role ? String(req.body.role).toUpperCase().trim() : '';

    if (isEmailLogin) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || !password) {
        return res.status(400).json({
          success: false,
          message: 'Valid email and password are required.',
        });
      }
    } else if (!isValidIndianMobile(cleanPhone) || !password) {
      return res.status(400).json({
        success: false,
        message: 'Valid 10-digit mobile number and password are required.',
      });
    }

    const user = isEmailLogin
      ? await prisma.user.findUnique({ where: { email: cleanEmail } })
      : await prisma.user.findUnique({ where: { phone: cleanPhone } });
    if (!user || !user.password_hash || !verifyPassword(password, user.password_hash)) {
      return res.status(401).json({
        success: false,
        message: isEmailLogin ? 'Invalid email or password.' : 'Invalid mobile number or password.',
      });
    }

    if (requestedRole && requestedRole !== user.role) {
      return res.status(403).json({
        success: false,
        message: `Account belongs to ${user.role} portal, not ${requestedRole}.`,
      });
    }

    let subscription = null;
    let driverDetails = null;
    let transactions = [];
    let pendingCharge = null;

    if (user.role === 'PARENT') {
      subscription = await prisma.parentSubscription.findUnique({ where: { user_id: user.id } });
      transactions = await prisma.transaction.findMany({
        where: { user_id: user.id },
        orderBy: { timestamp: 'desc' },
        take: 25,
      });
      pendingCharge = transactions.find((t) => t.status === 'PENDING_UPI_PAYMENT') || null;
    } else if (user.role === 'DRIVER') {
      driverDetails = await prisma.driverDetails.findUnique({ where: { driver_id: user.id } });
    }

    const token = issueAuthJwt(user);
    return res.status(200).json({
      success: true,
      token,
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        role: user.role,
      },
      subscription: serializeParentSubscription(subscription),
      driverDetails,
      pendingCharge: serializeTransaction(pendingCharge),
      transactions: transactions.map(serializeTransaction),
    });
  } catch (err) {
    console.error('Error logging in:', err);
    if (isDatabaseUnavailableError(err)) {
      return res.status(503).json({ success: false, code: 'DB_UNAVAILABLE', message: 'Database unavailable.' });
    }
    return res.status(500).json({ success: false, message: 'Login failed.' });
  }
};

/**
 * GET /api/auth/me (Authenticated)
 */
exports.me = async (req, res) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) {
      return res.status(404).json({ success: false, message: 'User account not found.' });
    }

    let subscription = null;
    let driverDetails = null;
    let transactions = [];
    let pendingCharge = null;

    if (user.role === 'PARENT') {
      subscription = await prisma.parentSubscription.findUnique({ where: { user_id: user.id } });
      transactions = await prisma.transaction.findMany({
        where: { user_id: user.id },
        orderBy: { timestamp: 'desc' },
        take: 25,
      });
      pendingCharge = transactions.find((t) => t.status === 'PENDING_UPI_PAYMENT') || null;
    } else if (user.role === 'DRIVER') {
      driverDetails = await prisma.driverDetails.findUnique({ where: { driver_id: user.id } });
    }

    let unreadNotifications = 0;
    if (prisma.notification?.count) {
      unreadNotifications = await prisma.notification.count({
        where: { user_id: user.id, read: false },
      });
    }

    return res.status(200).json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        role: user.role,
      },
      subscription: serializeParentSubscription(subscription),
      driverDetails,
      pendingCharge: serializeTransaction(pendingCharge),
      transactions: transactions.map(serializeTransaction),
      unreadNotifications,
    });
  } catch (err) {
    console.error('Error loading profile /me:', err);
    if (isDatabaseUnavailableError(err)) {
      return res.status(503).json({ success: false, code: 'DB_UNAVAILABLE', message: 'Database unavailable.' });
    }
    return res.status(500).json({ success: false, message: 'Failed to load user session.' });
  }
};
