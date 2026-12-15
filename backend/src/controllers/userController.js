const { prisma, isDatabaseUnavailableError } = require('../utils/prisma');
const { generateCustomId } = require('../utils/generateCustomId');
const { normalizeIndianPhone, isValidIndianMobile } = require('../utils/otpStore');

const ALLOWED_PUBLIC_ROLES = new Set(['PARENT', 'DRIVER']);

function parseFiniteCoord(val) {
  if (val === null || val === undefined || val === '') return undefined;
  const num = Number(val);
  return Number.isFinite(num) ? num : undefined;
}

function serializeParentSubscription(sub) {
  if (!sub) return null;
  const remainingDays = Math.max(0, Number(sub.pass_remaining_days) || 0);
  const isPaid = Boolean(sub.is_subscription_paid) && sub.subscription_status === 'ACTIVE' && remainingDays > 0;
  const homeLat = parseFiniteCoord(sub.home_lat);
  const homeLng = parseFiniteCoord(sub.home_lng);
  const schoolLat = parseFiniteCoord(sub.school_lat);
  const schoolLng = parseFiniteCoord(sub.school_lng);
  const resolvedTrialDay = Number(sub.trial_day || sub.driver_trial_day) || 0;
  return {
    id: sub.id,
    userId: sub.user_id,
    parentPhone: sub.parent_phone,
    studentName: sub.student_name || '',
    studentDob: sub.student_dob || '',
    studentClass: sub.class_dept || '',
    classDept: sub.class_dept || '',
    schoolName: sub.school_name || '',
    schoolDistrict: sub.school_district || '',
    schoolLat: schoolLat ?? null,
    schoolLng: schoolLng ?? null,
    schoolCoordinates: schoolLat !== undefined && schoolLng !== undefined ? { lat: schoolLat, lng: schoolLng } : null,
    schoolMapsLink: sub.school_maps_link || '',
    deliveryAddress: sub.delivery_address || '',
    homeLat: homeLat ?? null,
    homeLng: homeLng ?? null,
    homeCoordinates: homeLat !== undefined && homeLng !== undefined ? { lat: homeLat, lng: homeLng } : null,
    isPermanentGpsVerified: Boolean(sub.is_gps_verified),
    isGpsVerified: Boolean(sub.is_gps_verified),
    lunchTime: sub.lunch_time || '12:30 PM',
    distanceKm: Number(sub.distance_km) || 3.0,
    selectedPlanId: sub.selected_plan_id || null,
    subscriptionPlan: sub.subscription_plan || null,
    planDays: Number(sub.plan_days) || 0,
    dailyRate: Number(sub.daily_rate) || 0,
    subscriptionStatus: sub.subscription_status || 'INACTIVE',
    isSubscriptionPaid: isPaid,
    passRemainingDays: remainingDays,
    walletBalance: Math.max(0, Number(sub.wallet_balance) || 0),
    escrowLockedAmount: Math.max(0, Number(sub.escrow_locked_amount) || 0),
    hasUsedTrial: Boolean(sub.has_used_trial),
    termsAccepted: Boolean(sub.terms_accepted),
    assignedDriverId: sub.assigned_driver_id || null,
    backupDriverId: sub.backup_driver_id || null,
    mainDriver: sub.mainDriver || null,
    floaterDriver: sub.floaterDriver || null,
    trialDay: resolvedTrialDay,
    driverTrialDay: resolvedTrialDay,
    driverTrialStatus: sub.driver_trial_status || 'NONE',
    pendingTxnId: sub.pending_txn_id || null,
    lastPaidTxnId: sub.last_paid_txn_id || null,
    lastUtrNumber: sub.last_utr_number || null,
    subscriptionPaidAt: sub.subscription_paid_at ? new Date(sub.subscription_paid_at).toISOString() : null,
  };
}

function serializeTransaction(txn) {
  if (!txn) return null;
  return {
    txnId: txn.transaction_id,
    orderRef: txn.order_ref || null,
    type: txn.type,
    gateway: txn.gateway || 'YOUPI',
    planId: txn.plan_id || null,
    planName: txn.plan_name || null,
    days: txn.plan_days || null,
    dailyRate: txn.daily_rate || null,
    distanceKm: txn.distance_km ?? null,
    grossAmount: txn.gross_amount ?? txn.amount,
    walletUsed: txn.wallet_used || 0,
    amount: txn.amount,
    currency: txn.currency || 'INR',
    status: txn.status,
    paid: txn.status === 'VERIFIED_ESCROW_LOCKED',
    utrNumber: txn.utr_number || null,
    vpa: txn.upi_vpa || null,
    upiIntentString: txn.upi_intent || null,
    studentName: txn.student_name || null,
    expiresAt: txn.expires_at ? new Date(txn.expires_at).toISOString() : null,
    verifiedAt: txn.verified_at ? new Date(txn.verified_at).toISOString() : null,
    createdAt: txn.timestamp ? new Date(txn.timestamp).toISOString() : new Date().toISOString(),
  };
}

