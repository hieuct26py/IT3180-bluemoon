const { z } = require('zod');
const { DEFAULT_LIMIT, DEFAULT_PAGE, MAX_LIMIT, emptyToUndefined } = require('../lib/pagination');

const VEHICLE_TYPES = ['MOTORBIKE', 'CAR'];
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Chuẩn hóa biển số xe: trim, viết hoa và loại bỏ khoảng trắng thừa.
 */
function normalizeLicensePlate(value) {
  if (typeof value !== 'string') {
    return value;
  }
  return value.trim().toUpperCase().replace(/\s+/g, '');
}

/**
 * Kiểm tra chuỗi YYYY-MM-DD là ngày lịch có thật (nhận 29/02 năm nhuận, loại 2026-02-30 và datetime).
 */
function isStrictIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_REGEX.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function optionalStrictIsoDateSchema(errorMessage) {
  return z.preprocess(
    emptyToUndefined,
    z
      .string({ invalid_type_error: errorMessage })
      .refine(isStrictIsoDate, errorMessage)
      .transform((value) => new Date(`${value}T00:00:00.000Z`))
      .optional()
  );
}

const licensePlateSchema = z.preprocess(
  normalizeLicensePlate,
  z
    .string({ required_error: 'Biển số xe là bắt buộc' })
    .min(4, 'Biển số xe tối thiểu 4 ký tự')
    .max(20, 'Biển số xe tối đa 20 ký tự')
    .regex(/^[A-Z0-9.-]+$/, 'Biển số xe chỉ gồm chữ cái, chữ số, dấu gạch ngang và dấu chấm')
);

// Tránh bẫy z.coerce.boolean() khiến chuỗi 'false' biến thành true
const optionalBooleanQuerySchema = z.preprocess(
  emptyToUndefined,
  z
    .union([z.boolean(), z.enum(['true', 'false'])], {
      errorMap: () => ({ message: 'Trạng thái isActive chỉ nhận true hoặc false' }),
    })
    .transform((value) => (typeof value === 'boolean' ? value : value === 'true'))
    .optional()
);

const vehicleIdParamsSchema = z.object({
  id: z.string().uuid('ID phương tiện không đúng định dạng UUID'),
});

const listVehiclesQuerySchema = z.object({
  page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).default(DEFAULT_PAGE)),
  limit: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT)
  ),
  householdId: z.preprocess(
    emptyToUndefined,
    z.string().uuid('ID hộ khẩu không đúng định dạng UUID').optional()
  ),
  vehicleType: z.preprocess(
    emptyToUndefined,
    z
      .enum(VEHICLE_TYPES, {
        errorMap: () => ({ message: 'Loại phương tiện phải là MOTORBIKE hoặc CAR' }),
      })
      .optional()
  ),
  isActive: optionalBooleanQuerySchema,
  licensePlate: z.preprocess(emptyToUndefined, z.string().trim().max(30).optional()),
  search: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
});

const createVehicleBodySchema = z.object({
  householdId: z
    .string({ required_error: 'ID hộ khẩu là bắt buộc' })
    .uuid('ID hộ khẩu không đúng định dạng UUID'),
  licensePlate: licensePlateSchema,
  vehicleType: z.enum(VEHICLE_TYPES, {
    errorMap: () => ({ message: 'Loại phương tiện phải là MOTORBIKE hoặc CAR' }),
  }),
  registeredAt: optionalStrictIsoDateSchema('Ngày đăng ký không hợp lệ (định dạng YYYY-MM-DD)'),
});

const updateVehicleBodySchema = z
  .object({
    licensePlate: licensePlateSchema.optional(),
    vehicleType: z
      .enum(VEHICLE_TYPES, {
        errorMap: () => ({ message: 'Loại phương tiện phải là MOTORBIKE hoặc CAR' }),
      })
      .optional(),
    registeredAt: optionalStrictIsoDateSchema('Ngày đăng ký không hợp lệ (định dạng YYYY-MM-DD)'),
  })
  .refine(
    (data) => Object.values(data).some((value) => value !== undefined),
    'Cần cung cấp ít nhất một trường để cập nhật'
  );

const unregisterVehicleQuerySchema = z.object({
  unregisteredAt: optionalStrictIsoDateSchema('Ngày ngừng gửi không hợp lệ (định dạng YYYY-MM-DD)'),
});

module.exports = {
  VEHICLE_TYPES,
  normalizeLicensePlate,
  isStrictIsoDate,
  vehicleIdParamsSchema,
  listVehiclesQuerySchema,
  createVehicleBodySchema,
  updateVehicleBodySchema,
  unregisterVehicleQuerySchema,
};
