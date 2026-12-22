const { z } = require('zod');
const { emptyToUndefined } = require('../lib/pagination');
const { createOptionalIsoDateSchema } = require('../lib/dateRange');

const EXPORT_FORMATS = ['xlsx', 'csv'];
const UTILITY_TYPES = ['ELECTRICITY', 'WATER', 'INTERNET'];
const UTILITY_STATUSES = ['IMPORTED', 'BILLED', 'PAID'];

const monthlyReportQuerySchema = z.object({
  billingPeriodId: z
    .string({ required_error: 'ID kỳ thu là bắt buộc' })
    .uuid('ID kỳ thu không đúng định dạng UUID'),
  format: z.preprocess(emptyToUndefined, z.enum(EXPORT_FORMATS).default('xlsx')),
});

const voluntaryReportQuerySchema = z
  .object({
    feeTypeId: z.preprocess(
      emptyToUndefined,
      z.string().uuid('ID khoản thu không đúng định dạng UUID').optional()
    ),
    from: createOptionalIsoDateSchema('Ngày bắt đầu không hợp lệ (định dạng YYYY-MM-DD)'),
    to: createOptionalIsoDateSchema('Ngày kết thúc không hợp lệ (định dạng YYYY-MM-DD)'),
    format: z.preprocess(emptyToUndefined, z.enum(EXPORT_FORMATS).default('xlsx')),
  })
  .refine((data) => !data.from || !data.to || data.to.getTime() >= data.from.getTime(), {
    message: 'Ngày kết thúc không được trước ngày bắt đầu',
    path: ['to'],
  });

const utilityReportQuerySchema = z.object({
  billingPeriodId: z.preprocess(
    emptyToUndefined,
    z.string().uuid('ID kỳ thu không đúng định dạng UUID').optional()
  ),
  utilityType: z.preprocess(
    emptyToUndefined,
    z
      .enum(UTILITY_TYPES, {
        errorMap: () => ({
          message: 'Loại dịch vụ chỉ nhận ELECTRICITY, WATER hoặc INTERNET',
        }),
      })
      .optional()
  ),
  status: z.preprocess(
    emptyToUndefined,
    z
      .enum(UTILITY_STATUSES, {
        errorMap: () => ({
          message: 'Trạng thái thu hộ chỉ nhận IMPORTED, BILLED hoặc PAID',
        }),
      })
      .optional()
  ),
  format: z.preprocess(emptyToUndefined, z.enum(EXPORT_FORMATS).default('xlsx')),
});

module.exports = {
  EXPORT_FORMATS,
  UTILITY_TYPES,
  UTILITY_STATUSES,
  monthlyReportQuerySchema,
  voluntaryReportQuerySchema,
  utilityReportQuerySchema,
};
