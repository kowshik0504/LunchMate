const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { prisma, isDatabaseUnavailableError } = require('../utils/prisma');
const { loadDriverSummariesMap } = require('./userController');

const DRIVER_UPLOAD_DIR = path.resolve(__dirname, '../../uploads/drivers');
const ALLOWED_KYC_MIME = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/jpg']);
const ALLOWED_KYC_EXT = new Set(['.pdf', '.png', '.jpg', '.jpeg']);

function ensureDriverUploadDir() {
  if (!fs.existsSync(DRIVER_UPLOAD_DIR)) {
    fs.mkdirSync(DRIVER_UPLOAD_DIR, { recursive: true });
  }
}

const kycStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    try {
      ensureDriverUploadDir();
      cb(null, DRIVER_UPLOAD_DIR);
    } catch (err) {
      cb(err);
    }
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ALLOWED_KYC_EXT.has(ext) ? ext : '.bin';
    const driverId = String(req.user?.id || 'DRV').replace(/[^A-Za-z0-9_-]/g, '');
    const field = String(file.fieldname || 'doc').replace(/[^A-Za-z0-9_-]/g, '');
    const unique = `${driverId}_${field}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}${safeExt}`;
    cb(null, unique);
  },
});

const kycUpload = multer({
  storage: kycStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_KYC_MIME.has(file.mimetype) || !ALLOWED_KYC_EXT.has(ext)) {
      return cb(new Error('Only PDF, PNG, or JPG files up to 5MB are allowed for KYC documents.'));
    }
    return cb(null, true);
  },
}).fields([
  { name: 'aadhaar', maxCount: 1 },
  { name: 'pan', maxCount: 1 },
  { name: 'license', maxCount: 1 },
]);

exports.uploadKycMiddleware = (req, res, next) => {
  kycUpload(req, res, (err) => {
    if (err) {
      const msg =
        err.code === 'LIMIT_FILE_SIZE'
          ? 'KYC file size must be 5MB or less.'
          : err.message || 'Invalid KYC file upload.';
      return res.status(400).json({ success: false, message: msg });
    }
    return next();
  });
};

function serializeDriver(d) {
  if (!d) return null;
  return {
    driverId: d.driver_id,
    id: d.driver_id,
    name: d.user?.name || 'Driver',
    phone: d.user?.phone || '',
    vehicleModel: d.vehicle_model || '',
    vehicle: d.vehicle_model || 'Two-Wheeler EV',
    licenseNumber: d.license_number || '',
    area: d.area || 'Chennai',
    approvalStatus: d.approval_status,
    walletBalance: d.wallet_balance || 0,
    isOnline: Boolean(d.is_online),
    isAvailable: Boolean(d.is_available),
    isBackup: Boolean(d.is_backup),
    ratingAvg: Number(d.rating_avg) || 5.0,
    rating: Number(d.rating_avg) || 5.0,
    ratingCount: d.rating_count || 0,
    documents: {
      aadhaar: d.aadhaar_file_path || null,
      pan: d.pan_file_path || null,
      license: d.license_doc_path || null,
    },
  };
}

function getIstDateParts(date = new Date()) {
  const istMillis = date.getTime() + 330 * 60 * 1000;
  const ist = new Date(istMillis);
  const year = ist.getUTCFullYear();
  const month = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const day = String(ist.getUTCDate()).padStart(2, '0');
  return {
    dateStr: `${year}-${month}-${day}`,
    hour: ist.getUTCHours(),
    minute: ist.getUTCMinutes(),
  };
}

function getTomorrowIstDateStr(date = new Date()) {
  return getIstDateParts(new Date(date.getTime() + 24 * 60 * 60 * 1000)).dateStr;
}

function isLeaveWithinCutoff(startDateInput, now = new Date()) {
  const raw = String(startDateInput || '').trim();
  const startDate = new Date(startDateInput);
  if (Number.isNaN(startDate.getTime())) {
    return { allowed: false, reason: 'Invalid leave start date.' };
  }
  const todayIst = getIstDateParts(now);
  const tomorrowIstStr = getTomorrowIstDateStr(now);
  const startStr = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : getIstDateParts(startDate).dateStr;

  if (startStr <= todayIst.dateStr) {
    return {
      allowed: false,
      reason: 'Same-day or past-date leave is blocked. Apply at least 1 day ahead before 9:00 PM.',
    };
  }
  if (startStr === tomorrowIstStr && todayIst.hour >= 21) {
    return {
      allowed: false,
      reason: 'Previous-day 9:00 PM cutoff passed for tomorrow. Leave can be applied for upcoming days.',
    };
  }
  return { allowed: true };
}

// ─── DRIVERS & ADMIN KYC ──────────────────────────────────────────────────────────
exports.listDrivers = async (req, res) => {
  try {
    const drivers = await prisma.driverDetails.findMany({
      include: {
        user: {
          select: { id: true, name: true, phone: true, created_at: true },
        },
      },
      orderBy: { driver_id: 'asc' },
    });
    return res.status(200).json({
      success: true,
      drivers: drivers.map(serializeDriver),
    });
  } catch (err) {
    console.error('Error listing drivers:', err);
    return res.status(500).json({ success: false, message: 'Failed to load drivers.' });
  }
};

