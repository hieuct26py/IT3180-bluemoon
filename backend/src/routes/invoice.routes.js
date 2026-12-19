const express = require('express');
const authMiddleware = require('../middlewares/authMiddleware');
const { validateRequest } = require('../middlewares/validateRequest');
const {
  invoiceIdParamsSchema,
  listInvoicesQuerySchema,
} = require('../validators/invoice.validator');
const defaultController = require('../controllers/invoice.controller');

/**
 * Factory tạo router /api/invoices bảo vệ bởi authenticate + verifyActiveUser + RBAC.
 */
function createInvoiceRoutes({
  invoiceController = defaultController,
  authenticate = authMiddleware.authenticate,
  verifyActiveUser = authMiddleware.verifyActiveUser,
  requireRole = authMiddleware.requireRole,
} = {}) {
  const router = express.Router();
  router.use(authenticate, verifyActiveUser);

  router.get(
    '/',
    requireRole('ADMIN', 'ACCOUNTANT', 'STAFF'),
    validateRequest({ query: listInvoicesQuerySchema }),
    invoiceController.listInvoices
  );

  router.get(
    '/:id',
    requireRole('ADMIN', 'ACCOUNTANT', 'STAFF'),
    validateRequest({ params: invoiceIdParamsSchema }),
    invoiceController.getInvoiceById
  );

  return router;
}

module.exports = createInvoiceRoutes();
module.exports.createInvoiceRoutes = createInvoiceRoutes;
