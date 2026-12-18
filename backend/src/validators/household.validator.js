const { z } = require('zod');
const { DEFAULT_LIMIT, DEFAULT_PAGE, MAX_LIMIT, emptyToUndefined } = require('../lib/pagination');

const HOUSEHOLD_STATUSES = ['ACTIVE', 'MOVED_OUT'];
const RESIDENT_GENDERS = ['MALE', 'FEMALE', 'OTHER'];
const RESIDENCY_STATUSES = ['PERMANENT', 'TEMPORARY_RESIDENT', 'TEMPORARY_ABSENT', 'MOVED_OUT'];

const householdIdParamsSchema = z.object({
  id: z.string().uuid('ID hộ khẩu không đúng định dạng UUID'),
});

const listHouseholdsQuerySchema = z.object({
  page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).default(DEFAULT_PAGE)),
  limit: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT)
  ),
  search: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
  status: z.preprocess(emptyToUndefined, z.enum(HOUSEHOLD_STATUSES).optional()),
  floor: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(30).optional()),
  apartmentId: z.preprocess(
    emptyToUndefined,
    z.string().uuid('ID căn hộ không đúng định dạng UUID').optional()
  ),
});

const initialHeadResidentSchema = z.object({
  fullName: z
    .string({ required_error: 'Họ tên chủ hộ là bắt buộc' })
    .trim()
    .min(1, 'Họ tên chủ hộ không được để trống')
    .max(120, 'Họ tên chủ hộ tối đa 120 ký tự'),
  cccd: z
    .preprocess(
      emptyToUndefined,
      z
        .string()
        .trim()
        .regex(/^\d{9,12}$/, 'CCCD phải gồm từ 9 đến 12 chữ số')
        .optional()
    )
    .nullable()
    .optional(),
  dateOfBirth: z.coerce.date({
    required_error: 'Ngày sinh chủ hộ là bắt buộc',
    invalid_type_error: 'Ngày sinh chủ hộ không hợp lệ',
  }),
  gender: z.enum(RESIDENT_GENDERS, {
    errorMap: () => ({ message: 'Giới tính phải là MALE, FEMALE hoặc OTHER' }),
  }),
  phone: z
    .preprocess(
      emptyToUndefined,
      z.string().trim().max(20, 'Số điện thoại tối đa 20 ký tự').optional()
    )
    .nullable()
    .optional(),
  relationshipToHead: z.string().trim().min(1).max(50).default('Chủ hộ'),
  residencyStatus: z.enum(RESIDENCY_STATUSES).default('PERMANENT'),
});

const createHouseholdBodySchema = z
  .object({
    householdCode: z
      .string({ required_error: 'Mã hộ khẩu là bắt buộc' })
      .trim()
      .min(1, 'Mã hộ khẩu không được để trống')
      .max(30, 'Mã hộ khẩu tối đa 30 ký tự')
      .transform((value) => value.toUpperCase()),
    apartmentId: z
      .string({ required_error: 'ID căn hộ là bắt buộc' })
      .uuid('ID căn hộ không đúng định dạng UUID'),
    status: z.enum(HOUSEHOLD_STATUSES).default('ACTIVE'),
    moveInDate: z.coerce.date({
      required_error: 'Ngày chuyển đến là bắt buộc',
      invalid_type_error: 'Ngày chuyển đến không hợp lệ',
    }),
    moveOutDate: z
      .preprocess(
        emptyToUndefined,
        z.coerce.date({ invalid_type_error: 'Ngày chuyển đi không hợp lệ' }).optional()
      )
      .nullable()
      .optional(),
    headResident: initialHeadResidentSchema.optional(),
  })
  .refine((data) => !data.moveOutDate || data.moveOutDate.getTime() >= data.moveInDate.getTime(), {
    message: 'Ngày chuyển đi không được trước ngày chuyển đến',
    path: ['moveOutDate'],
  });

const updateHouseholdBodySchema = z
  .object({
    householdCode: z
      .string()
      .trim()
      .min(1, 'Mã hộ khẩu không được để trống')
      .max(30, 'Mã hộ khẩu tối đa 30 ký tự')
      .transform((value) => value.toUpperCase())
      .optional(),
    apartmentId: z.string().uuid('ID căn hộ không đúng định dạng UUID').optional(),
    status: z.enum(HOUSEHOLD_STATUSES).optional(),
    moveInDate: z.coerce.date({ invalid_type_error: 'Ngày chuyển đến không hợp lệ' }).optional(),
    moveOutDate: z
      .preprocess(
        (value) => (value === '' ? null : value),
        z.coerce.date({ invalid_type_error: 'Ngày chuyển đi không hợp lệ' }).nullable().optional()
      )
      .optional(),
  })
  .refine(
    (data) => Object.values(data).some((value) => value !== undefined),
    'Cần cung cấp ít nhất một trường để cập nhật hộ khẩu'
  );

module.exports = {
  HOUSEHOLD_STATUSES,
  RESIDENT_GENDERS,
  RESIDENCY_STATUSES,
  householdIdParamsSchema,
  listHouseholdsQuerySchema,
  createHouseholdBodySchema,
  updateHouseholdBodySchema,
};