exports.submitDriverKyc = async (req, res) => {
  try {
    const files = req.files || {};
    const aadhaarFile = files.aadhaar?.[0]?.filename || null;
    const panFile = files.pan?.[0]?.filename || null;
    const licenseFile = files.license?.[0]?.filename || null;

    const vehicleModel = req.body?.vehicleModel
      ? String(req.body.vehicleModel).trim().slice(0, 120)
      : undefined;
    const licenseNumber = req.body?.licenseNumber
      ? String(req.body.licenseNumber).trim().slice(0, 60)
      : undefined;
    const area = req.body?.area ? String(req.body.area).trim().slice(0, 120) : undefined;

    const existing = await prisma.driverDetails.findUnique({
      where: { driver_id: req.user.id },
    });

    if (!existing && !aadhaarFile && !panFile && !licenseFile) {
      return res.status(400).json({
        success: false,
        message: 'Please attach at least one KYC document (Aadhaar, PAN, or Driving License).',
      });
    }

    const updateData = {
      approval_status: 'PENDING',
      is_online: false,
      ...(vehicleModel !== undefined ? { vehicle_model: vehicleModel } : {}),
      ...(licenseNumber !== undefined ? { license_number: licenseNumber } : {}),
      ...(area !== undefined ? { area } : {}),
      ...(aadhaarFile ? { aadhaar_file_path: aadhaarFile } : {}),
      ...(panFile ? { pan_file_path: panFile } : {}),
      ...(licenseFile ? { license_doc_path: licenseFile } : {}),
    };

    const driver = await prisma.driverDetails.upsert({
      where: { driver_id: req.user.id },
      update: updateData,
      create: {
        driver_id: req.user.id,
        vehicle_model: vehicleModel || null,
        license_number: licenseNumber || null,
        area: area || 'Chennai',
        approval_status: 'PENDING',
        is_online: false,
        aadhaar_file_path: aadhaarFile,
        pan_file_path: panFile,
        license_doc_path: licenseFile,
      },
      include: {
        user: { select: { id: true, name: true, phone: true, created_at: true } },
      },
    });

    return res.status(200).json({
      success: true,
      driver: serializeDriver(driver),
      message: 'KYC documents submitted and queued for Admin review.',
    });
  } catch (err) {
    console.error('Error submitting driver KYC:', err);
    return res.status(500).json({ success: false, message: 'Failed to submit KYC documents.' });
  }
};

exports.getDriverKycDoc = async (req, res) => {
  try {
    const rawName = String(req.params.filename || '').trim();
    const safeName = path.basename(rawName);
    if (!safeName || safeName !== rawName || !/^[A-Za-z0-9_.-]+$/.test(safeName)) {
      return res.status(400).json({ success: false, message: 'Invalid document filename.' });
    }

    const resolvedPath = path.resolve(DRIVER_UPLOAD_DIR, safeName);
    if (!resolvedPath.startsWith(DRIVER_UPLOAD_DIR + path.sep)) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    if (req.user.role === 'DRIVER') {
      const driver = await prisma.driverDetails.findUnique({ where: { driver_id: req.user.id } });
      const owned = [driver?.aadhaar_file_path, driver?.pan_file_path, driver?.license_doc_path]
        .filter(Boolean)
        .map((p) => path.basename(p));
      if (!owned.includes(safeName)) {
        return res.status(403).json({ success: false, message: 'You can only view your own KYC documents.' });
      }
    }

    if (!fs.existsSync(resolvedPath)) {
      return res.status(404).json({ success: false, message: 'KYC document file not found.' });
    }

    return res.sendFile(resolvedPath);
  } catch (err) {
    console.error('Error serving KYC doc:', err);
    return res.status(500).json({ success: false, message: 'Failed to retrieve KYC document.' });
  }
};

exports.updateDriverOnlineStatus = async (req, res) => {
  try {
    const wantOnline = Boolean(req.body?.isOnline);
    const existing = await prisma.driverDetails.findUnique({
      where: { driver_id: req.user.id },
      include: { user: { select: { id: true, name: true, phone: true } } },
    });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Driver profile not found.' });
    }
    if (wantOnline && String(existing.approval_status || '').toUpperCase() !== 'VERIFIED') {
      return res.status(403).json({
        success: false,
        message: 'Only KYC-verified drivers can go online.',
      });
    }

    const updated = await prisma.driverDetails.update({
      where: { driver_id: req.user.id },
      data: {
        is_online: wantOnline,
        is_available: wantOnline,
      },
      include: { user: { select: { id: true, name: true, phone: true } } },
    });

    return res.status(200).json({
      success: true,
      isOnline: Boolean(updated.is_online),
      driver: serializeDriver(updated),
    });
  } catch (err) {
    console.error('Error updating driver online status:', err);
    return res.status(500).json({ success: false, message: 'Failed to update driver status.' });
  }
};

