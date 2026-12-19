const express = require('express');
const authMiddleware = require('../middlewares/authMiddleware');
const { validateRequest } = require('../middlewares/validateRequest');
const {
  listVoluntaryCampaignsQuerySchema,
  createVoluntaryCampaignBodySchema,
} = require('../validators/feeType.validator');
const defaultController = require('../controllers/feeType.controller');

/**
 * Factory tạo router /api/voluntary-campaigns thao tác trên FeeType có category = VOLUNTARY (FR-13).
 */
function createVoluntaryCampaignRoutes({
  feeTypeController = defaultController,
  authenticate = authMiddleware.authenticate,
  verifyActiveUser = authMiddleware.verifyActiveUser,
  requireRole = authMiddleware.requireRole,
} = {}) {
  const router = express.Router();
  router.use(authenticate, verifyActiveUser);

  router.get(
    '/',
    requireRole('ADMIN', 'ACCOUNTANT', 'STAFF'),
    validateRequest({ query: listVoluntaryCampaignsQuerySchema }),
    feeTypeController.listVoluntaryCampaigns
  );

  router.post(
    '/',
    requireRole('ADMIN', 'ACCOUNTANT'),
    validateRequest({ body: createVoluntaryCampaignBodySchema }),
    feeTypeController.createVoluntaryCampaign
  );

  return router;
}

module.exports = createVoluntaryCampaignRoutes();
module.exports.createVoluntaryCampaignRoutes = createVoluntaryCampaignRoutes;
