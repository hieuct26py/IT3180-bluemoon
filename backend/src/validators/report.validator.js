const { z } = require('zod');
const { emptyToUndefined } = require('../lib/pagination');

const EXPORT_FORMATS = ['xlsx', 'csv'];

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
    from: z.preprocess(
      emptyToUndefined,
      z.coerce.date({ invalid_type_error: 'Ngày bắt đầu không hợp lệ' }).optional()
    ),
    to: z.preprocess(
      emptyToUndefined,
      z.coerce.date({ invalid_type_error: 'Ngày kết thúc không hợp lệ' }).optional()
    ),
    format: z.preprocess(emptyToUndefined, z.enum(EXPORT_FORMATS).default('xlsx')),
  })
  .refine((data) => !data.from || !data.to || data.to.getTime() >= data.from.getTime(), {
    message: 'Ngày kết thúc không được trước ngày bắt đầu',
    path: ['to'],
  });

module.exports = {
  EXPORT_FORMATS,
  monthlyReportQuerySchema,
  voluntaryReportQuerySchema,
};