function serializeRouteSubscription(sub) {
  if (!sub) return null;
  return {
    id: sub.id,
    parentId: sub.user_id,
    parentName: sub.user?.name || 'Parent',
    parentPhone: sub.parent_phone || sub.user?.phone || '',
    studentName: sub.student_name || 'Student',
    schoolName: sub.school_name || 'Partner School',
    schoolDistrict: sub.school_district || '',
    schoolMapsLink: sub.school_maps_link || '',
    schoolCoordinates:
      typeof sub.school_lat === 'number' && typeof sub.school_lng === 'number'
        ? { lat: sub.school_lat, lng: sub.school_lng }
        : null,
    homeCoordinates:
      typeof sub.home_lat === 'number' && typeof sub.home_lng === 'number'
        ? { lat: sub.home_lat, lng: sub.home_lng }
        : null,
    pickupAddress: sub.delivery_address || 'Verified Doorstep Pin',
    distanceKm: Number(sub.distance_km) || 3.0,
    lunchTime: sub.lunch_time || '12:30 PM',
    subscriptionPlan: sub.subscription_plan || `${sub.plan_days || 20}-Day LunchMate Pass`,
    dailyRate: Number(sub.daily_rate) || 42,
    status: sub.assigned_driver_id && sub.backup_driver_id
      ? 'ASSIGNED_BOTH'
      : sub.assigned_driver_id
        ? 'NEEDS_FLOATER'
        : 'WAITING_DRIVER',
    driverId: sub.assigned_driver_id || null,
    backupDriverId: sub.backup_driver_id || null,
    needsMain: !sub.assigned_driver_id,
    needsFloater: !sub.backup_driver_id,
    mainDriver: sub.mainDriver || null,
    floaterDriver: sub.floaterDriver || null,
    driverTrialDay: sub.driver_trial_day || 0,
    driverTrialStatus: sub.driver_trial_status || 'NONE',
    createdAt: sub.created_at ? new Date(sub.created_at).toISOString() : new Date().toISOString(),
  };
}

exports.listDriverRoutes = async (req, res) => {
  try {
    const subs = await prisma.parentSubscription.findMany({
      where: {
        is_subscription_paid: true,
        subscription_status: 'ACTIVE',
        OR: [
          { assigned_driver_id: null },
          { backup_driver_id: null },
        ],
      },
      include: {
        user: { select: { id: true, name: true, phone: true } },
      },
      orderBy: { created_at: 'desc' },
      take: 40,
    });

    const driverIds = subs.flatMap((s) => [s.assigned_driver_id, s.backup_driver_id]).filter(Boolean);
    const driverMap = await loadDriverSummariesMap(driverIds, prisma);

    return res.status(200).json({
      success: true,
      routes: subs.map((s) => serializeRouteSubscription({
        ...s,
        mainDriver: s.assigned_driver_id ? driverMap.get(s.assigned_driver_id) || null : null,
        floaterDriver: s.backup_driver_id ? driverMap.get(s.backup_driver_id) || null : null,
      })),
    });
  } catch (err) {
    console.error('Error listing driver routes:', err);
    return res.status(500).json({ success: false, message: 'Failed to load daily subscription routes.' });
  }
};

exports.acceptDriverRoute = async (req, res) => {
  try {
    const subscriptionId = String(req.params.subscriptionId || '').trim();
    const roleSlot = String(req.body?.roleSlot || 'MAIN').toUpperCase() === 'FLOATER' ? 'FLOATER' : 'MAIN';
    const outcome = await prisma.$transaction(async (tx) => {
      const driver = await tx.driverDetails.findUnique({
        where: { driver_id: req.user.id },
        include: { user: { select: { id: true, name: true, phone: true } } },
      });
      if (!driver || String(driver.approval_status || '').toUpperCase() !== 'VERIFIED') {
        return {
          ok: false,
          status: 403,
          message: 'Only KYC-verified drivers can accept daily parent routes.',
        };
      }

      const sub = await tx.parentSubscription.findUnique({
        where: { id: subscriptionId },
        include: { user: { select: { id: true, name: true, phone: true } } },
      });
      if (!sub) {
        return { ok: false, status: 404, message: 'Subscription route not found.' };
      }

      if (roleSlot === 'MAIN') {
        if (sub.backup_driver_id === req.user.id) {
          return {
            ok: false,
            status: 409,
            message: 'You are already confirmed as Backup Floater for this route. Another verified driver must take Main Driver.',
          };
        }
        if (sub.assigned_driver_id && sub.assigned_driver_id !== req.user.id) {
          return {
            ok: false,
            status: 409,
            message: 'Main Driver slot has already been accepted by another verified driver.',
          };
        }
      } else {
        if (sub.assigned_driver_id === req.user.id) {
          return {
            ok: false,
            status: 409,
            message: 'You are already the Main Driver for this route. A different verified driver must be Backup Floater.',
          };
        }
        if (sub.backup_driver_id && sub.backup_driver_id !== req.user.id) {
          return {
            ok: false,
            status: 409,
            message: 'Backup Floater slot has already been accepted by another verified driver.',
          };
        }
      }

      const updateData = roleSlot === 'MAIN'
        ? {
            assigned_driver_id: req.user.id,
            driver_trial_day: Math.max(1, sub.driver_trial_day || 0),
            driver_trial_status: 'TRIAL_ACTIVE',
          }
        : {
            backup_driver_id: req.user.id,
          };

      const updatedSub = await tx.parentSubscription.update({
        where: { id: sub.id },
        data: updateData,
        include: { user: { select: { id: true, name: true, phone: true } } },
      });

      if (tx.notification?.create) {
        await tx.notification.create({
          data: {
            user_id: sub.user_id,
            type: roleSlot === 'MAIN' ? 'DRIVER_ASSIGNED' : 'FLOATER_ASSIGNED',
            title: roleSlot === 'MAIN' ? 'Main Driver Confirmed!' : 'Backup Floater Confirmed!',
            message: roleSlot === 'MAIN'
              ? `${driver.user?.name || req.user.name || 'Your verified rider'} (${driver.vehicle_model || 'Two-Wheeler'}) accepted your daily route as Main Driver (1-Week Trial Day 1/7).`
              : `${driver.user?.name || req.user.name || 'A verified rider'} (${driver.vehicle_model || 'Two-Wheeler'}) is confirmed as your Backup Floater (auto-steps in if Main Driver is unavailable).`,
            action_hash: '#subscription',
          },
        });
      }

      return { ok: true, sub: updatedSub, driver, roleSlot };
    });

    if (!outcome.ok) {
      return res.status(outcome.status).json({ success: false, message: outcome.message });
    }

    return res.status(200).json({
      success: true,
      route: serializeRouteSubscription(outcome.sub),
      subscription: outcome.sub,
      driver: serializeDriver(outcome.driver),
    });
  } catch (err) {
    console.error('Error accepting driver route:', err);
    return res.status(500).json({ success: false, message: 'Failed to accept daily route.' });
  }
};