/**
 * Ensures a Parent User and ParentSubscription row exist inside PostgreSQL without overwriting
 * an existing paid subscription, remaining pass days, or escrow wallet balance.
 */
async function ensureParentInDb(tx, profileData = {}) {
  const cleanPhone = normalizeIndianPhone(profileData.parentPhone || profileData.phone);
  if (!isValidIndianMobile(cleanPhone)) {
    const err = new Error('Please provide a valid 10-digit Indian mobile number.');
    err.statusCode = 400;
    throw err;
  }

  let user = await tx.user.findUnique({ where: { phone: cleanPhone } });
  if (!user) {
    const customId = await generateCustomId('PARENT', tx);
    user = await tx.user.create({
      data: {
        id: customId,
        role: 'PARENT',
        name: String(profileData.parentName || profileData.name || 'LunchMate Parent').trim().slice(0, 120),
        phone: cleanPhone,
      },
    });
  } else if (profileData.parentName && String(profileData.parentName).trim()) {
    user = await tx.user.update({
      where: { id: user.id },
      data: { name: String(profileData.parentName).trim().slice(0, 120) },
    });
  }

  const distanceNum = Number(profileData.distanceKm);
  const safeDistance = Number.isFinite(distanceNum) && distanceNum >= 0.5 ? Number(distanceNum.toFixed(1)) : undefined;

  const homeLat = parseFiniteCoord(profileData.homeLat ?? profileData.homeCoordinates?.lat ?? profileData.addressDetails?.coordinates?.lat);
  const homeLng = parseFiniteCoord(profileData.homeLng ?? profileData.homeCoordinates?.lng ?? profileData.addressDetails?.coordinates?.lng);
  const schoolLat = parseFiniteCoord(profileData.schoolLat ?? profileData.schoolCoordinates?.lat);
  const schoolLng = parseFiniteCoord(profileData.schoolLng ?? profileData.schoolCoordinates?.lng);
  const classDept = (profileData.classDept || profileData.studentClass || '').trim().slice(0, 60);
  const studentDob = (profileData.studentDob || '').trim().slice(0, 30);
  const deliveryAddress = (profileData.deliveryAddress || '').trim().slice(0, 400);
  const schoolMapsLink = (profileData.schoolMapsLink || '').trim().slice(0, 500);
  const gpsVerifiedInput = profileData.isGpsVerified ?? profileData.isPermanentGpsVerified;
  const trialDayNum = Number(profileData.trialDay ?? profileData.driverTrialDay);
  const safeTrialDay = Number.isFinite(trialDayNum) && trialDayNum >= 0 ? Math.floor(trialDayNum) : undefined;
  const assignedDriverId = profileData.assignedDriverId ? String(profileData.assignedDriverId).trim().slice(0, 60) : undefined;

  let sub = await tx.parentSubscription.findUnique({ where: { user_id: user.id } });
  if (!sub) {
    sub = await tx.parentSubscription.create({
      data: {
        user_id: user.id,
        parent_phone: cleanPhone,
        student_name: profileData.studentName ? String(profileData.studentName).trim().slice(0, 120) : null,
        student_dob: studentDob || null,
        class_dept: classDept || null,
        school_name: profileData.schoolName ? String(profileData.schoolName).trim().slice(0, 200) : null,
        school_district: profileData.schoolDistrict ? String(profileData.schoolDistrict).trim().slice(0, 80) : null,
        school_lat: schoolLat ?? null,
        school_lng: schoolLng ?? null,
        school_maps_link: schoolMapsLink || null,
        delivery_address: deliveryAddress || null,
        home_lat: homeLat ?? null,
        home_lng: homeLng ?? null,
        is_gps_verified: Boolean(gpsVerifiedInput),
        lunch_time: profileData.lunchTime ? String(profileData.lunchTime).trim().slice(0, 30) : '12:30 PM',
        distance_km: safeDistance ?? 3.0,
        assigned_driver_id: assignedDriverId || null,
        trial_day: safeTrialDay ?? 0,
        driver_trial_day: safeTrialDay ?? 0,
        subscription_status: 'INACTIVE',
        is_subscription_paid: false,
        pass_remaining_days: 0,
        wallet_balance: 0,
        escrow_locked_amount: 0,
      },
    });
  } else {
    const patch = {};
    if (profileData.studentName && String(profileData.studentName).trim()) {
      patch.student_name = String(profileData.studentName).trim().slice(0, 120);
    }
    if (studentDob) patch.student_dob = studentDob;
    if (classDept) patch.class_dept = classDept;
    if (profileData.schoolName && String(profileData.schoolName).trim()) {
      patch.school_name = String(profileData.schoolName).trim().slice(0, 200);
    }
    if (profileData.schoolDistrict && String(profileData.schoolDistrict).trim()) {
      patch.school_district = String(profileData.schoolDistrict).trim().slice(0, 80);
    }
    if (schoolLat !== undefined) patch.school_lat = schoolLat;
    if (schoolLng !== undefined) patch.school_lng = schoolLng;
    if (schoolMapsLink) patch.school_maps_link = schoolMapsLink;
    if (deliveryAddress) patch.delivery_address = deliveryAddress;
    if (homeLat !== undefined) patch.home_lat = homeLat;
    if (homeLng !== undefined) patch.home_lng = homeLng;
    if (typeof gpsVerifiedInput === 'boolean') patch.is_gps_verified = gpsVerifiedInput;
    if (profileData.lunchTime && String(profileData.lunchTime).trim()) {
      patch.lunch_time = String(profileData.lunchTime).trim().slice(0, 30);
    }
    if (safeDistance !== undefined) {
      patch.distance_km = safeDistance;
    }
    if (safeTrialDay !== undefined) {
      patch.trial_day = safeTrialDay;
      patch.driver_trial_day = safeTrialDay;
    }
    if (assignedDriverId) {
      patch.assigned_driver_id = assignedDriverId;
    }
    if (Object.keys(patch).length > 0) {
      sub = await tx.parentSubscription.update({
        where: { id: sub.id },
        data: patch,
      });
    }
  }

  return { user, sub };
}

