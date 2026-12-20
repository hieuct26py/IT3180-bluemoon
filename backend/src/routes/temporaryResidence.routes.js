const express = require('express');
const authMiddleware = require('../middlewares/authMiddleware');
const { validateRequest } = require('../middlewares/validateRequest');
const {
  temporaryResidenceIdParamsSchema,
  listTemporaryResidencesQuerySchema,
  createTemporaryResidenceBodySchema,
  updateTemporaryResidenceBodySchema,
} = require('../validators/temporaryResidence.validator');
const defaultController = require('../controllers/temporaryResidence.controller');

/**
 * Factory tạo router /api/temporary-residences với bảo vệ router-level.
 */
function createTemporaryResidenceRoutes({
  controller = defaultController,
  authenticate = authMiddleware.authenticate,
  verifyActiveUser = authMiddleware.verifyActiveUser,
  requireRole = authMiddleware.requireRole,
} = {}) {
  const router = express.Router();
  router.use(authenticate, verifyActiveUser);

  router.get(
    '/',
    requireRole('ADMIN', 'ACCOUNTANT', 'STAFF'),
    validateRequest({ query: listTemporaryResidencesQuerySchema }),
    controller.listTemporaryResidences
  );

  router.post(
    '/',
    requireRole('ADMIN', 'STAFF'),
    validateRequest({ body: createTemporaryResidenceBodySchema }),
    controller.createTemporaryResidence
  );

  router.patch(
    '/:id',
    requireRole('ADMIN', 'STAFF'),
    validateRequest({
      params: temporaryResidenceIdParamsSchema,
      body: updateTemporaryResidenceBodySchema,
    }),
    controller.updateTemporaryResidence
  );

  return router;
}

module.exports = createTemporaryResidenceRoutes();
module.exports.createTemporaryResidenceRoutes = createTemporaryResidenceRoutes;
