const { FeeTypeService } = require('../services/feeType.service');
const { sendSuccess } = require('../lib/response');

/**
 * Factory tạo FeeTypeController hỗ trợ inject FeeTypeService khi Unit Test.
 */
function createFeeTypeController(feeTypeService = new FeeTypeService()) {
  const listFeeTypes = async (req, res, next) => {
    try {
      const { items, meta } = await feeTypeService.listFeeTypes(req.query);
      return sendSuccess(res, items, 200, meta);
    } catch (error) {
      return next(error);
    }
  };

  const createFeeType = async (req, res, next) => {
    try {
      const actorUserId = req.user?.sub || req.user?.userId || null;
      const result = await feeTypeService.createFeeType(req.body, actorUserId);
      return sendSuccess(res, result, 201);
    } catch (error) {
      return next(error);
    }
  };

  const updateFeeType = async (req, res, next) => {
    try {
      const actorUserId = req.user?.sub || req.user?.userId || null;
      const result = await feeTypeService.updateFeeType(req.params.id, req.body, actorUserId);
      return sendSuccess(res, result, 200);
    } catch (error) {
      return next(error);
    }
  };

  const deleteFeeType = async (req, res, next) => {
    try {
      const actorUserId = req.user?.sub || req.user?.userId || null;
      const result = await feeTypeService.deleteFeeType(req.params.id, actorUserId);
      return sendSuccess(res, result, 200);
    } catch (error) {
      return next(error);
    }
  };

  const listVoluntaryCampaigns = async (req, res, next) => {
    try {
      const { items, meta } = await feeTypeService.listVoluntaryCampaigns(req.query);
      return sendSuccess(res, items, 200, meta);
    } catch (error) {
      return next(error);
    }
  };

  const createVoluntaryCampaign = async (req, res, next) => {
    try {
      const actorUserId = req.user?.sub || req.user?.userId || null;
      const result = await feeTypeService.createVoluntaryCampaign(req.body, actorUserId);
      return sendSuccess(res, result, 201);
    } catch (error) {
      return next(error);
    }
  };

  return {
    listFeeTypes,
    createFeeType,
    updateFeeType,
    deleteFeeType,
    listVoluntaryCampaigns,
    createVoluntaryCampaign,
  };
}

const defaultController = createFeeTypeController();

module.exports = {
  createFeeTypeController,
  ...defaultController,
};
