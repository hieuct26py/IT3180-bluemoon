const { z } = require('zod');
const { DEFAULT_LIMIT, DEFAULT_PAGE, MAX_LIMIT, emptyToUndefined } = require('../lib/pagination');

const TEMPORARY_RESIDENCE_TYPES = ['TEMPORARY_RESIDENCE', 'TEMPORARY_ABSENCE'];
const TEMPORARY_RESIDENCE_STATUSES = ['ACTIVE', 'EXPIRED', 'CANCELLED'];
const CLOSE_STATUSES = ['EXPIRED', 'CANCELLED'];
const AUTHORITY_EXPORT_FORMATS = ['json', 'xlsx', 'csv'];
const AUTHORITY_RESIDENCY_STATUSES = ['PERMANENT', 'TEMPORARY_RESIDENT', 'TEMPORARY_ABSENT'];

const temporaryResidenceIdParamsSchema = z.object({
  id: z.string().uuid('ID khai báo không đúng định dạng UUID'),
});

const listTemporaryResidencesQuerySchema = z.object({
  page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).default(DEFAULT_PAGE)),
  limit: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT)
  ),
  search: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
  residentId: z.preprocess(
    emptyToUndefined,
    z.string().uuid('ID nhân khẩu không đúng định dạng UUID').optional()
  ),
  type: z.preprocess(emptyToUndefined, z.enum(TEMPORARY_RESIDENCE_TYPES).optional()),
  status: z.preprocess(emptyToUndefined, z.enum(TEMPORARY_RESIDENCE_STATUSES).optional()),
});

const nullableDateSchema = z.preprocess(
  (value) => (value === '' ? null : value),
  z.coerce.date({ invalid_type_error: 'Ngày không hợp lệ' }).nullable().optional()
);

const createTemporaryResidenceBodySchema = z
  .object({
    residentId: z
      .string({ required_error: 'Vui lòng chọn nhân khẩu' })
      .uuid('ID nhân khẩu không đúng định dạng UUID'),
    type: z.enum(TEMPORARY_RESIDENCE_TYPES, {
      errorMap: () => ({
        message: 'Loại khai báo phải là TEMPORARY_RESIDENCE hoặc TEMPORARY_ABSENCE',
      }),
    }),
    startDate: z.coerce.date({
      required_error: 'Ngày bắt đầu là bắt buộc',
      invalid_type_error: 'Ngày bắt đầu không hợp lệ',
    }),
    endDate: nullableDateSchema,
    address: z
      .string({ required_error: 'Địa chỉ là bắt buộc' })
      .trim()
      .min(1, 'Địa chỉ không được để trống')
      .max(255, 'Địa chỉ tối đa 255 ký tự'),
    reason: z
      .string({ required_error: 'Lý do là bắt buộc' })
      .trim()
      .min(1, 'Lý do không được để trống')
      .max(500, 'Lý do tối đa 500 ký tự'),
  })
  .refine((data) => !data.endDate || data.endDate.getTime() >= data.startDate.getTime(), {
    message: 'Ngày kết thúc không được trước ngày bắt đầu',
    path: ['endDate'],
  });

const updateTemporaryResidenceBodySchema = z
  .object({
    endDate: nullableDateSchema,
    address: z
      .string()
      .trim()
      .min(1, 'Địa chỉ không được để trống')
      .max(255, 'Địa chỉ tối đa 255 ký tự')
      .optional(),
    reason: z
      .string()
      .trim()
      .min(1, 'Lý do không được để trống')
      .max(500, 'Lý do tối đa 500 ký tự')
      .optional(),
    status: z
      .enum(CLOSE_STATUSES, {
        errorMap: () => ({ message: 'Chỉ có thể chuyển sang EXPIRED hoặc CANCELLED' }),
      })
      .optional(),
  })
  .refine(
    (data) => Object.values(data).some((value) => value !== undefined),
    'Cần gửi ít nhất một trường để cập nhật'
  );

const authorityExportQuerySchema = z.object({
  format: z.preprocess(emptyToUndefined, z.enum(AUTHORITY_EXPORT_FORMATS).default('json')),
  floor: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(30).optional()),
  householdId: z.preprocess(
    emptyToUndefined,
    z.string().uuid('ID hộ khẩu không đúng định dạng UUID').optional()
  ),
  residencyStatus: z.preprocess(emptyToUndefined, z.enum(AUTHORITY_RESIDENCY_STATUSES).optional()),
});

module.exports = {
  TEMPORARY_RESIDENCE_TYPES,
  TEMPORARY_RESIDENCE_STATUSES,
  CLOSE_STATUSES,
  AUTHORITY_EXPORT_FORMATS,
  AUTHORITY_RESIDENCY_STATUSES,
  temporaryResidenceIdParamsSchema,
  listTemporaryResidencesQuerySchema,
  createTemporaryResidenceBodySchema,
  updateTemporaryResidenceBodySchema,
  authorityExportQuerySchema,
};
