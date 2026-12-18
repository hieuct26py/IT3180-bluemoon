const express = require('express');
const rateLimit = require('express-rate-limit');
const { login, logout, refresh, me, changePassword } = require('../controllers/auth.controller');
const { authenticate, verifyActiveUser } = require('../middlewares/authMiddleware');
const { validateRequest } = require('../middlewares/validateRequest');
const { loginBodySchema, changePasswordBodySchema } = require('../validators/auth.validator');

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    data: null,
    meta: null,
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Bạn đã gửi quá nhiều yêu cầu xác thực, vui lòng thử lại sau ít phút.',
    },
  },
});

const refreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    data: null,
    meta: null,
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Bạn đã gửi quá nhiều yêu cầu làm mới phiên, vui lòng thử lại sau ít phút.',
    },
  },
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
