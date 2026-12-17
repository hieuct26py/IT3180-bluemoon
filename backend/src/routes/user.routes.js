const express = require('express');
const authMiddleware = require('../middlewares/authMiddleware');
const { validateRequest } = require('../middlewares/validateRequest');
const {
  userIdParamsSchema,
  updateProfileBodySchema,
  listUsersQuerySchema,
  createUserBodySchema,
  updateUserRoleBodySchema,
  updateUserStatusBodySchema,
} = require('../validators/user.validator');
const defaultController = require('../controllers/user.controller');

/**
 * Factory tạo router /api/users với bảo vệ router-level (authenticate + verifyActiveUser).
 */
function createUserRoutes({
  userController = defaultController,
  authenticate = authMiddleware.authenticate,
  verifyActiveUser = authMiddleware.verifyActiveUser,
  requireRole = authMiddleware.requireRole,
} = {}) {
  const router = express.Router();
  router.use(authenticate, verifyActiveUser);

  router.patch(
    '/profile',
    requireRole('ADMIN', 'ACCOUNTANT', 'STAFF'),
    validateRequest({ body: updateProfileBodySchema }),
    userController.updateOwnProfile
  );

  router.get(
    '/',
    requireRole('ADMIN'),
    validateRequest({ query: listUsersQuerySchema }),
    userController.listUsers
  );

  router.post(
    '/',
    requireRole('ADMIN'),
    validateRequest({ body: createUserBodySchema }),
    userController.createUser
  );

  router.patch(
    '/:id/role',
    requireRole('ADMIN'),
    validateRequest({ params: userIdParamsSchema, body: updateUserRoleBodySchema }),
    userController.updateUserRole
  );

  router.patch(
    '/:id/status',
    requireRole('ADMIN'),
    validateRequest({ params: userIdParamsSchema, body: updateUserStatusBodySchema }),
    userController.updateUserStatus
  );

  return router;
}

module.exports = createUserRoutes();
module.exports.createUserRoutes = createUserRoutes;
