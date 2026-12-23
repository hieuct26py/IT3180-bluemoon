const express = require('express');
const { login, logout, refresh, me, changePassword } = require('../controllers/auth.controller');
const { authenticate, verifyActiveUser } = require('../middlewares/authMiddleware');
const { createAuthRateLimiter } = require('../middlewares/security');
const { validateRequest } = require('../middlewares/validateRequest');
const { loginBodySchema, changePasswordBodySchema } = require('../validators/auth.validator');

const router = express.Router();

const authLimiter = createAuthRateLimiter();

const refreshLimiter = createAuthRateLimiter({
  max: 30,
  errorMessage: 'Bạn đã gửi quá nhiều yêu cầu làm mới phiên, vui lòng thử lại sau ít phút.',
});

router.post('/login', authLimiter, validateRequest({ body: loginBodySchema }), login);
router.post('/logout', logout);
router.post('/refresh', refreshLimiter, refresh);
router.get('/me', authenticate, verifyActiveUser, me);
router.patch(
  '/change-password',
  authLimiter,
  authenticate,
  verifyActiveUser,
  validateRequest({ body: changePasswordBodySchema }),
  changePassword
);

module.exports = router;
