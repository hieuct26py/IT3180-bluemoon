const { z } = require('zod');
const { DEFAULT_LIMIT, DEFAULT_PAGE, MAX_LIMIT, emptyToUndefined } = require('../lib/pagination');
const { FEE_CATEGORIES } = require('./feeType.validator');

const INVOICE_STATUSES = Object.freeze(['UNPAID', 'PARTIAL', 'PAID']);

const invoiceIdParamsSchema = z.object({
  id: z.string().uuid('ID hóa đơn không đúng định dạng UUID'),
});

const listInvoicesQuerySchema = z.object({
  page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).default(DEFAULT_PAGE)),
  limit: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT)
  ),
  billingPeriodId: z.preprocess(
    emptyToUndefined,
    z.string().uuid('ID kỳ thu không đúng định dạng UUID').optional()
  ),
  householdId: z.preprocess(
    emptyToUndefined,
    z.string().uuid('ID hộ khẩu không đúng định dạng UUID').optional()
  ),
  status: z.preprocess(emptyToUndefined, z.enum(INVOICE_STATUSES).optional()),
  category: z.preprocess(emptyToUndefined, z.enum(FEE_CATEGORIES).optional()),
  search: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
});

module.exports = {
  INVOICE_STATUSES,
  invoiceIdParamsSchema,
  listInvoicesQuerySchema,
};