exports.withdrawDriverWallet = async (req, res) => {
  try {
    const amountNum = Math.round(Number(req.body?.amount));
    const upiId = String(req.body?.upiId || '').trim();

    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      return res.status(400).json({ success: false, message: 'Withdrawal amount must be greater than ₹0.' });
    }
    if (!/^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(upiId)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid UPI ID (e.g. driver@okaxis).' });
    }

    const outcome = await prisma.$transaction(async (tx) => {
      const driver = await tx.driverDetails.findUnique({ where: { driver_id: req.user.id } });
      if (!driver) {
        return { ok: false, status: 404, message: 'Driver profile not found.' };
      }
      if ((Number(driver.wallet_balance) || 0) < amountNum) {
        return {
          ok: false,
          status: 400,
          message: `Insufficient wallet balance (₹${driver.wallet_balance || 0} available).`,
        };
      }

      const updatedDriver = await tx.driverDetails.update({
        where: { driver_id: req.user.id },
        data: { wallet_balance: { decrement: amountNum } },
      });

      const now = new Date();
      const payout = await tx.transaction.create({
        data: {
          transaction_id: `WDR_${Date.now()}_${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
          user_id: req.user.id,
          type: 'PAYOUT',
          gateway: 'UPI_PAYOUT',
          amount: -amountNum,
          gross_amount: amountNum,
          currency: 'INR',
          upi_vpa: upiId,
          status: 'PROCESSED',
          verified_at: now,
          metadata: { withdrawal: true, upiId },
        },
      });

      return { ok: true, walletBalance: updatedDriver.wallet_balance, payout };
    });

    if (!outcome.ok) {
      return res.status(outcome.status).json({ success: false, message: outcome.message });
    }

    return res.status(200).json({
      success: true,
      walletBalance: outcome.walletBalance,
      payout: outcome.payout,
      message: `₹${amountNum} withdrawal sent to ${upiId}.`,
    });
  } catch (err) {
    console.error('Error withdrawing driver wallet:', err);
    return res.status(500).json({ success: false, message: 'Failed to process UPI withdrawal.' });
  }
};

exports.getDriverWallet = async (req, res) => {
  try {
    const driver = await prisma.driverDetails.findUnique({
      where: { driver_id: req.user.id },
    });
    const payouts = await prisma.transaction.findMany({
      where: { user_id: req.user.id, type: 'PAYOUT' },
      orderBy: { timestamp: 'desc' },
      take: 30,
    });

    const assignedSubs = prisma.parentSubscription?.findMany
      ? await prisma.parentSubscription.findMany({
          where: {
            is_subscription_paid: true,
            OR: [{ assigned_driver_id: req.user.id }, { backup_driver_id: req.user.id }],
          },
          include: { user: { select: { id: true, name: true, phone: true } } },
          orderBy: { created_at: 'desc' },
          take: 50,
        })
      : [];

    const floaterSubUserIds = new Set(
      assignedSubs.filter((s) => s.backup_driver_id === req.user.id).map((s) => s.user_id)
    );

    const deliveredOrders = prisma.order?.findMany
      ? await prisma.order.findMany({
          where: { driver_id: req.user.id, status: 'DELIVERED' },
          include: { parent: { select: { id: true, name: true, phone: true } } },
          orderBy: { updated_at: 'desc' },
          take: 100,
        })
      : [];

    const tripCredits = deliveredOrders.map((o) => {
      const ts = o.updated_at || o.created_at || new Date();
      const iso = new Date(ts).toISOString();
      const roleSlot = floaterSubUserIds.has(o.parent_id) ? 'FLOATER' : 'MAIN';
      const baseAmount = Math.round(Number(o.driver_payout) || Number(o.daily_rate) * 0.85 || 36);
      return {
        orderId: o.id,
        studentName: o.student_name || 'Student',
        parentName: o.parent?.name || 'Parent',
        schoolName: o.school_name || 'School',
        roleSlot,
        amount: baseAmount,
        deliveredAt: iso,
        dateIso: iso.slice(0, 10),
      };
    });

    const assignedRoutes = assignedSubs.map((s) => ({
      id: s.id,
      studentName: s.student_name || 'Student',
      parentName: s.user?.name || 'Parent',
      parentPhone: s.parent_phone || s.user?.phone || '',
      pickupAddress: s.delivery_address || 'Registered Doorstep',
      homeCoordinates:
        Number.isFinite(Number(s.home_lat)) && Number.isFinite(Number(s.home_lng))
          ? { lat: s.home_lat, lng: s.home_lng }
          : null,
      schoolName: s.school_name || '',
      schoolDistrict: s.school_district || '',
      schoolCoordinates:
        Number.isFinite(Number(s.school_lat)) && Number.isFinite(Number(s.school_lng))
          ? { lat: s.school_lat, lng: s.school_lng }
          : null,
      lunchTime: s.lunch_time || '12:30 PM',
      subscriptionPlan: s.subscription_plan || `${s.plan_days || 20}-Day Pass`,
      dailyRate: Number(s.daily_rate) || 42,
      driverPerDayShare: Math.round((Number(s.daily_rate) || 42) * 0.85),
      roleSlot: s.backup_driver_id === req.user.id ? 'FLOATER' : 'MAIN',
    }));

    return res.status(200).json({
      success: true,
      walletBalance: driver?.wallet_balance || 0,
      ratingAvg: driver?.rating_avg || 5.0,
      approvalStatus: driver?.approval_status || 'PENDING',
      ledger: payouts,
      tripCredits,
      assignedRoutes,
    });
  } catch (err) {
    console.error('Error loading driver wallet:', err);
    return res.status(500).json({ success: false, message: 'Failed to load driver wallet.' });
  }
};

exports.verifyDriverKyc = async (req, res) => {
  try {
    const driverId = String(req.params.id || '').trim();
    const rawStatus = String(req.body?.status || '').toUpperCase().trim();
    if (!['VERIFIED', 'REJECTED', 'PENDING'].includes(rawStatus)) {
      return res.status(400).json({
        success: false,
        message: 'Approval status must be VERIFIED, REJECTED, or PENDING.',
      });
    }

    const updated = await prisma.driverDetails.update({
      where: { driver_id: driverId },
      data: { approval_status: rawStatus },
    });
    return res.status(200).json({ success: true, driver: updated });
  } catch (err) {
    if (err?.code === 'P2025') {
      return res.status(404).json({ success: false, message: 'Driver record not found.' });
    }
    console.error('Error updating driver verification status:', err);
    return res.status(500).json({ success: false, message: 'Failed to update driver KYC status.' });
  }
};

// ─── LEAVES & PREVIOUS-DAY CUTOFF ─────────────────────────────────────────────────
exports.listMyLeaves = async (req, res) => {
  try {
    const leaves = await prisma.leavePause.findMany({
      where: { user_id: req.user.id },
      orderBy: { created_at: 'desc' },
      take: 25,
    });
    return res.status(200).json({ success: true, leaves });
  } catch (err) {
    console.error('Error listing leaves:', err);
    return res.status(500).json({ success: false, message: 'Failed to load holiday leaves.' });
  }
};

exports.applyLeave = async (req, res) => {
  try {
    const body = req.body || {};
    if (body.termsAccepted !== true) {
      return res.status(400).json({
        success: false,
        message: 'Please accept the Holiday Pause cutoff & rollover Terms & Conditions.',
      });
    }

    const days = Math.max(1, Math.min(30, Math.floor(Number(body.days) || 1)));
    const startDate = body.startDate ? new Date(body.startDate) : new Date(Date.now() + 24 * 60 * 60 * 1000);
    const endDate = body.endDate ? new Date(body.endDate) : new Date(startDate.getTime() + (days - 1) * 24 * 60 * 60 * 1000);

    const cutoffCheck = isLeaveWithinCutoff(startDate);
    if (!cutoffCheck.allowed) {
      return res.status(400).json({ success: false, message: cutoffCheck.reason });
    }

    const outcome = await prisma.$transaction(async (tx) => {
      const sub = await tx.parentSubscription.findUnique({ where: { user_id: req.user.id } });
      if (!sub || !sub.is_subscription_paid || sub.pass_remaining_days <= 0) {
        return { ok: false, status: 400, message: 'An active paid Lunch Pass is required to schedule leave.' };
      }

      const creditAmount = days * (Number(sub.daily_rate) || 50);
      const leave = await tx.leavePause.create({
        data: {
          user_id: req.user.id,
          parent_phone: req.user.phone,
          student_name: sub.student_name || 'Student',
          school_name: sub.school_name || '',
          preset_id: String(body.presetId || 'custom').slice(0, 40),
          holiday_name: String(body.holidayName || 'Scheduled Leave').slice(0, 120),
          start_date: startDate,
          end_date: endDate,
          days,
          wallet_credited: creditAmount,
          terms_accepted: true,
          status: 'ACTIVE',
        },
      });

      const updatedSub = await tx.parentSubscription.update({
        where: { id: sub.id },
        data: { wallet_balance: sub.wallet_balance + creditAmount },
      });

      await tx.transaction.create({
        data: {
          transaction_id: `WLT_CR_${Date.now()}_${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
          user_id: req.user.id,
          type: 'WALLET_CREDIT',
          gateway: 'WALLET_ESCROW',
          plan_id: sub.selected_plan_id,
          plan_name: sub.subscription_plan,
          amount: creditAmount,
          gross_amount: creditAmount,
          currency: 'INR',
          status: 'VERIFIED_ESCROW_LOCKED',
          verified_at: new Date(),
          metadata: { leaveId: leave.id, holidayName: leave.holiday_name, days },
        },
      });

      return { ok: true, leave, subscription: updatedSub };
    });

    if (!outcome.ok) {
      return res.status(outcome.status).json({ success: false, message: outcome.message });
    }
    return res.status(201).json({ success: true, leave: outcome.leave, subscription: outcome.subscription });
  } catch (err) {
    console.error('Error applying leave:', err);
    return res.status(500).json({ success: false, message: 'Failed to schedule holiday pause.' });
  }
};

