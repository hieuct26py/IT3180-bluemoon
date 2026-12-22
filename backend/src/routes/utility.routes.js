const express = require('express');
const authMiddleware = require('../middlewares/authMiddleware');
const { validateRequest } = require('../middlewares/validateRequest');
const { createMultipartUploadMiddleware } = require('../lib/multipartParser');
const {
  utilityTemplateQuerySchema,
  previewUtilityImportBodySchema,
  commitUtilityImportBodySchema,
} = require('../validators/utility.validator');
const defaultController = require('../controllers/utility.controller');

/**
 * Factory tạo router /api/utilities (v2.0 - FR-23) bảo vệ bởi authenticate + verifyActiveUser + RBAC.
 */
function createUtilityRoutes({
  utilityController = defaultController,
  authenticate = authMiddleware.authenticate,
  verifyActiveUser = authMiddleware.verifyActiveUser,
  requireRole = authMiddleware.requireRole,
  multipartUpload = createMultipartUploadMiddleware(),
} = {}) {
  const router = express.Router();
  router.use(authenticate, verifyActiveUser);

  router.get(
    '/template',
    requireRole('ADMIN', 'ACCOUNTANT'),
    validateRequest({ query: utilityTemplateQuerySchema }),
    utilityController.downloadTemplate
  );

  router.post(
    '/import/preview',
    requireRole('ADMIN', 'ACCOUNTANT'),
    multipartUpload,
    validateRequest({ body: previewUtilityImportBodySchema }),
    utilityController.previewImport
  );

  router.post(
    '/import/commit',
    requireRole('ADMIN', 'ACCOUNTANT'),
    validateRequest({ body: commitUtilityImportBodySchema }),
    utilityController.commitImport
  );

  return router;
}

module.exports = createUtilityRoutes();
module.exports.createUtilityRoutes = createUtilityRoutes;
