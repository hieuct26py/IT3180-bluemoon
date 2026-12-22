const { z } = require('zod');
const { DEFAULT_LIMIT, DEFAULT_PAGE, MAX_LIMIT, emptyToUndefined } = require('../lib/pagination');

const BILLING_PERIOD_STATUSES = Object.freeze(['OPEN', 'CLOSED']);

const billingPeriodIdParamsSchema = z.object({
  id: z.string().uuid('ID kỳ thu không đúng định dạng UUID'),
});

const listBillingPeriodsQuerySchema = z.object({
  page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).default(DEFAULT_PAGE)),
  limit: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT)
  ),
  year: z.preprocess(emptyToUndefined, z.coerce.number().int().min(2020).max(2100).optional()),
  status: z.preprocess(emptyToUndefined, z.enum(BILLING_PERIOD_STATUSES).optional()),
  search: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
});

const createBillingPeriodBodySchema = z.object({
  code: z
    .preprocess(
      emptyToUndefined,
      z
        .string()
        .trim()
        .min(3, 'Mã kỳ thu tối thiểu 3 ký tự')
        .max(20, 'Mã kỳ thu tối đa 20 ký tự')
        .transform((value) => value.toUpperCase())
        .optional()
    )
    .optional(),
  name: z
    .preprocess(
      emptyToUndefined,
      z.string().trim().min(1).max(120, 'Tên kỳ thu tối đa 120 ký tự').optional()
    )
    .optional(),
  year: z.coerce
    .number({
      required_error: 'Năm kỳ thu là bắt buộc',
      invalid_type_error: 'Năm kỳ thu phải là số nguyên',
    })
    .int()
    .min(2020, 'Năm không hợp lệ')
    .max(2100, 'Năm không hợp lệ'),
  month: z.coerce
    .number({
      required_error: 'Tháng kỳ thu là bắt buộc',
      invalid_type_error: 'Tháng kỳ thu phải là số nguyên',
    })
    .int()
    .min(1, 'Tháng phải từ 1 đến 12')
    .max(12, 'Tháng phải từ 1 đến 12'),
  dueDate: z.coerce.date({
    required_error: 'Hạn nộp phí là bắt buộc',
    invalid_type_error: 'Hạn nộp phí không hợp lệ',
  }),
});

const generateInvoicesBodySchema = z.preprocess(
  (value) => (value === undefined || value === null ? {} : value),
  z.object({
    feeTypeIds: z
      .array(z.string().uuid('ID khoản thu không đúng định dạng UUID'))
      .min(1)
      .optional(),
    skipExisting: z.boolean().default(false),
  })
);

const calculateParkingBodySchema = z.preprocess(
  (value) => (value === undefined || value === null ? {} : value),
  z.object({
    proRata: z.boolean().default(false),
    recalculate: z.boolean().default(true),
  })
);

module.exports = {
  BILLING_PERIOD_STATUSES,
  billingPeriodIdParamsSchema,
  listBillingPeriodsQuerySchema,
  createBillingPeriodBodySchema,
  generateInvoicesBodySchema,
  calculateParkingBodySchema,
};
