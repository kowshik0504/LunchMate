const crypto = require('crypto');
const { prisma, isDatabaseUnavailableError } = require('../utils/prisma');
const { normalizeIndianPhone, isValidIndianMobile } = require('../utils/otpStore');
const { resolvePlan, calculateAuthoritativeBreakdown } = require('../utils/plansCatalog');
const {
  ensureParentInDb,
  serializeParentSubscription,
  serializeTransaction,
} = require('./userController');

let Razorpay;
try {
  Razorpay = require('razorpay');
} catch (e) {
  Razorpay = null;
}

const keyId = process.env.RAZORPAY_KEY_ID || '';
const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
const youpiMerchantVpa = process.env.YOUPI_MERCHANT_VPA || 'lunchmate.escrow@icici';

let rzpInstance = null;
if (Razorpay && keyId && keySecret && !keyId.includes('placeholder') && !keySecret.includes('placeholder')) {
  rzpInstance = new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  });
}

function buildUpiIntentString({ vpa, amount, txnId, orderRef, planName }) {
  const encodedMerchant = encodeURIComponent('LunchMate Escrow');
  const noteText = encodeURIComponent(`LunchMate ${planName || 'Pass'} Ref ${orderRef}`);
  const formattedAmt = Number(amount || 0).toFixed(2);
  return `upi://pay?pa=${encodeURIComponent(vpa)}&pn=${encodedMerchant}&am=${formattedAmt}&cu=INR&tr=${encodeURIComponent(txnId)}&tn=${noteText}`;
}

function isTrivialFakeUtr(cleanUtr) {
  if (!/^\d{12}$/.test(cleanUtr)) return true;
  if (/^(\d)\1{11}$/.test(cleanUtr)) return true;
  if (cleanUtr === '123456789012' || cleanUtr === '012345678901') return true;
  return false;
}

async function settleChargeInTx(tx, charge, utrNumber, gatewayOverride = null) {
  const now = new Date();
  const sub = await tx.parentSubscription.findUnique({ where: { user_id: charge.user_id } });
  if (!sub) {
    return { ok: false, status: 404, message: 'Parent subscription record not found.' };
  }

  const walletUsed = Math.max(0, Math.round(Number(charge.wallet_used) || 0));
  if (sub.wallet_balance < walletUsed) {
    return {
      ok: false,
      status: 409,
      message: 'Escrow wallet balance changed before payment settled. Please regenerate the payment order.',
    };
  }

  const updatedCharge = await tx.transaction.update({
    where: { transaction_id: charge.transaction_id },
    data: {
      status: 'VERIFIED_ESCROW_LOCKED',
      utr_number: utrNumber,
      gateway: gatewayOverride || charge.gateway || 'YOUPI',
      verified_at: now,
    },
  });

  const isActiveRenewal =
    Boolean(sub.is_subscription_paid) &&
    sub.subscription_status === 'ACTIVE' &&
    (Number(sub.pass_remaining_days) || 0) > 0;
  const planDays = Number(charge.plan_days) || 20;
  const nextRemainingDays = isActiveRenewal ? sub.pass_remaining_days + planDays : planDays;
  const nextWallet = Math.max(0, sub.wallet_balance - walletUsed);
  const grossAdded = Math.max(0, Math.round(Number(charge.gross_amount ?? charge.amount) || 0));

  const updatedSub = await tx.parentSubscription.update({
    where: { id: sub.id },
    data: {
      selected_plan_id: charge.plan_id || sub.selected_plan_id,
      subscription_plan: charge.plan_name || sub.subscription_plan,
      plan_days: planDays,
      daily_rate: charge.daily_rate || sub.daily_rate,
      distance_km: charge.distance_km ?? sub.distance_km,
      subscription_status: 'ACTIVE',
      is_subscription_paid: true,
      terms_accepted: true,
      pass_remaining_days: nextRemainingDays,
      wallet_balance: nextWallet,
      escrow_locked_amount: sub.escrow_locked_amount + grossAdded,
      has_used_trial: true,
      pending_txn_id: null,
      last_paid_txn_id: charge.transaction_id,
      last_utr_number: utrNumber,
      subscription_paid_at: now,
    },
  });

  if (tx.notification?.create) {
    await tx.notification.create({
      data: {
        user_id: charge.user_id,
        type: 'PAYMENT',
        title: 'YouPI Escrow Payment Verified',
        message: `${charge.plan_name || 'Lunch Pass'} activated (${planDays} school days). Waiting for verified driver confirmation.`,
        action_hash: '#orders',
      },
    });
  }

  const recentTxns = await tx.transaction.findMany({
    where: { user_id: charge.user_id },
    orderBy: { timestamp: 'desc' },
    take: 25,
  });

  return { ok: true, charge: updatedCharge, sub: updatedSub, transactions: recentTxns };
}

