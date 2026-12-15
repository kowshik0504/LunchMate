const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');
const { requireAuth, requireRole } = require('../middleware/authMiddleware');

// ─── YOUPI PAY-IN ROUTES (Parent Authenticated + Signed Webhook) ───
router.post('/youpi/select-plan', requireAuth, requireRole('PARENT'), paymentController.createYoupiCharge);
router.post('/youpi/create-charge', requireAuth, requireRole('PARENT'), paymentController.createYoupiCharge);
router.post('/youpi/verify-utr', requireAuth, requireRole('PARENT'), paymentController.verifyYoupiUtr);
router.post('/youpi/cancel-charge', requireAuth, requireRole('PARENT'), paymentController.cancelYoupiCharge);
router.get('/youpi/status', requireAuth, requireRole('PARENT'), paymentController.getYoupiStatus);
router.post('/youpi/webhook', paymentController.youpiWebhook);

// ─── ESCROW WALLET & PASS DAY SYNC ───
router.post('/wallet/sync', requireAuth, requireRole('PARENT'), paymentController.syncEscrowWallet);

// ─── RAZORPAYX PAY-OUT ROUTES (Gate-OTP Verified Only) ───
router.post('/razorpayx/payout', requireAuth, requireRole('DRIVER', 'ADMIN'), paymentController.razorpayxPayout);

// ─── GENERAL CONFIGURATION & STATUS ───
router.get('/config', paymentController.getPaymentConfig);

module.exports = router;
