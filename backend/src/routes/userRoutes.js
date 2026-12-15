const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { requireAuth, requireRole } = require('../middleware/authMiddleware');

router.post('/register', requireAuth, requireRole('ADMIN'), userController.registerTestUser);
router.post('/sync-parent', requireAuth, requireRole('PARENT'), userController.syncParentProfile);

module.exports = router;
