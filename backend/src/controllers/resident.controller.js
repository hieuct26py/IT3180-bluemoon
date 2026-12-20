const { ResidentService } = require('../services/resident.service');
const { sendSuccess } = require('../lib/response');

/**
 * Factory tạo ResidentController hỗ trợ inject ResidentService khi Unit Test.
 */
function createResidentController(residentService = new ResidentService()) {
  const listResidents = async (req, res, next) => {
    try {
      const { items, meta } = await residentService.listResidents(req.query);
      return sendSuccess(res, items, 200, meta);
    } catch (error) {
      return next(error);
    }
  };

  const createResident = async (req, res, next) => {
    try {
      const actorUserId = req.user?.sub || req.user?.userId || null;
      const result = await residentService.createResident(req.body, actorUserId);
      return sendSuccess(res, result, 201);
    } catch (error) {
      return next(error);
    }
  };

  const updateResident = async (req, res, next) => {
    try {
      const actorUserId = req.user?.sub || req.user?.userId || null;
      const result = await residentService.updateResident(req.params.id, req.body, actorUserId);
      return sendSuccess(res, result, 200);
    } catch (error) {
      return next(error);
    }
  };

  const deleteResident = async (req, res, next) => {
    try {
      const actorUserId = req.user?.sub || req.user?.userId || null;
      const result = await residentService.deleteResident(req.params.id, req.query, actorUserId);
      return sendSuccess(res, result, 200);
    } catch (error) {
      return next(error);
    }
  };

  const listResidentHistory = async (req, res, next) => {
    try {
      const { items, meta } = await residentService.listResidentHistory(req.query);
      return sendSuccess(res, items, 200, meta);
    } catch (error) {
      return next(error);
    }
  };

  return {
    listResidents,
    createResident,
    updateResident,
    deleteResident,
    listResidentHistory,
  };
}

const defaultController = createResidentController();

module.exports = {
  createResidentController,
  ...defaultController,
};
