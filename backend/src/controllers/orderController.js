const crypto = require('crypto');
const { prisma, isDatabaseUnavailableError } = require('../utils/prisma');

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

function haversineMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function calculateCorridorDeviationMeters(driverLat, driverLng, homeLat, homeLng, schoolLat, schoolLng) {
  if (
    ![driverLat, driverLng, homeLat, homeLng, schoolLat, schoolLng].every(
      (n) => typeof n === 'number' && Number.isFinite(n)
    )
  ) {
    return 0;
  }

  const refLat = homeLat;
  const mPerDegLat = 111320;
  const mPerDegLng = 111320 * Math.cos(toRad(refLat));

  const ax = 0;
  const ay = 0;
  const bx = (schoolLng - homeLng) * mPerDegLng;
  const by = (schoolLat - homeLat) * mPerDegLat;
  const px = (driverLng - homeLng) * mPerDegLng;
  const py = (driverLat - homeLat) * mPerDegLat;

  const abLenSq = bx * bx + by * by;
  if (abLenSq < 1) {
    return Math.round(Math.hypot(px - ax, py - ay));
  }
  const t = Math.max(0, Math.min(1, (px * bx + py * by) / abLenSq));
  const closestX = ax + t * bx;
  const closestY = ay + t * by;
  return Math.round(Math.hypot(px - closestX, py - closestY));
}

function generate4DigitOtp() {
  return String(crypto.randomInt(1000, 10000));
}

function serializeOrder(o) {
  if (!o) return null;
  return {
    orderId: o.order_id,
    parentId: o.parent_id,
    driverId: o.driver_id || null,
    status: o.status,
    totalAmount: o.total_amount,
    dailyRate: o.daily_rate,
    driverShare: o.driver_share,
    platformShare: o.platform_share,
    studentName: o.student_name || '',
    schoolName: o.school_name || '',
    pickupAddress: o.pickup_address || '',
    deliveryAddress: o.delivery_address || '',
    distanceKm: Number(o.distance_km) || 3.0,
    lunchTime: o.lunch_time || '12:30 PM',
    pickupOtp: o.pickup_otp || null,
    gateOtp: o.gate_otp || null,
    pickupOtpVerified: Boolean(o.pickup_otp_verified),
    gateOtpVerified: Boolean(o.gate_otp_verified),
    driverCoords:
      typeof o.driver_lat === 'number' && typeof o.driver_lng === 'number'
        ? { lat: o.driver_lat, lng: o.driver_lng }
        : null,
    offRoute: Boolean(o.off_route),
    offRouteMeters: o.off_route_meters ?? 0,
    paymentMode: o.payment_mode || 'subscription',
    deliveredAt: o.delivered_at ? new Date(o.delivered_at).toISOString() : null,
    createdAt: o.created_at ? new Date(o.created_at).toISOString() : null,
  };
}

exports.listOrders = async (req, res) => {
  try {
    let where = {};
    if (req.user.role === 'PARENT') {
      where = { parent_id: req.user.id };
    } else if (req.user.role === 'DRIVER') {
      where = {
        OR: [{ status: 'WAITING_DRIVER' }, { driver_id: req.user.id }],
      };
    }

    const rows = await prisma.order.findMany({
      where,
      orderBy: { created_at: 'desc' },
      take: 50,
    });
    return res.status(200).json({ success: true, orders: rows.map(serializeOrder) });
  } catch (err) {
    console.error('Error listing orders:', err);
    if (isDatabaseUnavailableError(err)) {
      return res.status(503).json({ success: false, code: 'DB_UNAVAILABLE', message: 'Database unavailable.' });
    }
    return res.status(500).json({ success: false, message: 'Failed to load orders.' });
  }
};