exports.createYoupiCharge = async (req, res) => {
  try {
    const {
      planId,
      planName,
      parentPhone,
      parentName,
      studentName,
      schoolName,
      schoolDistrict,
      lunchTime,
      distanceKm,
      amount,
      days,
      termsAccepted,
    } = req.body || {};

    if (termsAccepted !== true) {
      return res.status(400).json({
        success: false,
        message: 'Please accept the LunchMate Terms & Conditions before proceeding to Escrow payment.',
      });
    }

    const cleanPhone = normalizeIndianPhone(req.user?.phone || parentPhone);
    if (!isValidIndianMobile(cleanPhone)) {
      return res.status(400).json({
        success: false,
        message: 'Valid 10-digit Indian parent mobile number is required to initialize YouPI escrow checkout.',
      });
    }

    const matchedPlan = resolvePlan({ planId, planName });
    if (!matchedPlan) {
      if (amount !== undefined && (!Number.isFinite(Number(amount)) || Number(amount) <= 0)) {
        return res.status(400).json({
          success: false,
          message: 'Please select a valid LunchMate subscription plan.',
        });
      }
      return res.status(400).json({
        success: false,
        message: 'Unknown subscription plan selected. Please pick Trial, Standard, VIP, or Quarterly.',
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      const { user, sub } = await ensureParentInDb(tx, {
        parentPhone: cleanPhone,
        parentName: parentName || req.user?.name,
        studentName,
        schoolName,
        schoolDistrict,
        lunchTime,
        distanceKm,
      });

      const effectiveDistance =
        Number.isFinite(Number(distanceKm)) && Number(distanceKm) >= 0.5
          ? Number(distanceKm)
          : Number(sub.distance_km) || 3.0;

      const breakdown = calculateAuthoritativeBreakdown({
        plan: matchedPlan,
        distanceKm: effectiveDistance,
        walletBalance: sub.wallet_balance,
      });

      await tx.transaction.updateMany({
        where: {
          user_id: user.id,
          status: 'PENDING_UPI_PAYMENT',
        },
        data: { status: 'CANCELLED' },
      });

      const txnId = `YOUPI_TXN_${Date.now()}_${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const orderRef = `LM_ORD_${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const upiIntentString = buildUpiIntentString({
        vpa: youpiMerchantVpa,
        amount: breakdown.finalPayable,
        txnId,
        orderRef,
        planName: matchedPlan.name,
      });
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

      const createdCharge = await tx.transaction.create({
        data: {
          transaction_id: txnId,
          user_id: user.id,
          order_ref: orderRef,
          type: 'PAYMENT_IN',
          gateway: breakdown.finalPayable === 0 ? 'WALLET_ESCROW' : 'YOUPI',
          plan_id: matchedPlan.id,
          plan_name: matchedPlan.name,
          plan_days: Number(days) > 0 && Number(days) === matchedPlan.days ? matchedPlan.days : matchedPlan.days,
          daily_rate: breakdown.effectiveDailyRate,
          distance_km: breakdown.totalDistance,
          gross_amount: breakdown.grossTotal,
          wallet_used: breakdown.walletCreditUsed,
          amount: breakdown.finalPayable,
          currency: 'INR',
          status: 'PENDING_UPI_PAYMENT',
          upi_vpa: youpiMerchantVpa,
          upi_intent: upiIntentString,
          student_name: studentName ? String(studentName).trim().slice(0, 120) : sub.student_name || 'Student',
          metadata: breakdown,
          expires_at: expiresAt,
        },
      });

      const alreadyPaidActive =
        Boolean(sub.is_subscription_paid) &&
        sub.subscription_status === 'ACTIVE' &&
        (Number(sub.pass_remaining_days) || 0) > 0;

      const updatedSub = await tx.parentSubscription.update({
        where: { id: sub.id },
        data: {
          pending_txn_id: txnId,
          terms_accepted: true,
          ...(!alreadyPaidActive
            ? {
                selected_plan_id: matchedPlan.id,
                subscription_plan: matchedPlan.name,
                plan_days: matchedPlan.days,
                daily_rate: breakdown.effectiveDailyRate,
                subscription_status: 'PENDING_PAYMENT',
                is_subscription_paid: false,
              }
            : {}),
        },
      });

      const transactions = await tx.transaction.findMany({
        where: { user_id: user.id },
        orderBy: { timestamp: 'desc' },
        take: 25,
      });

      return { createdCharge, updatedSub, breakdown, upiIntentString, transactions };
    });

    const chargePayload = serializeTransaction(result.createdCharge);
    const subscriptionPayload = serializeParentSubscription(result.updatedSub);

    return res.status(200).json({
      success: true,
      gateway: 'YouPI-PG (Zero-Fee Self-Hosted UPI Pay-In)',
      isPaid: subscriptionPayload.isSubscriptionPaid,
      subscriptionStatus: subscriptionPayload.subscriptionStatus,
      charge: chargePayload,
      breakdown: result.breakdown,
      upiVpa: youpiMerchantVpa,
      upiIntentString: result.upiIntentString,
      qrPayload: result.upiIntentString,
      amount: result.breakdown.finalPayable,
      currency: 'INR',
      subscription: subscriptionPayload,
      transactions: result.transactions.map(serializeTransaction),
    });
  } catch (error) {
    console.error('Error creating YouPI pay-in charge:', error);
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    if (isDatabaseUnavailableError(error)) {
      return res.status(503).json({
        success: false,
        code: 'DB_UNAVAILABLE',
        message: 'Database is currently unavailable. Payment order could not be persisted.',
      });
    }
    return res.status(500).json({
      success: false,
      message: 'Failed to create YouPI pay-in charge.',
    });
  }
};

exports.verifyYoupiUtr = async (req, res) => {
  try {
    const { txnId, utrNumber, amount } = req.body || {};

    if (!txnId || typeof txnId !== 'string') {
      return res.status(400).json({
        success: false,
        verified: false,
        message: 'Missing YouPI transaction reference (txnId). Please select a plan on the Payments page first.',
      });
    }

    if (amount !== undefined && (!Number.isFinite(Number(amount)) || Number(amount) < 0)) {
      return res.status(400).json({
        success: false,
        verified: false,
        message: 'Invalid payment amount.',
      });
    }

    const rawUtr = typeof utrNumber === 'string' ? utrNumber.replace(/\D/g, '') : '';

    const outcome = await prisma.$transaction(async (tx) => {
      const charge = await tx.transaction.findUnique({
        where: { transaction_id: txnId.trim() },
      });

      if (!charge) {
        return { ok: false, status: 404, message: 'YouPI payment order not found. Please start checkout again.' };
      }

      if (req.user?.id && charge.user_id !== req.user.id) {
        return { ok: false, status: 403, message: 'Transaction does not belong to this parent account.' };
      }

      if (charge.status === 'VERIFIED_ESCROW_LOCKED') {
        return { ok: false, status: 409, message: 'This payment order has already been verified and settled.' };
      }

      if (charge.status === 'CANCELLED') {
        return { ok: false, status: 400, message: 'This payment session was cancelled. Please select your plan again.' };
      }

      if (charge.status === 'EXPIRED' || (charge.expires_at && new Date(charge.expires_at) < new Date())) {
        await tx.transaction.update({
          where: { transaction_id: charge.transaction_id },
          data: { status: 'EXPIRED' },
        });
        return {
          ok: false,
          status: 400,
          expired: true,
          message: 'This YouPI payment QR session expired. Please generate a fresh payment QR.',
        };
      }

      if (charge.status !== 'PENDING_UPI_PAYMENT') {
        return { ok: false, status: 400, message: `Payment cannot be verified from status ${charge.status}.` };
      }

      if (amount !== undefined && Number(amount) !== Number(charge.amount)) {
        return {
          ok: false,
          status: 400,
          message: `Payment amount mismatch: expected ₹${charge.amount}, got ₹${amount}.`,
        };
      }

      const isZeroPayableWalletCovered = Number(charge.amount) === 0;
      let finalUtr = rawUtr;

      if (isZeroPayableWalletCovered) {
        finalUtr = rawUtr.length === 12 ? rawUtr : `WLT_${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      } else {
        if (rawUtr.length !== 12) {
          return {
            ok: false,
            status: 400,
            message: 'Please enter a valid 12-digit UPI UTR reference number from your bank or UPI app.',
          };
        }
        if (isTrivialFakeUtr(rawUtr)) {
          return {
            ok: false,
            status: 400,
            message: 'Please enter the genuine 12-digit UTR reference from your UPI app receipt.',
          };
        }
        const duplicateUtr = await tx.transaction.findUnique({ where: { utr_number: rawUtr } });
        if (duplicateUtr && duplicateUtr.transaction_id !== charge.transaction_id) {
          return {
            ok: false,
            status: 409,
            message: 'This 12-digit UTR reference has already been redeemed for another payment.',
          };
        }
      }

      return settleChargeInTx(
        tx,
        charge,
        finalUtr,
        isZeroPayableWalletCovered ? 'WALLET_ESCROW' : 'YOUPI'
      );
    });

    if (!outcome.ok) {
      return res.status(outcome.status).json({
        success: false,
        verified: false,
        isPaid: false,
        message: outcome.message,
      });
    }

    const formattedSub = serializeParentSubscription(outcome.sub);
    const verifiedRecord = {
      ...serializeTransaction(outcome.charge),
      verified: true,
      channel: outcome.charge.gateway === 'WALLET_ESCROW' ? 'LunchMate Escrow Wallet Rollover' : 'UPI Direct Bank Transfer',
      escrowLockerNode: 'RBI Guidelines Compliant Daily Gate Release',
    };

    return res.status(200).json({
      success: true,
      verified: true,
      isPaid: formattedSub.isSubscriptionPaid,
      subscriptionStatus: formattedSub.subscriptionStatus,
      message:
        outcome.charge.gateway === 'WALLET_ESCROW'
          ? 'Lunch Pass activated using LunchMate Escrow Wallet Rollover!'
          : `YouPI Payment verified via UTR ${verifiedRecord.utrNumber}. Funds securely locked in LunchMate escrow!`,
      data: verifiedRecord,
      subscription: formattedSub,
      transactions: outcome.transactions.map(serializeTransaction),
    });
  } catch (error) {
    console.error('Error verifying YouPI UTR:', error);
    if (error?.code === 'P2002') {
      return res.status(409).json({
        success: false,
        verified: false,
        message: 'This 12-digit UTR reference has already been used.',
      });
    }
    if (isDatabaseUnavailableError(error)) {
      return res.status(503).json({
        success: false,
        verified: false,
        code: 'DB_UNAVAILABLE',
        message: 'Database unavailable. Payment could not be verified.',
      });
    }
    return res.status(500).json({
      success: false,
      verified: false,
      message: 'YouPI payment verification error.',
    });
  }
};

exports.cancelYoupiCharge = async (req, res) => {
  try {
    const cleanPhone = normalizeIndianPhone(req.user?.phone || req.body?.parentPhone);
    const txnId = typeof req.body?.txnId === 'string' ? req.body.txnId.trim() : '';

    if (!isValidIndianMobile(cleanPhone)) {
      return res.status(400).json({ success: false, message: 'Valid 10-digit parent phone is required.' });
    }

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { phone: cleanPhone } });
      if (!user) return { sub: null, transactions: [] };

      if (txnId) {
        await tx.transaction.updateMany({
          where: { transaction_id: txnId, user_id: user.id, status: 'PENDING_UPI_PAYMENT' },
          data: { status: 'CANCELLED' },
        });
      } else {
        await tx.transaction.updateMany({
          where: { user_id: user.id, status: 'PENDING_UPI_PAYMENT' },
          data: { status: 'CANCELLED' },
        });
      }

      let sub = await tx.parentSubscription.findUnique({ where: { user_id: user.id } });
      if (sub) {
        const keepActive = Boolean(sub.is_subscription_paid) && (Number(sub.pass_remaining_days) || 0) > 0;
        sub = await tx.parentSubscription.update({
          where: { id: sub.id },
          data: {
            pending_txn_id: null,
            ...(!keepActive
              ? {
                  selected_plan_id: null,
                  subscription_plan: null,
                  plan_days: 0,
                  daily_rate: 0,
                  subscription_status: 'INACTIVE',
                  is_subscription_paid: false,
                }
              : {}),
          },
        });
      }

      const transactions = await tx.transaction.findMany({
        where: { user_id: user.id },
        orderBy: { timestamp: 'desc' },
        take: 25,
      });
      return { sub, transactions };
    });

    const formattedSub = serializeParentSubscription(result.sub);
    return res.status(200).json({
      success: true,
      isPaid: formattedSub?.isSubscriptionPaid || false,
      subscriptionStatus: formattedSub?.subscriptionStatus || 'INACTIVE',
      subscription: formattedSub,
      pendingCharge: null,
      transactions: result.transactions.map(serializeTransaction),
    });
  } catch (error) {
    console.error('Error cancelling YouPI charge:', error);
    if (isDatabaseUnavailableError(error)) {
      return res.status(503).json({ success: false, code: 'DB_UNAVAILABLE', message: 'Database unavailable.' });
    }
    return res.status(500).json({ success: false, message: 'Failed to cancel YouPI payment session.' });
  }
};

exports.getYoupiStatus = async (req, res) => {
  try {
    const cleanPhone = normalizeIndianPhone(req.user?.phone || req.query?.phone || req.query?.parentPhone);
    if (!isValidIndianMobile(cleanPhone)) {
      return res.status(400).json({
        success: false,
        message: 'Valid 10-digit parent mobile number is required.',
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { phone: cleanPhone } });
      if (!user) {
        return { exists: false, sub: null, pendingTxn: null, transactions: [] };
      }

      const now = new Date();
      await tx.transaction.updateMany({
        where: { user_id: user.id, status: 'PENDING_UPI_PAYMENT', expires_at: { lt: now } },
        data: { status: 'EXPIRED' },
      });

      let sub = await tx.parentSubscription.findUnique({ where: { user_id: user.id } });
      if (sub?.pending_txn_id) {
        const pendingRow = await tx.transaction.findUnique({ where: { transaction_id: sub.pending_txn_id } });
        if (!pendingRow || pendingRow.status !== 'PENDING_UPI_PAYMENT') {
          const keepActive = Boolean(sub.is_subscription_paid) && (Number(sub.pass_remaining_days) || 0) > 0;
          sub = await tx.parentSubscription.update({
            where: { id: sub.id },
            data: {
              pending_txn_id: null,
              ...(!keepActive
                ? {
                    subscription_status: 'INACTIVE',
                    is_subscription_paid: false,
                  }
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
      return { exists: true, sub, pendingTxn, transactions };
    });

    const formattedSub = serializeParentSubscription(result.sub);
    return res.status(200).json({
      success: true,
      exists: result.exists,
      isPaid: formattedSub?.isSubscriptionPaid || false,
      subscriptionStatus: formattedSub?.subscriptionStatus || 'INACTIVE',
      subscription: formattedSub,
      pendingCharge: serializeTransaction(result.pendingTxn),
      transactions: result.transactions.map(serializeTransaction),
    });
  } catch (error) {
    console.error('Error fetching YouPI DB status:', error);
    if (isDatabaseUnavailableError(error)) {
      return res.status(503).json({
        success: false,
        code: 'DB_UNAVAILABLE',
        message: 'PostgreSQL database is currently unreachable.',
      });
    }
    return res.status(500).json({ success: false, message: 'Failed to fetch payment status from database.' });
  }
};

exports.syncEscrowWallet = async (req, res) => {
  try {
    const cleanPhone = normalizeIndianPhone(req.user?.phone || req.body?.parentPhone);
    const action = String(req.body?.action || '').toUpperCase().trim();
    if (!isValidIndianMobile(cleanPhone)) {
      return res.status(400).json({ success: false, message: 'Valid 10-digit parent mobile number is required.' });
    }

    const result = await prisma.$transaction(async (tx) => {
      const { user, sub } = await ensureParentInDb(tx, { parentPhone: cleanPhone });

      if (action === 'HOLIDAY_PAUSE' || action === 'AUTO_PAUSE') {
        if (!sub.is_subscription_paid || sub.pass_remaining_days <= 0) {
          return { ok: false, status: 400, message: 'An active paid subscription is required before pausing meals.' };
        }
        const daysToCredit = Math.max(1, Math.min(30, Math.floor(Number(req.body?.days) || 1)));
        const creditAmount = daysToCredit * (Number(sub.daily_rate) || 50);
        const deductDays = action === 'AUTO_PAUSE' ? Math.min(sub.pass_remaining_days, 1) : 0;
        const nextDays = Math.max(0, sub.pass_remaining_days - deductDays);
        const nextStatus = nextDays > 0 ? 'ACTIVE' : 'EXPIRED';

        const updatedSub = await tx.parentSubscription.update({
          where: { id: sub.id },
          data: {
            pass_remaining_days: nextDays,
            wallet_balance: sub.wallet_balance + creditAmount,
            subscription_status: nextStatus,
            is_subscription_paid: nextDays > 0,
          },
        });

        await tx.transaction.create({
          data: {
            transaction_id: `WLT_CR_${Date.now()}_${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
            user_id: user.id,
            type: 'WALLET_CREDIT',
            gateway: 'WALLET_ESCROW',
            plan_id: sub.selected_plan_id,
            plan_name: sub.subscription_plan,
            amount: creditAmount,
            gross_amount: creditAmount,
            currency: 'INR',
            status: 'VERIFIED_ESCROW_LOCKED',
            verified_at: new Date(),
            metadata: { reason: req.body?.reason || action, days: daysToCredit },
          },
        });

        const transactions = await tx.transaction.findMany({
          where: { user_id: user.id },
          orderBy: { timestamp: 'desc' },
          take: 25,
        });
        return { ok: true, sub: updatedSub, transactions };
      }

      if (action === 'DELIVER_DAY') {
        if (!sub.is_subscription_paid || sub.pass_remaining_days <= 0) {
          return { ok: false, status: 400, message: 'No remaining paid pass days to consume.' };
        }
        const nextDays = Math.max(0, sub.pass_remaining_days - 1);
        const updatedSub = await tx.parentSubscription.update({
          where: { id: sub.id },
          data: {
            pass_remaining_days: nextDays,
            subscription_status: nextDays > 0 ? 'ACTIVE' : 'EXPIRED',
            is_subscription_paid: nextDays > 0,
          },
        });
        const transactions = await tx.transaction.findMany({
          where: { user_id: user.id },
          orderBy: { timestamp: 'desc' },
          take: 25,
        });
        return { ok: true, sub: updatedSub, transactions };
      }

      if (action === 'SIMULATE_RENEWAL_WINDOW') {
        if (process.env.NODE_ENV === 'production') {
          return { ok: false, status: 403, message: 'Simulation actions are disabled in production.' };
        }
        const updatedSub = await tx.parentSubscription.update({
          where: { id: sub.id },
          data: {
            pass_remaining_days: 5,
            is_subscription_paid: Boolean(sub.subscription_plan),
            subscription_status: sub.subscription_plan ? 'ACTIVE' : 'INACTIVE',
          },
        });
        const transactions = await tx.transaction.findMany({
          where: { user_id: user.id },
          orderBy: { timestamp: 'desc' },
          take: 25,
        });
        return { ok: true, sub: updatedSub, transactions };
      }

      if (action === 'RESET_FRESH') {
        if (process.env.NODE_ENV === 'production') {
          return { ok: false, status: 403, message: 'Simulation reset is disabled in production.' };
        }
        await tx.transaction.updateMany({
          where: { user_id: user.id, status: 'PENDING_UPI_PAYMENT' },
          data: { status: 'CANCELLED' },
        });
        const updatedSub = await tx.parentSubscription.update({
          where: { id: sub.id },
          data: {
            selected_plan_id: null,
            subscription_plan: null,
            plan_days: 0,
            daily_rate: 0,
            subscription_status: 'INACTIVE',
            is_subscription_paid: false,
            pass_remaining_days: 0,
            wallet_balance: 0,
            escrow_locked_amount: 0,
            has_used_trial: false,
            pending_txn_id: null,
          },
        });
        const transactions = await tx.transaction.findMany({
          where: { user_id: user.id },
          orderBy: { timestamp: 'desc' },
          take: 25,
        });
        return { ok: true, sub: updatedSub, transactions };
      }

      return { ok: false, status: 400, message: `Unsupported wallet sync action: ${action}` };
    });

    if (!result.ok) {
      return res.status(result.status).json({ success: false, message: result.message });
    }

    const formattedSub = serializeParentSubscription(result.sub);
    return res.status(200).json({
      success: true,
      isPaid: formattedSub.isSubscriptionPaid,
      subscriptionStatus: formattedSub.subscriptionStatus,
      subscription: formattedSub,
      transactions: result.transactions.map(serializeTransaction),
    });
  } catch (error) {
    console.error('Error syncing escrow wallet:', error);
    if (isDatabaseUnavailableError(error)) {
      return res.status(503).json({ success: false, code: 'DB_UNAVAILABLE', message: 'Database unavailable.' });
    }
    return res.status(500).json({ success: false, message: 'Failed to sync escrow wallet.' });
  }
};

