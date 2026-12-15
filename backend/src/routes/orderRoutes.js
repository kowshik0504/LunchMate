const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const { requireAuth, requireRole } = require('../middleware/authMiddleware');

router.get('/', requireAuth, orderController.listOrders);
router.post('/', requireAuth, requireRole('PARENT'), orderController.createOrder);
router.post('/:id/accept', requireAuth, requireRole('DRIVER'), orderController.acceptOrder);
router.post('/:id/food-ready', requireAuth, requireRole('PARENT'), orderController.markFoodReady);
router.patch('/:id/status', requireAuth, requireRole('DRIVER'), orderController.updateOrderStatus);
router.post('/:id/location', requireAuth, requireRole('DRIVER'), orderController.updateLocation);
router.post('/:id/verify-pickup-otp', requireAuth, requireRole('DRIVER'), orderController.verifyPickupOtp);
router.post('/:id/verify-gate-otp', requireAuth, requireRole('DRIVER'), orderController.verifyGateOtp);
router.post('/:id/rate', requireAuth, requireRole('PARENT'), orderController.rateOrderDriver);

module.exports = router;