exports.cancelLeave = async (req, res) => {
  try {
    const leaveId = String(req.params.id || '').trim();
    const updated = await prisma.leavePause.updateMany({
      where: { id: leaveId, user_id: req.user.id, status: 'ACTIVE' },
      data: { status: 'CANCELLED' },
    });
    if (updated.count === 0) {
      return res.status(404).json({ success: false, message: 'Active leave record not found.' });
    }
    return res.status(200).json({ success: true, message: 'Holiday pause cancelled. Deliveries resumed.' });
  } catch (err) {
    console.error('Error cancelling leave:', err);
    return res.status(500).json({ success: false, message: 'Failed to cancel holiday pause.' });
  }
};

exports.getTomorrowSkipList = async (req, res) => {
  try {
    const tomorrowStr = getTomorrowIstDateStr();
    const startOfTomorrow = new Date(`${tomorrowStr}T00:00:00.000Z`);
    const endOfTomorrow = new Date(`${tomorrowStr}T23:59:59.999Z`);

    const leaves = await prisma.leavePause.findMany({
      where: {
        status: 'ACTIVE',
        start_date: { lte: endOfTomorrow },
        end_date: { gte: startOfTomorrow },
      },
      orderBy: { created_at: 'desc' },
    });

    return res.status(200).json({
      success: true,
      date: tomorrowStr,
      skipList: leaves.map((l) => ({
        id: l.id,
        parentPhone: l.parent_phone,
        studentName: l.student_name || 'Student',
        schoolName: l.school_name || '',
        holidayName: l.holiday_name,
        days: l.days,
      })),
    });
  } catch (err) {
    console.error('Error fetching tomorrow skip list:', err);
    return res.status(500).json({ success: false, message: 'Failed to load tomorrow skip list.' });
  }
};

