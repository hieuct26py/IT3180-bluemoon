const express = require('express');
const authMiddleware = require('../middlewares/authMiddleware');
const { validateRequest } = require('../middlewares/validateRequest');
const { authorityExportQuerySchema } = require('../validators/temporaryResidence.validator');
const defaultController = require('../controllers/temporaryResidence.controller');

/**
 * Router tách riêng cho GET /api/residents/authority-export để tránh đụng file resident.routes.js (PR #22).
 */
function createAuthorityExportRoutes({
  controller = defaultController,
  authenticate = authMiddleware.authenticate,
  verifyActiveUser = authMiddleware.verifyActiveUser,
  requireRole = authMiddleware.requireRole,
} = {}) {
  const router = express.Router();
  router.use(authenticate, verifyActiveUser);

  router.get(
    '/',
    requireRole('ADMIN', 'STAFF'),
    validateRequest({ query: authorityExportQuerySchema }),
    controller.exportForAuthority
  );

  return router;
}

module.exports = createAuthorityExportRoutes();
module.exports.createAuthorityExportRoutes = createAuthorityExportRoutes;
