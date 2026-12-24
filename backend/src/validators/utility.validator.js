const { z } = require('zod');
const { UTILITY_TYPES } = require('../patterns/strategies/fee/UtilityImportFeeStrategy');
const { emptyToUndefined } = require('../lib/pagination');

function parseRequiredNumber(value) {
  if (value === null || value === undefined || typeof value === 'boolean') {
    return undefined;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed === '') {
      return undefined;
    }
    return Number(trimmed);
  }
  return value;
}

const utilityTemplateQuerySchema = z.object({
  format: z.preprocess(
    (value) => (emptyToUndefined(value) ? String(value).trim().toLowerCase() : 'xlsx'),
    z.enum(['xlsx', 'csv'], {
      errorMap: () => ({ message: 'Định dạng template chỉ hỗ trợ xlsx hoặc csv' }),
    })
  ),
});

const utilityRowSchema = z.object({
  rowNumber: z.coerce.number().int().min(1).optional(),
  apartmentCode: z
    .string({ required_error: 'Mã căn hộ là bắt buộc' })
    .trim()
    .min(1, 'Mã căn hộ không được để trống')
    .max(20, 'Mã căn hộ tối đa 20 ký tự')
    .transform((value) => value.toUpperCase()),
  utilityType: z
    .string({ required_error: 'Loại dịch vụ là bắt buộc' })
    .trim()
    .transform((value) => value.toUpperCase())
    .refine(
      (value) => UTILITY_TYPES.includes(value),
      'Loại dịch vụ phải là ELECTRICITY, WATER hoặc INTERNET'
    ),
  oldIndex: z.preprocess(emptyToUndefined, z.coerce.number().optional()).nullable().optional(),
  newIndex: z.preprocess(emptyToUndefined, z.coerce.number().optional()).nullable().optional(),
  amount: z.preprocess(
    parseRequiredNumber,
    z
      .number({
        required_error: 'Số tiền thu hộ là bắt buộc',
        invalid_type_error: 'Số tiền thu hộ phải là số',
      })
      .finite('Số tiền thu hộ phải là số hợp lệ')
      .min(0, 'Số tiền thu hộ phải >= 0')
  ),
});

const previewUtilityImportBodySchema = z.object({
  billingPeriodId: z
    .string({ required_error: 'ID kỳ thu là bắt buộc' })
    .uuid('ID kỳ thu không đúng định dạng UUID'),
  csvContent: z.preprocess(emptyToUndefined, z.string().optional()),
  fileBase64: z.preprocess(emptyToUndefined, z.string().optional()),
  fileName: z.preprocess(emptyToUndefined, z.string().max(255).optional()),
  rows: z.array(z.any()).optional(),
});

const commitUtilityImportBodySchema = z.object({
  billingPeriodId: z
    .string({ required_error: 'ID kỳ thu là bắt buộc' })
    .uuid('ID kỳ thu không đúng định dạng UUID'),
  rows: z
    .array(utilityRowSchema, { required_error: 'Danh sách dòng dữ liệu import là bắt buộc' })
    .min(1, 'Cần ít nhất 1 dòng hợp lệ để phát hành khoản thu hộ'),
  skipDuplicates: z.boolean().default(false),
});

module.exports = {
  utilityTemplateQuerySchema,
  utilityRowSchema,
  previewUtilityImportBodySchema,
  commitUtilityImportBodySchema,
};