// ─── NOTIFICATIONS & ATTENDANCE PROMPT ────────────────────────────────────────────
exports.listNotifications = async (req, res) => {
  try {
    if (req.user.role === 'PARENT') {
      const todayStr = getIstDateParts().dateStr;
      const sub = await prisma.parentSubscription.findUnique({ where: { user_id: req.user.id } });
      if (sub?.is_subscription_paid && sub.pass_remaining_days > 0) {
        const recent = await prisma.notification.findMany({
          where: { user_id: req.user.id, type: 'ATTENDANCE_PROMPT' },
          orderBy: { created_at: 'desc' },
          take: 5,
        });
        const hasTodayPrompt = recent.some(
          (n) => getIstDateParts(new Date(n.created_at)).dateStr === todayStr
        );
        if (!hasTodayPrompt) {
          await prisma.notification.create({
            data: {
              user_id: req.user.id,
              type: 'ATTENDANCE_PROMPT',
              title: 'Tomorrow School Attendance Check',
              message: `Is ${sub.student_name || 'your child'} going to school tomorrow or on leave? Confirm before 9:00 PM to save meal fee.`,
              action_hash: '#subscription',
              metadata: { date: todayStr, studentName: sub.student_name || 'Student' },
            },
          });
        }
      }
    }

    const notifications = await prisma.notification.findMany({
      where: { user_id: req.user.id },
      orderBy: { created_at: 'desc' },
      take: 30,
    });
    const unreadCount = notifications.filter((n) => !n.read).length;
    return res.status(200).json({ success: true, notifications, unreadCount });
  } catch (err) {
    console.error('Error fetching notifications:', err);
    return res.status(500).json({ success: false, message: 'Failed to load notifications.' });
  }
};

exports.markNotificationRead = async (req, res) => {
  try {
    const id = String(req.params.id || '').trim();
    await prisma.notification.updateMany({
      where: { id, user_id: req.user.id },
      data: { read: true },
    });
    return res.status(200).json({ success: true });
  } catch (err) {
    console.error('Error marking notification read:', err);
    return res.status(500).json({ success: false, message: 'Failed to mark notification read.' });
  }
};

exports.replyAttendancePrompt = async (req, res) => {
  try {
    const going = Boolean(req.body?.going);
    await prisma.notification.updateMany({
      where: { user_id: req.user.id, type: 'ATTENDANCE_PROMPT', read: false },
      data: { read: true },
    });
    return res.status(200).json({
      success: true,
      going,
      redirectHash: going ? '#orders' : '#subscription',
      message: going
        ? 'Great! Tomorrow morning tiffin slot confirmed.'
        : 'Redirecting to Leave & Holiday Auto-Pause.',
    });
  } catch (err) {
    console.error('Error replying to attendance prompt:', err);
    return res.status(500).json({ success: false, message: 'Failed to save attendance confirmation.' });
  }
};

// ─── CUSTOM SCHOOLS ───────────────────────────────────────────────────────────────
exports.getApprovedSchools = async (req, res) => {
  try {
    const schools = await prisma.customSchool.findMany({
      where: { status: 'APPROVED' },
      orderBy: { created_at: 'desc' },
    });
    return res.status(200).json({ success: true, schools });
  } catch (err) {
    if (isDatabaseUnavailableError(err)) {
      return res.status(200).json({ success: true, schools: [], fallback: true });
    }
    return res.status(500).json({ success: false, message: 'Failed to load approved custom schools.' });
  }
};

exports.getPendingSchools = async (req, res) => {
  try {
    const schools = await prisma.customSchool.findMany({
      where: { status: 'PENDING' },
      orderBy: { created_at: 'desc' },
    });
    return res.status(200).json({ success: true, schools });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load pending schools.' });
  }
};

