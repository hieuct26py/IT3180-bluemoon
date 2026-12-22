const { z } = require('zod');
const { DEFAULT_LIMIT, DEFAULT_PAGE, MAX_LIMIT, emptyToUndefined } = require('../lib/pagination');
const { createOptionalIsoDateSchema } = require('../lib/dateRange');

const DEBTOR_STATUSES = ['UNPAID', 'PARTIAL'];

const statsByPeriodQuerySchema = z.object({
  year: z.preprocess(
    emptyToUndefined,
    z.coerce
      .number()
      .int('Năm phải là số nguyên')
      .min(2000, 'Năm phải từ 2000 đến 2100')
      .max(2100, 'Năm phải từ 2000 đến 2100')
      .optional()
  ),
});

const voluntaryStatsQuerySchema = z
  .object({
    feeTypeId: z.preprocess(
      emptyToUndefined,
      z.string().uuid('ID khoản thu không đúng định dạng UUID').optional()
    ),
    from: createOptionalIsoDateSchema('Ngày bắt đầu không hợp lệ (định dạng YYYY-MM-DD)'),
    to: createOptionalIsoDateSchema('Ngày kết thúc không hợp lệ (định dạng YYYY-MM-DD)'),
  })
  .refine((data) => !data.from || !data.to || data.to.getTime() >= data.from.getTime(), {
    message: 'Ngày kết thúc không được trước ngày bắt đầu',
    path: ['to'],
  });

const debtorsQuerySchema = z.object({
  page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).default(DEFAULT_PAGE)),
  limit: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT)
  ),
  billingPeriodId: z.preprocess(
    emptyToUndefined,
    z.string().uuid('ID kỳ thu không đúng định dạng UUID').optional()
  ),
  floor: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(30).optional()),
  status: z.preprocess(
    emptyToUndefined,
    z
      .enum(DEBTOR_STATUSES, {
        errorMap: () => ({ message: 'Trạng thái công nợ chỉ nhận UNPAID hoặc PARTIAL' }),
      })
      .optional()
  ),
  search: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
});

const v2SummaryQuerySchema = z.object({
  billingPeriodId: z.preprocess(
    emptyToUndefined,
    z.string().uuid('ID kỳ thu không đúng định dạng UUID').optional()
  ),
});

module.exports = {
  DEBTOR_STATUSES,
  statsByPeriodQuerySchema,
  voluntaryStatsQuerySchema,
  debtorsQuerySchema,
  v2SummaryQuerySchema,
};