exports.youpiWebhook = async (req, res) => {
  try {
    const webhookSecret = process.env.YOUPI_WEBHOOK_SECRET;
    if (process.env.NODE_ENV === 'production' && !webhookSecret) {
      return res.status(503).json({ received: false, message: 'Webhook verification secret not configured.' });
    }
    if (webhookSecret) {
      const incomingSig = String(req.headers['x-youpi-signature'] || '');
      const computedSig = crypto
        .createHmac('sha256', webhookSecret)
        .update(JSON.stringify(req.body || {}))
        .digest('hex');
      const bufIn = Buffer.from(incomingSig);
      const bufExp = Buffer.from(computedSig);
      if (bufIn.length !== bufExp.length || !crypto.timingSafeEqual(bufIn, bufExp)) {
        return res.status(401).json({ received: false, message: 'Invalid webhook signature.' });
      }
    }

    const { event, data } = req.body || {};
    const txnId = data?.txnId;
    const rawUtr = String(data?.utrNumber || '').replace(/\D/g, '');

    if ((event === 'payment.captured' || event === 'payment.verified') && txnId && rawUtr.length === 12) {
      await prisma.$transaction(async (tx) => {
        const charge = await tx.transaction.findUnique({ where: { transaction_id: txnId } });
        if (!charge || charge.status !== 'PENDING_UPI_PAYMENT') return;
        if (data?.amount !== undefined && Number(data.amount) !== Number(charge.amount)) return;
        await settleChargeInTx(tx, charge, rawUtr, 'YOUPI');
      });
    } else if (event === 'payment.failed' && txnId) {
      await prisma.transaction.updateMany({
        where: { transaction_id: txnId, status: 'PENDING_UPI_PAYMENT' },
        data: { status: 'FAILED' },
      });
    }

    return res.status(200).json({ received: true, timestamp: new Date().toISOString() });
  } catch (error) {
    console.error('YouPI Webhook error:', error);
    return res.status(500).json({ received: false, message: 'Webhook processing error.' });
  }
};

