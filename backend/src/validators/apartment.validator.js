const { z } = require('zod');
const { DEFAULT_LIMIT, DEFAULT_PAGE, MAX_LIMIT, emptyToUndefined } = require('../lib/pagination');

const APARTMENT_TYPES = ['KIOSK', 'PODIUM', 'RESIDENTIAL', 'PENTHOUSE'];
const APARTMENT_STATUSES = ['VACANT', 'OCCUPIED'];

const listApartmentsQuerySchema = z.object({
  page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).default(DEFAULT_PAGE)),
  limit: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT)
  ),
  search: z.preprocess(emptyToUndefined, z.string().trim().max(50).optional()),
  floor: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(30).optional()),
  type: z.preprocess(emptyToUndefined, z.enum(APARTMENT_TYPES).optional()),
  status: z.preprocess(emptyToUndefined, z.enum(APARTMENT_STATUSES).optional()),
});

const createApartmentBodySchema = z.object({
  code: z
    .string({ required_error: 'Mã căn hộ là bắt buộc' })
    .trim()
    .min(1, 'Mã căn hộ không được để trống')
    .max(20, 'Mã căn hộ tối đa 20 ký tự')
    .transform((value) => value.toUpperCase()),
  floor: z.coerce
    .number({ required_error: 'Số tầng là bắt buộc' })
    .int('Số tầng phải là số nguyên')
    .min(1, 'Số tầng phải từ 1 đến 30')
    .max(30, 'Số tầng phải từ 1 đến 30'),
  areaSqm: z.coerce
    .number({ required_error: 'Diện tích căn hộ là bắt buộc' })
    .positive('Diện tích phải lớn hơn 0')
    .max(2000, 'Diện tích căn hộ không hợp lệ'),
  type: z.enum(APARTMENT_TYPES).default('RESIDENTIAL'),
  status: z.enum(APARTMENT_STATUSES).default('VACANT'),
});

module.exports = {
  APARTMENT_TYPES,
  APARTMENT_STATUSES,
  listApartmentsQuerySchema,
  createApartmentBodySchema,
};
