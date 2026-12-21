const { z } = require('zod');
const { DEFAULT_LIMIT, DEFAULT_PAGE, MAX_LIMIT, emptyToUndefined } = require('../lib/pagination');

const VEHICLE_TYPES = ['MOTORBIKE', 'CAR'];

/**
 * Chuẩn hóa biển số xe: trim, viết hoa và loại bỏ khoảng trắng thừa.
 */
function normalizeLicensePlate(value) {
  if (typeof value !== 'string') {
    return value;
  }
  return value.trim().toUpperCase().replace(/\s+/g, '');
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
  registeredAt: z.preprocess(
    emptyToUndefined,
    z.coerce.date({ invalid_type_error: 'Ngày đăng ký không hợp lệ' }).optional()
  ),
});

const updateVehicleBodySchema = z
  .object({
    licensePlate: licensePlateSchema.optional(),
    vehicleType: z
      .enum(VEHICLE_TYPES, {
        errorMap: () => ({ message: 'Loại phương tiện phải là MOTORBIKE hoặc CAR' }),
      })
      .optional(),
    registeredAt: z.coerce.date({ invalid_type_error: 'Ngày đăng ký không hợp lệ' }).optional(),
  })
  .refine(
    (data) => Object.values(data).some((value) => value !== undefined),
    'Cần cung cấp ít nhất một trường để cập nhật'
  );

const unregisterVehicleQuerySchema = z.object({
  unregisteredAt: z.preprocess(
    emptyToUndefined,
    z.coerce.date({ invalid_type_error: 'Ngày ngừng gửi không hợp lệ' }).optional()
  ),
});

module.exports = {
  VEHICLE_TYPES,
  normalizeLicensePlate,
  vehicleIdParamsSchema,
  listVehiclesQuerySchema,
  createVehicleBodySchema,
  updateVehicleBodySchema,
  unregisterVehicleQuerySchema,
};
