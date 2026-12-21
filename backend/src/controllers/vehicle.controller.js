const { VehicleService } = require('../services/vehicle.service');
const { sendSuccess } = require('../lib/response');

/**
 * Factory tạo VehicleController hỗ trợ inject VehicleService khi Unit Test.
 */
function createVehicleController(vehicleService = new VehicleService()) {
  const listVehicles = async (req, res, next) => {
    try {
      const { items, meta } = await vehicleService.listVehicles(req.query);
      return sendSuccess(res, items, 200, meta);
    } catch (error) {
      return next(error);
    }
  };

  const createVehicle = async (req, res, next) => {
    try {
      const actorUserId = req.user?.sub || req.user?.userId || null;
      const result = await vehicleService.createVehicle(req.body, actorUserId);
      return sendSuccess(res, result, 201);
    } catch (error) {
      return next(error);
    }
  };

  const updateVehicle = async (req, res, next) => {
    try {
      const actorUserId = req.user?.sub || req.user?.userId || null;
      const result = await vehicleService.updateVehicle(req.params.id, req.body, actorUserId);
      return sendSuccess(res, result, 200);
    } catch (error) {
      return next(error);
    }
  };

  const unregisterVehicle = async (req, res, next) => {
    try {
      const actorUserId = req.user?.sub || req.user?.userId || null;
      const unregisteredAt = req.query?.unregisteredAt || req.body?.unregisteredAt;
      const result = await vehicleService.unregisterVehicle(
        req.params.id,
        { unregisteredAt },
        actorUserId
      );
      return sendSuccess(res, result, 200);
    } catch (error) {
      return next(error);
    }
  };

  return {
    listVehicles,
    createVehicle,
    updateVehicle,
    unregisterVehicle,
  };
}

const defaultController = createVehicleController();

module.exports = {
  createVehicleController,
  ...defaultController,
};
