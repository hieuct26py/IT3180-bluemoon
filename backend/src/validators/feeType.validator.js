const { z } = require('zod');
const { DEFAULT_LIMIT, DEFAULT_PAGE, MAX_LIMIT, emptyToUndefined } = require('../lib/pagination');

const FEE_CATEGORIES = Object.freeze(['MANDATORY', 'VOLUNTARY', 'PARKING', 'UTILITY']);
const FEE_CALCULATION_METHODS = Object.freeze([
  'BY_AREA',
  'FIXED',
  'PER_VEHICLE',
  'UTILITY_IMPORT',
  'VOLUNTARY',
]);

function parseOptionalBoolean(value) {
  if (value === '' || value === null || value === undefined) {
    return undefined;
  }
  if (value === true || value === 'true') {
    return true;
  }
  if (value === false || value === 'false') {
    return false;
  }
  return value;
}

const feeTypeIdParamsSchema = z.object({
  id: z.string().uuid('ID khoản thu không đúng định dạng UUID'),
});

const listFeeTypesQuerySchema = z.object({
  page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).default(DEFAULT_PAGE)),
  limit: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT)
  ),
  search: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
  category: z.preprocess(emptyToUndefined, z.enum(FEE_CATEGORIES).optional()),
  calculationMethod: z.preprocess(emptyToUndefined, z.enum(FEE_CALCULATION_METHODS).optional()),
  isActive: z.preprocess(parseOptionalBoolean, z.boolean().optional()),
});

const createFeeTypeBodySchema = z.object({
  code: z
    .string({ required_error: 'Mã khoản thu là bắt buộc' })
    .trim()
    .min(2, 'Mã khoản thu tối thiểu 2 ký tự')
    .max(50, 'Mã khoản thu tối đa 50 ký tự')
    .transform((value) => value.toUpperCase())
    .refine(
      (value) => /^[A-Z0-9_-]+$/.test(value),
      'Mã khoản thu chỉ được chứa chữ in hoa, số, dấu gạch dưới hoặc gạch ngang'
    ),
  name: z
    .string({ required_error: 'Tên khoản thu là bắt buộc' })
    .trim()
    .min(1, 'Tên khoản thu không được để trống')
    .max(150, 'Tên khoản thu tối đa 150 ký tự'),
  category: z.enum(FEE_CATEGORIES, {
    errorMap: () => ({ message: 'Nhóm khoản thu không hợp lệ' }),
  }),
  calculationMethod: z.enum(FEE_CALCULATION_METHODS, {
    errorMap: () => ({ message: 'Phương thức tính phí không hợp lệ' }),
  }),
  unitPrice: z
    .number({
      required_error: 'Đơn giá là bắt buộc',
      invalid_type_error: 'Đơn giá phải là số nguyên',
    })
    .int('Đơn giá phải là số nguyên VND')
    .min(0, 'Đơn giá không được âm'),
  unit: z
    .preprocess(emptyToUndefined, z.string().trim().max(40, 'Đơn vị tối đa 40 ký tự').optional())
    .nullable()
    .optional(),
  isActive: z.boolean().default(true),
  description: z
    .preprocess(emptyToUndefined, z.string().trim().max(1000).optional())
    .nullable()
    .optional(),
});

const updateFeeTypeBodySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Tên khoản thu không được để trống')
      .max(150, 'Tên khoản thu tối đa 150 ký tự')
      .optional(),
    category: z.enum(FEE_CATEGORIES).optional(),
    calculationMethod: z.enum(FEE_CALCULATION_METHODS).optional(),
    unitPrice: z
      .number({ invalid_type_error: 'Đơn giá phải là số nguyên' })
      .int('Đơn giá phải là số nguyên VND')
      .min(0, 'Đơn giá không được âm')
      .optional(),
    unit: z
      .preprocess(emptyToUndefined, z.string().trim().max(40, 'Đơn vị tối đa 40 ký tự').optional())
      .nullable()
      .optional(),
    isActive: z.boolean().optional(),
    description: z
      .preprocess(emptyToUndefined, z.string().trim().max(1000).optional())
      .nullable()
      .optional(),
  })
  .refine(
    (data) => Object.values(data).some((value) => value !== undefined),
    'Cần cung cấp ít nhất một trường để cập nhật khoản thu'
  );

const listVoluntaryCampaignsQuerySchema = z.object({
  page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).default(DEFAULT_PAGE)),
  limit: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT)
  ),
  search: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
  isActive: z.preprocess(parseOptionalBoolean, z.boolean().optional()),
});

const createVoluntaryCampaignBodySchema = z.object({
  code: z
    .string({ required_error: 'Mã đợt đóng góp là bắt buộc' })
    .trim()
    .min(2, 'Mã đợt đóng góp tối thiểu 2 ký tự')
    .max(50, 'Mã đợt đóng góp tối đa 50 ký tự')
    .transform((value) => value.toUpperCase())
    .refine(
      (value) => /^[A-Z0-9_-]+$/.test(value),
      'Mã đợt đóng góp chỉ được chứa chữ in hoa, số, dấu gạch dưới hoặc gạch ngang'
    ),
  name: z
    .string({ required_error: 'Tên đợt đóng góp là bắt buộc' })
    .trim()
    .min(1, 'Tên đợt đóng góp không được để trống')
    .max(150, 'Tên đợt đóng góp tối đa 150 ký tự'),
  unitPrice: z
    .number({ invalid_type_error: 'Mức đóng gợi ý phải là số nguyên' })
    .int('Mức đóng gợi ý phải là số nguyên VND')
    .min(0, 'Mức đóng gợi ý không được âm')
    .default(0),
  unit: z
    .preprocess(emptyToUndefined, z.string().trim().max(40, 'Đơn vị tối đa 40 ký tự').optional())
    .default('VND'),
  isActive: z.boolean().default(true),
  description: z
    .preprocess(emptyToUndefined, z.string().trim().max(1000).optional())
    .nullable()
    .optional(),
});

module.exports = {
  FEE_CATEGORIES,
  FEE_CALCULATION_METHODS,
  feeTypeIdParamsSchema,
  listFeeTypesQuerySchema,
  createFeeTypeBodySchema,
  updateFeeTypeBodySchema,
  listVoluntaryCampaignsQuerySchema,
  createVoluntaryCampaignBodySchema,
};
