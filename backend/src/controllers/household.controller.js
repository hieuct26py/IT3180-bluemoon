const { HouseholdService } = require('../services/household.service');
const { sendSuccess } = require('../lib/response');

/**
 * Factory tạo HouseholdController hỗ trợ inject HouseholdService khi Unit Test.
 */
function createHouseholdController(householdService = new HouseholdService()) {
  const listHouseholds = async (req, res, next) => {
    try {
      const { items, meta } = await householdService.listHouseholds(req.query);
      return sendSuccess(res, items, 200, meta);
    } catch (error) {
      return next(error);
    }
  };

  const getHouseholdById = async (req, res, next) => {
    try {
      const result = await householdService.getHouseholdById(req.params.id);
      return sendSuccess(res, result, 200);
    } catch (error) {
      return next(error);
    }
  };

  const createHousehold = async (req, res, next) => {
    try {
      const actorUserId = req.user?.sub || req.user?.userId || null;
      const result = await householdService.createHousehold(req.body, actorUserId);
      return sendSuccess(res, result, 201);
    } catch (error) {
      return next(error);
    }
  };

  const updateHousehold = async (req, res, next) => {
    try {
      const actorUserId = req.user?.sub || req.user?.userId || null;
      const result = await householdService.updateHousehold(req.params.id, req.body, actorUserId);
      return sendSuccess(res, result, 200);
    } catch (error) {
      return next(error);
    }
  };

  const splitHousehold = async (req, res, next) => {
    try {
      const actorUserId = req.user?.sub || req.user?.userId || null;
      const result = await householdService.splitHousehold(req.params.id, req.body, actorUserId);
      return sendSuccess(res, result, 201);
    } catch (error) {
      return next(error);
    }
  };

  const changeHouseholdHead = async (req, res, next) => {
    try {
      const actorUserId = req.user?.sub || req.user?.userId || null;
      const result = await householdService.changeHouseholdHead(
        req.params.id,
        req.body,
        actorUserId
      );
      return sendSuccess(res, result, 200);
    } catch (error) {
      return next(error);
    }
  };

  return {
    listHouseholds,
    getHouseholdById,
    createHousehold,
    updateHousehold,
    splitHousehold,
    changeHouseholdHead,
  };
}

const defaultController = createHouseholdController();

module.exports = {
  createHouseholdController,
  ...defaultController,
};
