const { z } = require('zod');
const { DEFAULT_LIMIT, DEFAULT_PAGE, MAX_LIMIT, emptyToUndefined } = require('../lib/pagination');

const PAYMENT_METHODS = Object.freeze(['CASH', 'BANK_TRANSFER']);
const PAYMENT_STATUSES = Object.freeze(['COMPLETED', 'VOIDED']);

const paymentIdParamsSchema = z.object({
  id: z.string().uuid('ID phiếu thu không đúng định dạng UUID'),
});

const listPaymentsQuerySchema = z.object({
  page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).default(DEFAULT_PAGE)),
  limit: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT)
  ),
  householdId: z.preprocess(
    emptyToUndefined,
    z.string().uuid('ID hộ khẩu không đúng định dạng UUID').optional()
  ),
  invoiceId: z.preprocess(
    emptyToUndefined,
    z.string().uuid('ID hóa đơn không đúng định dạng UUID').optional()
  ),
  feeTypeId: z.preprocess(
    emptyToUndefined,
    z.string().uuid('ID khoản thu không đúng định dạng UUID').optional()
  ),
  status: z.preprocess(emptyToUndefined, z.enum(PAYMENT_STATUSES).optional()),
  method: z.preprocess(emptyToUndefined, z.enum(PAYMENT_METHODS).optional()),
  search: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
});

const householdPaymentHistoryQuerySchema = z.object({
  page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).default(DEFAULT_PAGE)),
  limit: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT)
  ),
  status: z.preprocess(emptyToUndefined, z.enum(PAYMENT_STATUSES).optional()),
});

const createPaymentBodySchema = z
  .object({
    householdId: z
      .string({ required_error: 'ID hộ khẩu là bắt buộc' })
      .uuid('ID hộ khẩu không đúng định dạng UUID'),
    invoiceId: z
      .preprocess(
        emptyToUndefined,
        z.string().uuid('ID hóa đơn không đúng định dạng UUID').optional()
      )
      .nullable()
      .optional(),
    feeTypeId: z
      .preprocess(
        emptyToUndefined,
        z.string().uuid('ID khoản thu không đúng định dạng UUID').optional()
      )
      .nullable()
      .optional(),
    payerName: z
      .string({ required_error: 'Tên người nộp tiền là bắt buộc' })
      .trim()
      .min(1, 'Tên người nộp tiền không được để trống')
      .max(120, 'Tên người nộp tiền tối đa 120 ký tự'),
    amount: z
      .number({
        required_error: 'Số tiền nộp là bắt buộc',
        invalid_type_error: 'Số tiền nộp phải là số nguyên VND',
      })
      .int('Số tiền nộp phải là số nguyên VND')
      .positive('Số tiền nộp phải lớn hơn 0 VND'),
    method: z
      .enum(PAYMENT_METHODS, {
        errorMap: () => ({ message: 'Phương thức thanh toán phải là CASH hoặc BANK_TRANSFER' }),
      })
      .default('CASH'),
    paymentDate: z
      .preprocess(
        emptyToUndefined,
        z.coerce.date({ invalid_type_error: 'Ngày thu không hợp lệ' }).optional()
      )
      .optional(),
    idempotencyKey: z
      .preprocess(emptyToUndefined, z.string().trim().min(1).max(100).optional())
      .optional(),
  })
  .refine(
    (data) => Boolean(data.invoiceId) !== Boolean(data.feeTypeId),
    'Phiếu thu phải gắn đúng một đối tượng: hóa đơn tháng (invoiceId) hoặc quỹ tự nguyện (feeTypeId)'
  );

const voidPaymentBodySchema = z.object({
  voidReason: z
    .string({ required_error: 'Lý do hủy phiếu thu là bắt buộc' })
    .trim()
    .min(3, 'Lý do hủy phiếu thu tối thiểu 3 ký tự')
    .max(500, 'Lý do hủy phiếu thu tối đa 500 ký tự'),
});

module.exports = {
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  paymentIdParamsSchema,
  listPaymentsQuerySchema,
  householdPaymentHistoryQuerySchema,
  createPaymentBodySchema,
  voidPaymentBodySchema,
};
