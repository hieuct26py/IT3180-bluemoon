const { InvoiceService } = require('../services/invoice.service');
const { sendSuccess } = require('../lib/response');

/**
 * Factory tạo InvoiceController hỗ trợ inject InvoiceService khi Unit Test.
 */
function createInvoiceController(invoiceService = new InvoiceService()) {
  const listInvoices = async (req, res, next) => {
    try {
      const { items, meta } = await invoiceService.listInvoices(req.query);
      return sendSuccess(res, items, 200, meta);
    } catch (error) {
      return next(error);
    }
  };

  const getInvoiceById = async (req, res, next) => {
    try {
      const result = await invoiceService.getInvoiceById(req.params.id);
      return sendSuccess(res, result, 200);
    } catch (error) {
      return next(error);
    }
  };

  return {
    listInvoices,
    getInvoiceById,
  };
}

const defaultController = createInvoiceController();

module.exports = {
  createInvoiceController,
  ...defaultController,
};