/**
 * POST /api/users/register
 */
exports.registerTestUser = async (req, res) => {
  try {
    const rawName = String(req.body?.name || '').trim();
    const cleanPhone = normalizeIndianPhone(req.body?.phone);
    const normalizedRole = String(req.body?.role || '').toUpperCase().trim();

    if (!rawName || rawName.length < 2) {
      return res.status(400).json({ success: false, error: 'Name must be at least 2 characters.' });
    }
    if (!isValidIndianMobile(cleanPhone)) {
      return res.status(400).json({ success: false, error: 'Invalid 10-digit Indian mobile number.' });
    }
    if (!ALLOWED_PUBLIC_ROLES.has(normalizedRole)) {
      return res.status(400).json({ success: false, error: 'Role must be PARENT or DRIVER.' });
    }

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({ where: { phone: cleanPhone } });
      if (existing) {
        return { conflict: true, user: existing };
      }
      const customId = await generateCustomId(normalizedRole, tx);
      const created = await tx.user.create({
        data: {
          id: customId,
          name: rawName.slice(0, 120),
          phone: cleanPhone,
          role: normalizedRole,
        },
      });
      if (normalizedRole === 'PARENT') {
        await tx.parentSubscription.create({
          data: {
            user_id: created.id,
            parent_phone: cleanPhone,
            subscription_status: 'INACTIVE',
            is_subscription_paid: false,
          },
        });
      }
      return { conflict: false, user: created };
    });

    if (result.conflict) {
      return res.status(409).json({
        success: false,
        error: 'An account with this mobile number already exists.',
        user: result.user,
      });
    }

    return res.status(201).json({
      success: true,
      message: 'Success! User saved to PostgreSQL.',
      user: result.user,
    });
  } catch (error) {
    console.error('Database Error in registerTestUser:', error);
    if (isDatabaseUnavailableError(error)) {
      return res.status(503).json({ success: false, code: 'DB_UNAVAILABLE', error: 'Database temporarily unavailable.' });
    }
    return res.status(500).json({ success: false, error: 'Failed to create user in database.' });
  }
};

/**
 * POST /api/users/sync-parent
 * Upserts Parent User + ParentSubscription profile and returns authoritative DB payment/wallet state.
 */
