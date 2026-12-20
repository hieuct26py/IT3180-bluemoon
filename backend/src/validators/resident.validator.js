const { z } = require('zod');
const { DEFAULT_LIMIT, DEFAULT_PAGE, MAX_LIMIT, emptyToUndefined } = require('../lib/pagination');

const RESIDENT_GENDERS = ['MALE', 'FEMALE', 'OTHER'];
const RESIDENCY_STATUSES = ['PERMANENT', 'TEMPORARY_RESIDENT', 'TEMPORARY_ABSENT', 'MOVED_OUT'];
const RESIDENT_CHANGE_TYPES = [
  'MOVE_IN',
  'BIRTH',
  'MOVE_OUT',
  'DEATH',
  'SPLIT',
  'CHANGE_HEAD',
  'UPDATE_RELATIONSHIP',
];
const CREATE_CHANGE_TYPES = ['MOVE_IN', 'BIRTH'];
const DELETE_CHANGE_TYPES = ['MOVE_OUT', 'DEATH'];

const residentIdParamsSchema = z.object({
  id: z.string().uuid('ID nhân khẩu không đúng định dạng UUID'),
});

const booleanQuerySchema = z.preprocess(
  emptyToUndefined,
  z
    .union([z.boolean(), z.enum(['true', 'false'])], {
      errorMap: () => ({ message: 'Chỉ nhận giá trị true hoặc false' }),
    })
    .transform((value) => (typeof value === 'boolean' ? value : value === 'true'))
    .default(true)
);

const listResidentsQuerySchema = z.object({
  page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).default(DEFAULT_PAGE)),
  limit: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT)
  ),
  search: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
  householdId: z.preprocess(
    emptyToUndefined,
    z.string().uuid('ID hộ khẩu không đúng định dạng UUID').optional()
  ),
  residencyStatus: z.preprocess(emptyToUndefined, z.enum(RESIDENCY_STATUSES).optional()),
  isActive: booleanQuerySchema,
});

const nullableCccdSchema = z.preprocess(
  (value) => (value === '' ? null : value),
  z
    .string()
    .trim()
    .regex(/^\d{9,12}$/, 'CCCD phải gồm từ 9 đến 12 chữ số')
    .nullable()
    .optional()
);

const nullablePhoneSchema = z.preprocess(
  (value) => (value === '' ? null : value),
  z
    .string()
    .trim()
    .regex(/^0\d{9}$/, 'Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0')
    .nullable()
    .optional()
);

const relationshipSchema = z
  .string({ required_error: 'Quan hệ với chủ hộ là bắt buộc' })
  .trim()
  .min(1, 'Quan hệ với chủ hộ không được để trống')
  .max(50, 'Quan hệ với chủ hộ tối đa 50 ký tự')
  .refine((value) => value !== 'Chủ hộ', 'Quan hệ phải khác "Chủ hộ"');

const createResidentBodySchema = z.object({
  householdId: z
    .string({ required_error: 'ID hộ khẩu là bắt buộc' })
    .uuid('ID hộ khẩu không đúng định dạng UUID'),
  fullName: z
    .string({ required_error: 'Họ tên là bắt buộc' })
    .trim()
    .min(1, 'Họ tên không được để trống')
    .max(120, 'Họ tên tối đa 120 ký tự'),
  cccd: nullableCccdSchema,
  dateOfBirth: z.coerce.date({
    required_error: 'Ngày sinh là bắt buộc',
    invalid_type_error: 'Ngày sinh không hợp lệ',
  }),
  gender: z.enum(RESIDENT_GENDERS, {
    errorMap: () => ({ message: 'Giới tính phải là MALE, FEMALE hoặc OTHER' }),
  }),
  phone: nullablePhoneSchema,
  relationshipToHead: relationshipSchema,
  changeType: z.preprocess(emptyToUndefined, z.enum(CREATE_CHANGE_TYPES).default('MOVE_IN')),
  changeDate: z.preprocess(
    emptyToUndefined,
    z.coerce.date({ invalid_type_error: 'Ngày biến động không hợp lệ' }).optional()
  ),
  note: z
    .preprocess(
      (value) => (value === '' ? null : value),
      z.string().trim().max(500, 'Ghi chú tối đa 500 ký tự').nullable().optional()
    )
    .optional(),
});

const updateResidentBodySchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(1, 'Họ tên không được để trống')
      .max(120, 'Họ tên tối đa 120 ký tự')
      .optional(),
    cccd: nullableCccdSchema,
    dateOfBirth: z.coerce.date({ invalid_type_error: 'Ngày sinh không hợp lệ' }).optional(),
    gender: z
      .enum(RESIDENT_GENDERS, {
        errorMap: () => ({ message: 'Giới tính phải là MALE, FEMALE hoặc OTHER' }),
      })
      .optional(),
    phone: nullablePhoneSchema,
    relationshipToHead: relationshipSchema.optional(),
  })
  .refine(
    (data) => Object.values(data).some((value) => value !== undefined),
    'Cần cung cấp ít nhất một trường để cập nhật'
  );

const deleteResidentQuerySchema = z.object({
  changeType: z.preprocess(emptyToUndefined, z.enum(DELETE_CHANGE_TYPES).default('MOVE_OUT')),
  changeDate: z.preprocess(
    emptyToUndefined,
    z.coerce.date({ invalid_type_error: 'Ngày biến động không hợp lệ' }).optional()
  ),
  note: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(500, 'Ghi chú tối đa 500 ký tự').optional()
  ),
});

const listResidentHistoryQuerySchema = z
  .object({
    page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).default(DEFAULT_PAGE)),
    limit: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT)
    ),
    residentId: z.preprocess(
      emptyToUndefined,
      z.string().uuid('ID nhân khẩu không đúng định dạng UUID').optional()
    ),
    householdId: z.preprocess(
      emptyToUndefined,
      z.string().uuid('ID hộ khẩu không đúng định dạng UUID').optional()
    ),
    changeType: z.preprocess(emptyToUndefined, z.enum(RESIDENT_CHANGE_TYPES).optional()),
    from: z.preprocess(
      emptyToUndefined,
      z.coerce.date({ invalid_type_error: 'Ngày bắt đầu không hợp lệ' }).optional()
    ),
    to: z.preprocess(
      emptyToUndefined,
      z.coerce.date({ invalid_type_error: 'Ngày kết thúc không hợp lệ' }).optional()
    ),
  })
  .refine((data) => !data.from || !data.to || data.to.getTime() >= data.from.getTime(), {
    message: 'Ngày kết thúc không được trước ngày bắt đầu',
    path: ['to'],
  });

module.exports = {
  RESIDENT_GENDERS,
  RESIDENCY_STATUSES,
  RESIDENT_CHANGE_TYPES,
  CREATE_CHANGE_TYPES,
  DELETE_CHANGE_TYPES,
  residentIdParamsSchema,
  listResidentsQuerySchema,
  createResidentBodySchema,
  updateResidentBodySchema,
  deleteResidentQuerySchema,
  listResidentHistoryQuerySchema,
};
