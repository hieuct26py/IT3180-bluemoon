const { PaymentService } = require('../services/payment.service');
const { sendSuccess } = require('../lib/response');

/**
 * Factory tạo PaymentController hỗ trợ inject PaymentService khi Unit Test.
 */
function createPaymentController(paymentService = new PaymentService()) {
  const listPayments = async (req, res, next) => {
    try {
      const { items, meta } = await paymentService.listPayments(req.query);
      return sendSuccess(res, items, 200, meta);
    } catch (error) {
      return next(error);
    }
  };

  const getPaymentReceipt = async (req, res, next) => {
    try {
      const result = await paymentService.getPaymentReceipt(req.params.id);
      return sendSuccess(res, result, 200);
    } catch (error) {
      return next(error);
    }
  };

  const getHouseholdPaymentHistory = async (req, res, next) => {
    try {
      const { household, items, meta } = await paymentService.getHouseholdPaymentHistory(
        req.params.id,
        req.query
      );
      return sendSuccess(res, { household, payments: items }, 200, meta);
    } catch (error) {
      return next(error);
    }
  };

  const createPayment = async (req, res, next) => {
    try {
      const actorUserId = req.user?.sub || req.user?.userId || null;
      const idempotencyKey = req.get('Idempotency-Key') || req.body?.idempotencyKey;
      const result = await paymentService.createPayment(req.body, idempotencyKey, actorUserId);
      const statusCode = result.idempotentReplay ? 200 : 201;
      return sendSuccess(res, result, statusCode);
    } catch (error) {
      return next(error);
    }
  };

  const voidPayment = async (req, res, next) => {
    try {
      const actorUserId = req.user?.sub || req.user?.userId || null;
      const result = await paymentService.voidPayment(
        req.params.id,
        req.body.voidReason,
        actorUserId
      );
      return sendSuccess(res, result, 200);
    } catch (error) {
      return next(error);
    }
  };

  return {
    listPayments,
    getPaymentReceipt,
    getHouseholdPaymentHistory,
    createPayment,
    voidPayment,
  };
}

const defaultController = createPaymentController();

module.exports = {
  createPaymentController,
  ...defaultController,
};