exports.createOrder = async (req, res) => {
  try {
    const body = req.body || {};
    const paymentMode = body.paymentMode === 'emergency' ? 'emergency' : 'subscription';
    if (body.termsAccepted !== true) {
      return res.status(400).json({
        success: false,
        message: 'Please accept the LunchMate Terms & Conditions before creating a delivery order.',
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      const sub = await tx.parentSubscription.findUnique({ where: { user_id: req.user.id } });

      if (paymentMode === 'subscription') {
        if (!sub || !sub.is_subscription_paid || sub.pass_remaining_days <= 0) {
          return {
            ok: false,
            status: 403,
            message: 'An active paid Lunch Pass is required before starting daily deliveries.',
          };
        }
      }

      const distanceKm = Math.max(
        0.5,
        Number(body.distanceKm) || Number(sub?.distance_km) || 3.0
      );
      const extraKm = Math.max(0, distanceKm - 3.0);
      const dailyRate =
        paymentMode === 'emergency'
          ? 65 + Math.round(extraKm * 10)
          : Number(sub?.daily_rate) || 42 + Math.round(extraKm * 8);
      const driverShare = Math.round(dailyRate * 0.85);
      const platformShare = dailyRate - driverShare;

      const assignedDriverId = sub?.assigned_driver_id || null;
      const initialStatus = assignedDriverId ? 'ASSIGNED' : 'WAITING_DRIVER';
      const orderId = `LUNCH-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

      const order = await tx.order.create({
        data: {
          order_id: orderId,
          parent_id: req.user.id,
          driver_id: assignedDriverId,
          status: initialStatus,
          total_amount: dailyRate,
          daily_rate: dailyRate,
          driver_share: driverShare,
          platform_share: platformShare,
          student_name: String(body.studentName || sub?.student_name || 'Student').trim().slice(0, 120),
          school_name: String(body.schoolName || sub?.school_name || 'Partner School').trim().slice(0, 200),
          pickup_address: String(body.pickupAddress || '').trim().slice(0, 250) || null,
          delivery_address: String(body.deliveryAddress || `${sub?.school_name || 'School'} Gate`).trim().slice(0, 250),
          distance_km: Number(distanceKm.toFixed(1)),
          lunch_time: String(body.lunchTime || sub?.lunch_time || '12:30 PM').trim(),
          home_lat: typeof body.homeLat === 'number' ? body.homeLat : null,
          home_lng: typeof body.homeLng === 'number' ? body.homeLng : null,
          school_lat: typeof body.schoolLat === 'number' ? body.schoolLat : null,
          school_lng: typeof body.schoolLng === 'number' ? body.schoolLng : null,
          payment_mode: paymentMode,
          terms_accepted: true,
        },
      });

      return { ok: true, order };
    });

    if (!result.ok) {
      return res.status(result.status).json({ success: false, message: result.message });
    }
    return res.status(201).json({ success: true, order: serializeOrder(result.order) });
  } catch (err) {
    console.error('Error creating order:', err);
    if (isDatabaseUnavailableError(err)) {
      return res.status(503).json({ success: false, code: 'DB_UNAVAILABLE', message: 'Database unavailable.' });
    }
    return res.status(500).json({ success: false, message: 'Failed to create delivery order.' });
  }
};

exports.acceptOrder = async (req, res) => {
  try {
    const orderId = String(req.params.id || '').trim();
    const result = await prisma.$transaction(async (tx) => {
      const driver = await tx.driverDetails.findUnique({ where: { driver_id: req.user.id } });
      if (!driver || String(driver.approval_status).toUpperCase() !== 'VERIFIED') {
        return { ok: false, status: 403, message: 'Only KYC-verified drivers can accept parent delivery routes.' };
      }

      const order = await tx.order.findUnique({ where: { order_id: orderId } });
      if (!order) {
        return { ok: false, status: 404, message: 'Order not found.' };
      }
      if (order.driver_id && order.driver_id !== req.user.id) {
        return { ok: false, status: 409, message: 'Order has already been accepted by another verified driver.' };
      }

      const updatedOrder = await tx.order.update({
        where: { order_id: order.order_id },
        data: {
          driver_id: req.user.id,
          status: 'ASSIGNED',
        },
      });

      let updatedSub = await tx.parentSubscription.findUnique({ where: { user_id: order.parent_id } });
      if (updatedSub && !updatedSub.assigned_driver_id) {
        updatedSub = await tx.parentSubscription.update({
          where: { id: updatedSub.id },
          data: {
            assigned_driver_id: req.user.id,
            driver_trial_day: Math.max(1, updatedSub.driver_trial_day || 0),
            driver_trial_status: 'TRIAL_ACTIVE',
          },
        });
      }

      if (tx.notification?.create) {
        await tx.notification.create({
          data: {
            user_id: order.parent_id,
            type: 'DRIVER_ASSIGNED',
            title: 'Verified Driver Confirmed',
            message: `${req.user.name || 'Your verified rider'} accepted your daily school tiffin route (1-Week Trial Day 1/7).`,
            action_hash: '#orders',
          },
        });
      }

      return { ok: true, order: updatedOrder, subscription: updatedSub };
    });

    if (!result.ok) {
      return res.status(result.status).json({ success: false, message: result.message });
    }
    return res.status(200).json({
      success: true,
      order: serializeOrder(result.order),
      subscription: result.subscription,
    });
  } catch (err) {
    console.error('Error accepting order:', err);
    return res.status(500).json({ success: false, message: 'Failed to accept order.' });
  }
};

exports.markFoodReady = async (req, res) => {
  try {
    const orderId = String(req.params.id || '').trim();
    const order = await prisma.order.findUnique({ where: { order_id: orderId } });
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }
    if (order.parent_id !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Forbidden.' });
    }
    if (order.status === 'DELIVERED') {
      return res.status(409).json({ success: false, message: 'Order already delivered.' });
    }

    const pickupOtp = generate4DigitOtp();
    const gateOtp = generate4DigitOtp();
    const updated = await prisma.order.update({
      where: { order_id: order.order_id },
      data: {
        status: 'FOOD_READY',
        pickup_otp: pickupOtp,
        gate_otp: gateOtp,
        otp_code: gateOtp,
      },
    });

    return res.status(200).json({
      success: true,
      order: serializeOrder(updated),
    });
  } catch (err) {
    console.error('Error marking food ready:', err);
    return res.status(500).json({ success: false, message: 'Failed to mark food ready.' });
  }
};

const ALLOWED_DRIVER_STATUS_TRANSITIONS = new Set([
  'DRIVER_EN_ROUTE_HOME',
  'AT_DOORSTEP',
  'AT_SCHOOL_GATE',
]);

exports.updateOrderStatus = async (req, res) => {
  try {
    const orderId = String(req.params.id || '').trim();
    const nextStatus = String(req.body?.status || '').toUpperCase().trim();
    if (!ALLOWED_DRIVER_STATUS_TRANSITIONS.has(nextStatus)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be DRIVER_EN_ROUTE_HOME, AT_DOORSTEP, or AT_SCHOOL_GATE.',
      });
    }

    const order = await prisma.order.findUnique({ where: { order_id: orderId } });
    if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });
    if (order.driver_id !== req.user.id) return res.status(403).json({ success: false, message: 'Forbidden.' });
    if (order.status === 'DELIVERED') {
      return res.status(409).json({ success: false, message: 'Order is already delivered.' });
    }

    const updated = await prisma.order.update({
      where: { order_id: order.order_id },
      data: { status: nextStatus },
    });

    if (prisma.notification?.create) {
      const titles = {
        DRIVER_EN_ROUTE_HOME: 'Rider Heading to Doorstep',
        AT_DOORSTEP: 'Rider Arrived at Doorstep',
        AT_SCHOOL_GATE: 'Rider Arrived at School Gate (<100m)',
      };
      await prisma.notification
        .create({
          data: {
            user_id: order.parent_id,
            type: 'ORDER_STATUS',
            title: titles[nextStatus] || 'Order Status Updated',
            message: `Order ${order.order_id} for ${order.student_name || 'Student'}: ${titles[nextStatus]}.`,
            action_hash: '#orders',
          },
        })
        .catch(() => {});
    }

    return res.status(200).json({ success: true, order: serializeOrder(updated) });
  } catch (err) {
    console.error('Error updating order status:', err);
    return res.status(500).json({ success: false, message: 'Failed to update order status.' });
  }
};

exports.updateLocation = async (req, res) => {
  try {
    const orderId = String(req.params.id || '').trim();
    const { lat, lng, arrivalStage } = req.body || {};
    if (typeof lat !== 'number' || typeof lng !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      return res.status(400).json({ success: false, message: 'Valid numeric lat and lng are required.' });
    }

    const order = await prisma.order.findUnique({ where: { order_id: orderId } });
    if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });
    if (order.driver_id !== req.user.id) return res.status(403).json({ success: false, message: 'Forbidden.' });

    const deviationMeters = calculateCorridorDeviationMeters(
      lat,
      lng,
      order.home_lat,
      order.home_lng,
      order.school_lat,
      order.school_lng
    );
    const isOffRoute = Boolean(req.body?.offRoute) || deviationMeters > 400;

    let nextStatus = order.status;
    if (arrivalStage === 'AT_DOORSTEP' && ['ASSIGNED', 'FOOD_READY', 'DRIVER_EN_ROUTE_HOME'].includes(order.status)) {
      nextStatus = 'AT_DOORSTEP';
    } else if (arrivalStage === 'AT_SCHOOL_GATE' && order.status === 'PICKED_UP') {
      nextStatus = 'AT_SCHOOL_GATE';
    } else if (arrivalStage === 'EN_ROUTE' && ['ASSIGNED', 'FOOD_READY'].includes(order.status)) {
      nextStatus = 'DRIVER_EN_ROUTE_HOME';
    }

    const updated = await prisma.order.update({
      where: { order_id: order.order_id },
      data: {
        driver_lat: lat,
        driver_lng: lng,
        off_route: isOffRoute,
        off_route_meters: deviationMeters,
        status: nextStatus,
      },
    });

    return res.status(200).json({ success: true, order: serializeOrder(updated) });
  } catch (err) {
    console.error('Error updating driver location:', err);
    return res.status(500).json({ success: false, message: 'Failed to update location.' });
  }
};

exports.verifyPickupOtp = async (req, res) => {
  try {
    const orderId = String(req.params.id || '').trim();
    const otp = String(req.body?.otp || '').trim();
    if (!/^\d{4}$/.test(otp)) {
      return res.status(400).json({ success: false, message: 'Please enter the 4-digit Pickup OTP.' });
    }

    const order = await prisma.order.findUnique({ where: { order_id: orderId } });
    if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });
    if (order.driver_id !== req.user.id) return res.status(403).json({ success: false, message: 'Forbidden.' });
    if (!order.pickup_otp || order.pickup_otp !== otp) {
      return res.status(400).json({ success: false, message: 'Incorrect Pickup OTP.' });
    }

    const updated = await prisma.order.update({
      where: { order_id: order.order_id },
      data: {
        pickup_otp_verified: true,
        status: 'PICKED_UP',
      },
    });
    return res.status(200).json({ success: true, order: serializeOrder(updated) });
  } catch (err) {
    console.error('Error verifying pickup OTP:', err);
    return res.status(500).json({ success: false, message: 'Failed to verify Pickup OTP.' });
  }
};

exports.verifyGateOtp = async (req, res) => {
  try {
    const orderId = String(req.params.id || '').trim();
    const otp = String(req.body?.otp || '').trim();
    if (!/^\d{4}$/.test(otp)) {
      return res.status(400).json({ success: false, message: 'Please enter the 4-digit School Gate Delivery OTP.' });
    }

    const outcome = await prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { order_id: orderId } });
      if (!order) return { ok: false, status: 404, message: 'Order not found.' };
      if (order.driver_id !== req.user.id) return { ok: false, status: 403, message: 'Forbidden.' };
      if (order.gate_otp_verified || order.status === 'DELIVERED') {
        return { ok: false, status: 409, message: 'Delivery Gate OTP already verified and settled.' };
      }
      if (!order.gate_otp || order.gate_otp !== otp) {
        return { ok: false, status: 400, message: 'Incorrect School Gate Delivery OTP.' };
      }

      const now = new Date();
      const updatedOrder = await tx.order.update({
        where: { order_id: order.order_id },
        data: {
          gate_otp_verified: true,
          status: 'DELIVERED',
          delivered_at: now,
        },
      });

      let updatedSub = await tx.parentSubscription.findUnique({ where: { user_id: order.parent_id } });
      if (updatedSub && order.payment_mode !== 'emergency') {
        const nextDays = Math.max(0, (Number(updatedSub.pass_remaining_days) || 0) - 1);
        const nextTrialDay = Math.min(7, (Number(updatedSub.driver_trial_day) || 0) + 1);
        updatedSub = await tx.parentSubscription.update({
          where: { id: updatedSub.id },
          data: {
            pass_remaining_days: nextDays,
            is_subscription_paid: nextDays > 0,
            subscription_status: nextDays > 0 ? 'ACTIVE' : 'EXPIRED',
            driver_trial_day: nextTrialDay,
          },
        });
      }

      const driverShare = order.driver_share > 0 ? order.driver_share : Math.round((Number(order.total_amount) || 50) * 0.85);
      const updatedDriver = await tx.driverDetails.update({
        where: { driver_id: order.driver_id },
        data: {
          wallet_balance: { increment: driverShare },
        },
      });

      const payoutId = `pout_rzpx_${Date.now()}_${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const payout = await tx.transaction.create({
        data: {
          transaction_id: payoutId,
          user_id: order.driver_id,
          order_ref: order.order_id,
          type: 'PAYOUT',
          gateway: 'RAZORPAYX',
          amount: driverShare,
          gross_amount: driverShare,
          currency: 'INR',
          status: 'PROCESSED',
          verified_at: now,
          metadata: { orderId: order.order_id, gateOtpVerified: true },
        },
      });

      if (tx.notification?.create) {
        await tx.notification.create({
          data: {
            user_id: order.parent_id,
            type: 'RATING_PROMPT',
            title: 'Lunch Delivered at School Gate!',
            message: `Tiffin delivered safely for ${order.student_name || 'your child'}. Tap to rate today's driver.`,
            action_hash: '#orders',
            metadata: { orderId: order.order_id, driverId: order.driver_id },
          },
        });
      }

      return {
        ok: true,
        order: updatedOrder,
        subscription: updatedSub,
        driverWalletBalance: updatedDriver.wallet_balance,
        payout,
      };
    });

    if (!outcome.ok) {
      return res.status(outcome.status).json({ success: false, message: outcome.message });
    }

    return res.status(200).json({
      success: true,
      order: serializeOrder(outcome.order),
      subscription: outcome.subscription,
      driverWalletBalance: outcome.driverWalletBalance,
      payout: outcome.payout,
    });
  } catch (err) {
    console.error('Error verifying gate OTP:', err);
    return res.status(500).json({ success: false, message: 'Failed to verify Gate Delivery OTP.' });
  }
};

exports.rateOrderDriver = async (req, res) => {
  try {
    const orderId = String(req.params.id || '').trim();
    const stars = Math.round(Number(req.body?.stars));
    const feedback = req.body?.feedback ? String(req.body.feedback).trim().slice(0, 500) : null;
    const trialDecision = req.body?.trialDecision ? String(req.body.trialDecision).toUpperCase().trim() : null;

    if (!Number.isFinite(stars) || stars < 1 || stars > 5) {
      return res.status(400).json({ success: false, message: 'Rating must be between 1 and 5 stars.' });
    }

    const result = await prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { order_id: orderId } });
      if (!order) return { ok: false, status: 404, message: 'Order not found.' };
      if (order.parent_id !== req.user.id) return { ok: false, status: 403, message: 'Forbidden.' };
      if (order.status !== 'DELIVERED' || !order.driver_id) {
        return { ok: false, status: 400, message: 'Only completed deliveries can be rated.' };
      }

      const rating = await tx.driverRating.create({
        data: {
          order_id: order.order_id,
          parent_id: req.user.id,
          driver_id: order.driver_id,
          stars,
          feedback,
          trial_decision: ['CONTINUE', 'SWITCH'].includes(trialDecision) ? trialDecision : null,
        },
      });

      const driver = await tx.driverDetails.findUnique({ where: { driver_id: order.driver_id } });
      if (driver) {
        const nextCount = (driver.rating_count || 0) + 1;
        const nextAvg = Number((((driver.rating_avg || 5.0) * (driver.rating_count || 0) + stars) / nextCount).toFixed(2));
        await tx.driverDetails.update({
          where: { driver_id: driver.driver_id },
          data: { rating_avg: nextAvg, rating_count: nextCount },
        });
      }

      let sub = await tx.parentSubscription.findUnique({ where: { user_id: req.user.id } });
      if (sub && ['CONTINUE', 'SWITCH'].includes(trialDecision)) {
        sub = await tx.parentSubscription.update({
          where: { id: sub.id },
          data:
            trialDecision === 'SWITCH'
              ? { driver_trial_status: 'SWITCH_REQUESTED', assigned_driver_id: null }
              : { driver_trial_status: 'LOCKED' },
        });
      }

      return { ok: true, rating, subscription: sub };
    });

    if (!result.ok) {
      return res.status(result.status).json({ success: false, message: result.message });
    }
    return res.status(200).json({ success: true, rating: result.rating, subscription: result.subscription });
  } catch (err) {
    if (err?.code === 'P2002') {
      return res.status(409).json({ success: false, message: 'You have already rated this delivery.' });
    }
    console.error('Error rating driver:', err);
    return res.status(500).json({ success: false, message: 'Failed to submit driver rating.' });
  }
};
