const { ApartmentService } = require('../services/apartment.service');
const { sendSuccess } = require('../lib/response');

/**
 * Factory tạo ApartmentController hỗ trợ inject ApartmentService khi Unit Test.
 */
function createApartmentController(apartmentService = new ApartmentService()) {
  const listApartments = async (req, res, next) => {
    try {
      const { items, meta } = await apartmentService.listApartments(req.query);
      return sendSuccess(res, items, 200, meta);
    } catch (error) {
      return next(error);
    }
  };

  const createApartment = async (req, res, next) => {
    try {
      const result = await apartmentService.createApartment(req.body);
      return sendSuccess(res, result, 201);
    } catch (error) {
      return next(error);
    }
  };

  return {
    listApartments,
    createApartment,
  };
}

const defaultController = createApartmentController();

module.exports = {
  createApartmentController,
  ...defaultController,
};
