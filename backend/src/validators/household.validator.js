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

const relationshipUpdateItemSchema = z.object({
  residentId: z.string().uuid('ID nhân khẩu không đúng định dạng UUID'),
  relationshipToHead: z
    .string({ required_error: 'Quan hệ với chủ hộ là bắt buộc' })
    .trim()
    .min(1, 'Quan hệ với chủ hộ không được để trống')
    .max(50, 'Quan hệ với chủ hộ tối đa 50 ký tự')
    .refine((value) => value !== 'Chủ hộ', 'Quan hệ không được là "Chủ hộ"'),
});

const splitHouseholdBodySchema = z
  .object({
    householdCode: z
      .string({ required_error: 'Mã hộ khẩu mới là bắt buộc' })
      .trim()
      .min(1, 'Mã hộ khẩu mới không được để trống')
      .max(30, 'Mã hộ khẩu tối đa 30 ký tự')
      .transform((value) => value.toUpperCase()),
    apartmentId: z
      .string({ required_error: 'ID căn hộ đích là bắt buộc' })
      .uuid('ID căn hộ không đúng định dạng UUID'),
    residentIds: z
      .array(z.string().uuid('ID nhân khẩu không đúng định dạng UUID'), {
        required_error: 'Danh sách nhân khẩu tách hộ là bắt buộc',
      })
      .min(1, 'Cần chọn ít nhất một nhân khẩu để tách hộ')
      .refine(
        (ids) => new Set(ids).size === ids.length,
        'Danh sách nhân khẩu không được trùng lặp'
      ),
    newHeadResidentId: z
      .string({ required_error: 'ID chủ hộ mới là bắt buộc' })
      .uuid('ID chủ hộ mới không đúng định dạng UUID'),
    splitDate: z.coerce.date({
      required_error: 'Ngày tách hộ là bắt buộc',
      invalid_type_error: 'Ngày tách hộ không hợp lệ',
    }),
    relationships: z.array(relationshipUpdateItemSchema).optional(),
  })
  .refine((data) => data.residentIds.includes(data.newHeadResidentId), {
    message: 'Chủ hộ mới phải nằm trong danh sách nhân khẩu được tách',
    path: ['newHeadResidentId'],
  })
  .refine(
    (data) =>
      !data.relationships ||
      data.relationships.every((item) => data.residentIds.includes(item.residentId)),
    {
      message: 'Danh sách quan hệ chỉ được áp dụng cho nhân khẩu nằm trong danh sách tách hộ',
      path: ['relationships'],
    }
  );

const changeHeadBodySchema = z.object({
  newHeadResidentId: z
    .string({ required_error: 'ID chủ hộ mới là bắt buộc' })
    .uuid('ID chủ hộ mới không đúng định dạng UUID'),
  relationships: z.array(relationshipUpdateItemSchema).optional(),
});

module.exports = {
  HOUSEHOLD_STATUSES,
  RESIDENT_GENDERS,
  RESIDENCY_STATUSES,
  householdIdParamsSchema,
  listHouseholdsQuerySchema,
  createHouseholdBodySchema,
  updateHouseholdBodySchema,
  relationshipUpdateItemSchema,
  splitHouseholdBodySchema,
  changeHeadBodySchema,
};
