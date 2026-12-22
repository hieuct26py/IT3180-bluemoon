const { BillingPeriodService } = require('../services/billingPeriod.service');
const { sendSuccess } = require('../lib/response');

/**
 * Factory tạo BillingPeriodController hỗ trợ inject BillingPeriodService khi Unit Test.
 */
function createBillingPeriodController(billingPeriodService = new BillingPeriodService()) {
  const listBillingPeriods = async (req, res, next) => {
    try {
      const { items, meta } = await billingPeriodService.listBillingPeriods(req.query);
      return sendSuccess(res, items, 200, meta);
    } catch (error) {
      return next(error);
    }
  };

  const createBillingPeriod = async (req, res, next) => {
    try {
      const actorUserId = req.user?.sub || req.user?.userId || null;
      const result = await billingPeriodService.createBillingPeriod(req.body, actorUserId);
      return sendSuccess(res, result, 201);
    } catch (error) {
      return next(error);
    }
  };

  const generateInvoices = async (req, res, next) => {
    try {
      const actorUserId = req.user?.sub || req.user?.userId || null;
      const result = await billingPeriodService.generateInvoices(
        req.params.id,
        req.body,
        actorUserId
      );
      return sendSuccess(res, result, 201);
    } catch (error) {
      return next(error);
    }
  };

  const calculateParkingFees = async (req, res, next) => {
    try {
      const actorUserId = req.user?.sub || req.user?.userId || null;
      const result = await billingPeriodService.calculateParkingFees(
        req.params.id,
        req.body,
        actorUserId
      );
      return sendSuccess(res, result, 200);
    } catch (error) {
      return next(error);
    }
  };

  const closeBillingPeriod = async (req, res, next) => {
    try {
      const actorUserId = req.user?.sub || req.user?.userId || null;
      const result = await billingPeriodService.closeBillingPeriod(req.params.id, actorUserId);
      return sendSuccess(res, result, 200);
    } catch (error) {
      return next(error);
    }
  };

  return {
    listBillingPeriods,
    createBillingPeriod,
    generateInvoices,
    calculateParkingFees,
    closeBillingPeriod,
  };
}

const defaultController = createBillingPeriodController();

module.exports = {
  createBillingPeriodController,
  ...defaultController,
};