exports.submitCustomSchool = async (req, res) => {
  try {
    const { name, district, board, area, lat, lng, mapsLink } = req.body || {};
    if (!name || !district) {
      return res.status(400).json({ success: false, message: 'School name and district are required.' });
    }
    const created = await prisma.customSchool.create({
      data: {
        name: String(name).trim().slice(0, 200),
        district: String(district).trim().slice(0, 80),
        board: String(board || 'Matriculation').trim().slice(0, 60),
        area: area ? String(area).trim().slice(0, 120) : null,
        lat: typeof lat === 'number' && Number.isFinite(lat) ? lat : null,
        lng: typeof lng === 'number' && Number.isFinite(lng) ? lng : null,
        maps_link: mapsLink ? String(mapsLink).trim().slice(0, 400) : null,
        submitted_by_id: req.user.id,
        submitted_by_name: req.user.name || 'Parent',
        status: 'PENDING',
      },
    });
    return res.status(201).json({ success: true, school: created });
  } catch (err) {
    console.error('Error submitting custom school:', err);
    return res.status(500).json({ success: false, message: 'Failed to submit custom school.' });
  }
};

exports.reviewCustomSchool = async (req, res) => {
  try {
    const id = String(req.params.id || '').trim();
    const status = String(req.body?.status || '').toUpperCase().trim();
    if (!['APPROVED', 'REJECTED'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status must be APPROVED or REJECTED.' });
    }
    const updated = await prisma.customSchool.update({
      where: { id },
      data: {
        status,
        rejection_reason: status === 'REJECTED' ? String(req.body?.reason || 'Could not verify school gate entrance').slice(0, 250) : null,
        reviewed_at: new Date(),
      },
    });
    return res.status(200).json({ success: true, school: updated });
  } catch (err) {
    if (err?.code === 'P2025') {
      return res.status(404).json({ success: false, message: 'Custom school submission not found.' });
    }
    return res.status(500).json({ success: false, message: 'Failed to review custom school.' });
  }
};

// ─── AI SUPPORT PROXY (SERVER-SIDE GROQ KEY + DETERMINISTIC FALLBACK) ──────────────
function deterministicSupportReply(message) {
  const q = String(message || '').toLowerCase();
  if (/(utr|youpi|payment|pay|escrow|razorpay|refund)/.test(q)) {
    return 'YouPI Pay-In charges 0% platform fee and locks funds in LunchMate Escrow until the school gate OTP handshake is verified. Enter your 12-digit UTR on the Payments tab to activate your pass immediately.';
  }
  if (/(leave|holiday|pause|absent|cutoff|9\s*pm|21:00)/.test(q)) {
    return 'Holiday Auto-Pause must be submitted before 9:00 PM the previous evening. Each paused day automatically credits your daily rate to your LunchMate Escrow Wallet for your next renewal.';
  }
  if (/(otp|driver|delay|late|gate|pickup)/.test(q)) {
    return 'Every delivery uses a fresh dynamic 4-digit Doorstep Pickup OTP and School Gate Delivery OTP. Driver payouts release only after Gate OTP confirmation.';
  }
  return 'I am LunchMate AI Support. Ask me about YouPI escrow payments, 12-digit UTR verification, 9:00 PM holiday auto-pause cutoffs, or live double-OTP deliveries.';
}

exports.aiSupportProxy = async (req, res) => {
  try {
    const message = String(req.body?.message || '').trim();
    if (!message) {
      return res.status(400).json({ success: false, message: 'Support message cannot be empty.' });
    }

    const groqKey = (process.env.GROQ_API_KEY || '').trim();
    if (!groqKey) {
      return res.status(200).json({
        success: true,
        reply: deterministicSupportReply(message),
        source: 'deterministic',
      });
    }

    const history = Array.isArray(req.body?.history) ? req.body.history.slice(-8) : [];
    const messages = [
      {
        role: 'system',
        content:
          'You are LunchMate AI Support for Chennai school lunch delivery. Be concise, accurate, and helpful about YouPI escrow payments, 12-digit UTR checks, 9:00 PM holiday leave cutoff, double-OTP pickup/gate verification, and 1-week driver trial.',
      },
      ...history
        .filter((m) => m && typeof m.content === 'string' && ['user', 'assistant'].includes(m.role))
        .map((m) => ({ role: m.role, content: m.content.slice(0, 1000) })),
      { role: 'user', content: message.slice(0, 1500) },
    ];

    const upstream = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${groqKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
        messages,
        temperature: 0.3,
        max_tokens: 350,
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!upstream.ok) {
      return res.status(200).json({
        success: true,
        reply: deterministicSupportReply(message),
        source: 'deterministic',
      });
    }

    const data = await upstream.json();
    const reply = data?.choices?.[0]?.message?.content?.trim() || deterministicSupportReply(message);
    return res.status(200).json({ success: true, reply, source: 'groq' });
  } catch (err) {
    return res.status(200).json({
      success: true,
      reply: deterministicSupportReply(req.body?.message),
      source: 'deterministic',
    });
  }
};

// ─── SUPPORT TICKETS (PARENT / DRIVER <-> ADMIN) ──────────────────────────────────
function serializeSupportTicket(ticket) {
  if (!ticket) return null;
  const normalizedStatus = String(ticket.status || 'OPEN').toUpperCase() === 'RESOLVED' ? 'Resolved' : 'Open';
  return {
    id: ticket.id,
    userId: ticket.user_id,
    parentName: ticket.user?.name || 'Parent',
    parentPhone: ticket.user?.phone || '',
    orderId: ticket.order_id || null,
    category: ticket.category || 'Support Request',
    urgency: String(ticket.urgency || 'NORMAL').toUpperCase(),
    priority: String(ticket.urgency || 'NORMAL').toUpperCase(),
    status: normalizedStatus,
    messages: Array.isArray(ticket.messages) ? ticket.messages : [],
    createdAt: ticket.created_at ? new Date(ticket.created_at).toISOString() : new Date().toISOString(),
    resolvedAt: ticket.resolved_at ? new Date(ticket.resolved_at).toISOString() : null,
  };
}

exports.listSupportTickets = async (req, res) => {
  try {
    const isAdmin = String(req.user?.role || '').toUpperCase() === 'ADMIN';
    const tickets = await prisma.supportTicket.findMany({
      ...(isAdmin ? {} : { where: { user_id: req.user.id } }),
      include: {
        user: { select: { id: true, name: true, phone: true, role: true } },
      },
      orderBy: { created_at: 'desc' },
      take: isAdmin ? 100 : 50,
    });
    return res.status(200).json({
      success: true,
      tickets: tickets.map(serializeSupportTicket),
    });
  } catch (err) {
    console.error('Error listing support tickets:', err);
    if (isDatabaseUnavailableError(err)) {
      return res.status(503).json({ success: false, code: 'DB_UNAVAILABLE', message: 'Database unavailable.' });
    }
    return res.status(500).json({ success: false, message: 'Failed to load support tickets.' });
  }
};

exports.createSupportTicket = async (req, res) => {
  try {
    const body = req.body || {};
    const category = String(body.category || 'Support Request').trim().slice(0, 120);
    const urgency = String(body.urgency || body.priority || 'NORMAL').toUpperCase().trim().slice(0, 30);
    const orderId = body.orderId ? String(body.orderId).trim().slice(0, 60) : null;
    const rawId = String(body.id || '').trim();
    const ticketId = /^TKT-[A-Z0-9-]{4,40}$/i.test(rawId)
      ? rawId.toUpperCase()
      : `TKT-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    const initialMessages = Array.isArray(body.messages)
      ? body.messages.slice(-40).map((m) => ({
          sender: m?.sender || m?.role || 'user',
          role: m?.role || m?.sender || 'user',
          text: String(m?.text || m?.content || '').slice(0, 2000),
          content: String(m?.content || m?.text || '').slice(0, 2000),
          photo: m?.photo || null,
          timestamp: m?.timestamp || new Date().toISOString(),
        }))
      : [];

    const created = await prisma.supportTicket.create({
      data: {
        id: ticketId,
        user_id: req.user.id,
        order_id: orderId,
        category,
        urgency: ['CRITICAL', 'HIGH', 'NORMAL', 'URGENT'].includes(urgency) ? urgency : 'NORMAL',
        status: 'OPEN',
        messages: initialMessages,
      },
      include: {
        user: { select: { id: true, name: true, phone: true, role: true } },
      },
    });

    return res.status(201).json({
      success: true,
      ticket: serializeSupportTicket(created),
    });
  } catch (err) {
    console.error('Error creating support ticket:', err);
    if (isDatabaseUnavailableError(err)) {
      return res.status(503).json({ success: false, code: 'DB_UNAVAILABLE', message: 'Database unavailable.' });
    }
    return res.status(500).json({ success: false, message: 'Failed to create support ticket.' });
  }
};

exports.updateSupportTicket = async (req, res) => {
  try {
    const id = String(req.params.id || '').trim();
    const existing = await prisma.supportTicket.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Support ticket not found.' });
    }

    const isAdmin = String(req.user?.role || '').toUpperCase() === 'ADMIN';
    if (!isAdmin && existing.user_id !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Access denied for this support ticket.' });
    }

    const body = req.body || {};
    const currentMsgs = Array.isArray(existing.messages) ? existing.messages : [];
    let nextMsgs = [...currentMsgs];

    if (body.message && typeof body.message === 'object') {
      const m = body.message;
      nextMsgs.push({
        sender: m.sender || m.role || (isAdmin ? 'admin' : 'user'),
        role: m.role || m.sender || (isAdmin ? 'admin' : 'user'),
        text: String(m.text || m.content || '').slice(0, 2000),
        content: String(m.content || m.text || '').slice(0, 2000),
        photo: m.photo || null,
        timestamp: m.timestamp || new Date().toISOString(),
      });
    } else if (Array.isArray(body.messages)) {
      nextMsgs = body.messages.slice(-50);
    }

    const rawStatus = body.status ? String(body.status).toUpperCase().trim() : null;
    const nextStatus = rawStatus && ['OPEN', 'RESOLVED'].includes(rawStatus) ? rawStatus : existing.status;

    const updated = await prisma.supportTicket.update({
      where: { id },
      data: {
        messages: nextMsgs,
        status: nextStatus,
        resolved_at: nextStatus === 'RESOLVED' ? (existing.resolved_at || new Date()) : null,
      },
      include: {
        user: { select: { id: true, name: true, phone: true, role: true } },
      },
    });

    return res.status(200).json({
      success: true,
      ticket: serializeSupportTicket(updated),
    });
  } catch (err) {
    console.error('Error updating support ticket:', err);
    if (isDatabaseUnavailableError(err)) {
      return res.status(503).json({ success: false, code: 'DB_UNAVAILABLE', message: 'Database unavailable.' });
    }
    return res.status(500).json({ success: false, message: 'Failed to update support ticket.' });
  }
};
