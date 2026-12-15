const express = require('express');
const portalController = require('../controllers/portalController');
const { requireAuth, requireRole } = require('../middleware/authMiddleware');

const driverRouter = express.Router();
driverRouter.get('/', requireAuth, requireRole('ADMIN', 'PARENT'), portalController.listDrivers);
driverRouter.get('/me/wallet', requireAuth, requireRole('DRIVER'), portalController.getDriverWallet);
driverRouter.post(
  '/me/kyc',
  requireAuth,
  requireRole('DRIVER'),
  portalController.uploadKycMiddleware,
  portalController.submitDriverKyc
);
driverRouter.get('/kyc-doc/:filename', requireAuth, requireRole('ADMIN', 'DRIVER'), portalController.getDriverKycDoc);
driverRouter.patch('/me/status', requireAuth, requireRole('DRIVER'), portalController.updateDriverOnlineStatus);
driverRouter.get('/routes', requireAuth, requireRole('DRIVER', 'ADMIN'), portalController.listDriverRoutes);
driverRouter.post('/routes/:subscriptionId/accept', requireAuth, requireRole('DRIVER'), portalController.acceptDriverRoute);
driverRouter.post('/me/withdraw', requireAuth, requireRole('DRIVER'), portalController.withdrawDriverWallet);

const adminRouter = express.Router();
adminRouter.patch('/drivers/:id/verify', requireAuth, requireRole('ADMIN'), portalController.verifyDriverKyc);

const leaveRouter = express.Router();
leaveRouter.get('/', requireAuth, requireRole('PARENT'), portalController.listMyLeaves);
leaveRouter.post('/', requireAuth, requireRole('PARENT'), portalController.applyLeave);
leaveRouter.delete('/:id', requireAuth, requireRole('PARENT'), portalController.cancelLeave);
leaveRouter.get('/tomorrow-skip', requireAuth, requireRole('DRIVER', 'ADMIN'), portalController.getTomorrowSkipList);

const notificationRouter = express.Router();
notificationRouter.get('/', requireAuth, portalController.listNotifications);
notificationRouter.post('/:id/read', requireAuth, portalController.markNotificationRead);
notificationRouter.post('/attendance-reply', requireAuth, requireRole('PARENT'), portalController.replyAttendancePrompt);

const schoolRouter = express.Router();
schoolRouter.get('/approved', portalController.getApprovedSchools);
schoolRouter.get('/pending', requireAuth, requireRole('ADMIN'), portalController.getPendingSchools);
schoolRouter.post('/submit', requireAuth, requireRole('PARENT'), portalController.submitCustomSchool);
schoolRouter.patch('/:id/review', requireAuth, requireRole('ADMIN'), portalController.reviewCustomSchool);

const supportRouter = express.Router();
supportRouter.post('/ai', requireAuth, portalController.aiSupportProxy);
supportRouter.get('/tickets', requireAuth, portalController.listSupportTickets);
supportRouter.post('/tickets', requireAuth, portalController.createSupportTicket);
supportRouter.patch('/tickets/:id', requireAuth, portalController.updateSupportTicket);

module.exports = {
  driverRouter,
  adminRouter,
  leaveRouter,
  notificationRouter,
  schoolRouter,
  supportRouter,
};