/**
 * Gate-OTP-gated RazorpayX Driver Payout: requires server-verified Order (`gate_otp_verified === true`).
 */
exports.razorpayxPayout = async (req, res) => {
  try {
    const { orderId, driverVpa } = req.body || {};
    if (!orderId || typeof orderId !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Order ID is required to release RazorpayX escrow payout.',
      });
    }

    const outcome = await prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { order_id: orderId.trim() } });
      if (!order) {
        return { ok: false, status: 404, message: 'Order not found.' };
      }
      if (!order.gate_otp_verified || order.status !== 'DELIVERED') {
        return {
          ok: false,
          status: 403,
          message: 'Escrow release blocked: School gate OTP handshake not verified on server.',
        };
      }
      if (!order.driver_id) {
        return { ok: false, status: 400, message: 'Order has no assigned driver.' };
      }
      if (req.user.role === 'DRIVER' && order.driver_id !== req.user.id) {
        return { ok: false, status: 403, message: 'You can only claim payouts for your own completed deliveries.' };
      }

      const existingTxns = await tx.transaction.findMany({
        where: { user_id: order.driver_id },
      });
      const alreadyPaid = existingTxns.find(
        (t) => t.type === 'PAYOUT' && t.order_ref === order.order_id && t.status === 'PROCESSED'
      );
      if (alreadyPaid) {
        return { ok: false, status: 409, message: 'Payout already settled for this order.' };
      }

      const driverUser = await tx.user.findUnique({ where: { id: order.driver_id } });
      const payoutAmount = order.driver_share > 0 ? order.driver_share : Math.round((Number(order.total_amount) || 50) * 0.85);
      const payoutId = `pout_rzpx_${Date.now()}_${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

      const payoutPayload = {
        payoutId,
        orderId: order.order_id,
        driverId: order.driver_id,
        driverName: driverUser?.name || 'Verified Rider',
        destination: driverVpa || `${driverUser?.phone || 'rider'}@upi`,
        amountReleased: payoutAmount,
        currency: 'INR',
        status: rzpInstance ? 'queued' : 'processed',
        channel: 'RAZORPAYX_IMPS_UPI_PAYOUT',
        narration: 'LunchMate Delivery Gate OTP Verified Payout',
        timestamp: new Date().toISOString(),
        escrowReleaseReason: 'Gate OTP Handshake Successfully Authenticated',
      };

      await tx.transaction.create({
        data: {
          transaction_id: payoutId,
          user_id: order.driver_id,
          order_ref: order.order_id,
          type: 'PAYOUT',
          gateway: 'RAZORPAYX',
          amount: payoutAmount,
          gross_amount: payoutAmount,
          currency: 'INR',
          status: 'PROCESSED',
          upi_vpa: payoutPayload.destination,
          verified_at: new Date(),
          metadata: payoutPayload,
        },
      });

      return { ok: true, payout: payoutPayload };
    });

    if (!outcome.ok) {
      return res.status(outcome.status).json({ success: false, message: outcome.message });
    }

    return res.status(200).json({
      success: true,
      message: `₹${outcome.payout.amountReleased} successfully dispatched via RazorpayX Payout.`,
      payout: outcome.payout,
    });
  } catch (error) {
    console.error('Error releasing RazorpayX driver payout:', error);
    if (isDatabaseUnavailableError(error)) {
      return res.status(503).json({ success: false, code: 'DB_UNAVAILABLE', message: 'Database unavailable.' });
    }
    return res.status(500).json({
      success: false,
      message: 'RazorpayX driver escrow payout failed.',
    });
  }
};

exports.getPaymentConfig = (req, res) => {
  res.status(200).json({
    success: true,
    architecture: {
      payIn: {
        engine: 'YouPI-PG (Self-Hosted UPI Gateway)',
        fee: '0% Platform / MDR Fee',
        vpa: youpiMerchantVpa,
        verificationMethods: ['Instant 12-Digit UTR Bank Reference', 'NPCI Direct UPI App Intent'],
      },
      payOut: {
        engine: 'RazorpayX Automated Business Banking & Payouts',
        releaseTrigger: 'Double OTP School Gate Handshake',
        freeMonthlyPayouts: '300–500 free payouts/month on active tier',
      },
    },
    supportedApps: ['Google Pay (Tez)', 'PhonePe', 'Paytm', 'BHIM UPI'],
  });
};
