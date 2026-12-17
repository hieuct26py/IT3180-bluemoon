const { z } = require('zod');
const { USER_ROLES, USER_STATUSES } = require('../services/user.service');
const { DEFAULT_PAGE, DEFAULT_LIMIT, MAX_LIMIT, emptyToUndefined } = require('../lib/pagination');

const USERNAME_REGEX = /^[a-zA-Z0-9._-]+$/;
const PHONE_REGEX = /^0\d{9}$/;

const nullableEmailSchema = z.preprocess(
  (val) => {
    if (val === '') {
      return null;
    }
    return typeof val === 'string' ? val.trim() : val;
  },
  z
    .string()
    .email('Email không hợp lệ')
    .max(255, 'Email tối đa 255 ký tự')
    .transform((value) => value.toLowerCase())
    .nullable()
    .optional()
);

const nullablePhoneSchema = z.preprocess((val) => {
  if (val === '') {
    return null;
  }
  return typeof val === 'string' ? val.trim() : val;
}, z.string().regex(PHONE_REGEX, 'Số điện thoại phải gồm 10 chữ số và bắt đầu bằng 0').nullable().optional());

const userIdParamsSchema = z.object({
  id: z
    .string({ required_error: 'ID tài khoản là bắt buộc' })
    .uuid('ID tài khoản không đúng định dạng UUID'),
});

const updateProfileBodySchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(1, 'Họ tên không được để trống')
      .max(120, 'Họ tên tối đa 120 ký tự')
      .optional(),
    email: nullableEmailSchema,
    phone: nullablePhoneSchema,
  })
  .refine(
    (data) => data.fullName !== undefined || data.email !== undefined || data.phone !== undefined,
    {
      message: 'Vui lòng gửi ít nhất một trường (fullName, email hoặc phone) để cập nhật',
    }
  );

const listUsersQuerySchema = z.object({
  page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).default(DEFAULT_PAGE)),
  limit: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT)
  ),
  search: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
  role: z.preprocess(emptyToUndefined, z.enum(USER_ROLES).optional()),
  status: z.preprocess(emptyToUndefined, z.enum(USER_STATUSES).optional()),
});

const createUserBodySchema = z.object({
  username: z
    .string({ required_error: 'Tên đăng nhập là bắt buộc' })
    .trim()
    .min(3, 'Tên đăng nhập phải có ít nhất 3 ký tự')
    .max(50, 'Tên đăng nhập tối đa 50 ký tự')
    .regex(USERNAME_REGEX, 'Tên đăng nhập chỉ được chứa chữ cái, số và ký tự . _ -'),
  password: z
    .string({ required_error: 'Mật khẩu là bắt buộc' })
    .min(8, 'Mật khẩu phải có ít nhất 8 ký tự')
    .max(72, 'Mật khẩu tối đa 72 ký tự'),
  fullName: z
    .string({ required_error: 'Họ tên là bắt buộc' })
    .trim()
    .min(1, 'Họ tên không được để trống')
    .max(120, 'Họ tên tối đa 120 ký tự'),
  email: nullableEmailSchema,
  phone: nullablePhoneSchema,
  role: z.enum(USER_ROLES, {
    required_error: 'Vai trò tài khoản là bắt buộc',
    invalid_type_error: 'Vai trò tài khoản không hợp lệ',
  }),
});

const updateUserRoleBodySchema = z.object({
  role: z.enum(USER_ROLES, {
    required_error: 'Vai trò tài khoản là bắt buộc',
    invalid_type_error: 'Vai trò tài khoản không hợp lệ',
  }),
});

const updateUserStatusBodySchema = z.object({
  status: z.enum(USER_STATUSES, {
    required_error: 'Trạng thái tài khoản là bắt buộc',
    invalid_type_error: 'Trạng thái tài khoản không hợp lệ',
  }),
});

module.exports = {
  userIdParamsSchema,
  updateProfileBodySchema,
  listUsersQuerySchema,
  createUserBodySchema,
  updateUserRoleBodySchema,
  updateUserStatusBodySchema,
};