exports.syncParentProfile = async (req, res) => {
  try {
    const cleanPhone = normalizeIndianPhone(req.user?.phone || req.body?.parentPhone || req.body?.phone);
    if (!isValidIndianMobile(cleanPhone)) {
      return res.status(400).json({
        success: false,
        message: 'Valid 10-digit Indian mobile number is required to sync parent account.',
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      const { user, sub } = await ensureParentInDb(tx, {
        ...req.body,
        parentPhone: cleanPhone,
      });

      const now = new Date();
      await tx.transaction.updateMany({
        where: {
          user_id: user.id,
          status: 'PENDING_UPI_PAYMENT',
          expires_at: { lt: now },
        },
        data: { status: 'EXPIRED' },
      });

      let currentSub = sub;
      if (currentSub.pending_txn_id) {
        const pendingTxn = await tx.transaction.findUnique({
          where: { transaction_id: currentSub.pending_txn_id },
        });
        if (!pendingTxn || pendingTxn.status !== 'PENDING_UPI_PAYMENT') {
          currentSub = await tx.parentSubscription.update({
            where: { id: currentSub.id },
            data: {
              pending_txn_id: null,
              ...(!currentSub.is_subscription_paid
                ? { subscription_status: currentSub.pass_remaining_days > 0 ? 'EXPIRED' : 'INACTIVE' }
                : {}),
            },
          });
        }
      }

      const transactions = await tx.transaction.findMany({
        where: { user_id: user.id },
        orderBy: { timestamp: 'desc' },
        take: 25,
      });

      const pendingTxn = transactions.find((t) => t.status === 'PENDING_UPI_PAYMENT') || null;
      return { user, sub: currentSub, pendingTxn, transactions };
    });

    const driverMap = await loadDriverSummariesMap(
      [result.sub?.assigned_driver_id, result.sub?.backup_driver_id],
      prisma
    );
    const formattedSub = serializeParentSubscription({
      ...result.sub,
      mainDriver: result.sub?.assigned_driver_id ? driverMap.get(result.sub.assigned_driver_id) || null : null,
      floaterDriver: result.sub?.backup_driver_id ? driverMap.get(result.sub.backup_driver_id) || null : null,
    });
    return res.status(200).json({
      success: true,
      dbSynced: true,
      user: {
        id: result.user.id,
        name: result.user.name,
        phone: result.user.phone,
        role: result.user.role,
      },
      isPaid: formattedSub.isSubscriptionPaid,
      subscriptionStatus: formattedSub.subscriptionStatus,
      subscription: formattedSub,
      pendingCharge: serializeTransaction(result.pendingTxn),
      transactions: result.transactions.map(serializeTransaction),
    });
  } catch (error) {
    console.error('Error syncing parent profile:', error);
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    if (isDatabaseUnavailableError(error)) {
      return res.status(503).json({
        success: false,
        code: 'DB_UNAVAILABLE',
        message: 'PostgreSQL database is currently unreachable. Please check database connectivity.',
      });
    }
    return res.status(500).json({
      success: false,
      message: 'Failed to sync parent account with database.',
    });
  }
};

async function loadDriverSummariesMap(driverIds, db = prisma) {
  const uniqueIds = Array.from(new Set((driverIds || []).filter(Boolean)));
  const map = new Map();
  if (uniqueIds.length === 0 || !db?.driverDetails?.findMany) return map;
  const rows = await db.driverDetails.findMany({
    where: { driver_id: { in: uniqueIds } },
    include: { user: { select: { id: true, name: true, phone: true } } },
  });
  let ratingMap = new Map();
  if (db?.driverRating?.groupBy) {
    try {
      const grouped = await db.driverRating.groupBy({
        by: ['driver_id'],
        where: { driver_id: { in: uniqueIds } },
        _avg: { stars: true },
        _count: { stars: true },
      });
      grouped.forEach((g) => {
        ratingMap.set(g.driver_id, {
          rating: Number((g._avg?.stars || 4.8).toFixed(1)),
          ratingCount: g._count?.stars || 0,
        });
      });
    } catch {
      // ignore if mocked prisma doesn't implement groupBy
    }
  }
  rows.forEach((d) => {
    const r = ratingMap.get(d.driver_id) || {
      rating: Number(d.rating_avg || 5.0),
      ratingCount: Number(d.rating_count || 0),
    };
    map.set(d.driver_id, {
      id: d.driver_id,
      name: d.user?.name || 'Verified Rider',
      phone: d.user?.phone || '',
      vehicleModel: d.vehicle_model || 'Two-Wheeler',
      licenseNumber: d.license_number || '',
      area: d.area || '',
      kycStatus: d.approval_status || 'VERIFIED',
      isOnline: Boolean(d.is_online),
      rating: r.rating,
      ratingCount: r.ratingCount,
    });
  });
  return map;
}

exports.ensureParentInDb = ensureParentInDb;
exports.serializeParentSubscription = serializeParentSubscription;
exports.serializeTransaction = serializeTransaction;
exports.loadDriverSummariesMap = loadDriverSummariesMap;
