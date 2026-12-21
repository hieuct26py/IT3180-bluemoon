const express = require('express');
const authMiddleware = require('../middlewares/authMiddleware');
const { validateRequest } = require('../middlewares/validateRequest');
const {
  residentIdParamsSchema,
  listResidentsQuerySchema,
  createResidentBodySchema,
  updateResidentBodySchema,
  deleteResidentQuerySchema,
  listResidentHistoryQuerySchema,
} = require('../validators/resident.validator');
const defaultController = require('../controllers/resident.controller');

/**
 * Factory tạo router /api/residents với bảo vệ router-level (authenticate + verifyActiveUser).
 */
function createResidentRoutes({
  residentController = defaultController,
  authenticate = authMiddleware.authenticate,
  verifyActiveUser = authMiddleware.verifyActiveUser,
  requireRole = authMiddleware.requireRole,
} = {}) {
  const router = express.Router();
  router.use(authenticate, verifyActiveUser);

  // Đặt /history trước /:id để tránh route động nuốt path tĩnh
  router.get(
    '/history',
    requireRole('ADMIN', 'ACCOUNTANT', 'STAFF'),
    validateRequest({ query: listResidentHistoryQuerySchema }),
    residentController.listResidentHistory
  );

  router.get(
    '/',
    requireRole('ADMIN', 'ACCOUNTANT', 'STAFF'),
    validateRequest({ query: listResidentsQuerySchema }),
    residentController.listResidents
  );

  router.post(
    '/',
    requireRole('ADMIN', 'STAFF'),
    validateRequest({ body: createResidentBodySchema }),
    residentController.createResident
  );

  router.patch(
    '/:id',
    requireRole('ADMIN', 'STAFF'),
    validateRequest({ params: residentIdParamsSchema, body: updateResidentBodySchema }),
    residentController.updateResident
  );

  router.delete(
    '/:id',
    requireRole('ADMIN', 'STAFF'),
    validateRequest({ params: residentIdParamsSchema, query: deleteResidentQuerySchema }),
    residentController.deleteResident
  );

  return router;
}

module.exports = createResidentRoutes();
module.exports.createResidentRoutes = createResidentRoutes;
