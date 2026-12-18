const { z } = require('zod');

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 72;

const loginBodySchema = z.object({
  username: z
    .string({ required_error: 'Tên đăng nhập là bắt buộc' })
    .trim()
    .min(1, 'Tên đăng nhập là bắt buộc')
    .max(50, 'Tên đăng nhập tối đa 50 ký tự'),
  password: z
    .string({ required_error: 'Mật khẩu là bắt buộc' })
    .min(1, 'Mật khẩu là bắt buộc')
    .max(MAX_PASSWORD_LENGTH, `Mật khẩu tối đa ${MAX_PASSWORD_LENGTH} ký tự`),
});

const changePasswordBodySchema = z
  .object({
    currentPassword: z
      .string({ required_error: 'Mật khẩu hiện tại là bắt buộc' })
      .min(1, 'Mật khẩu hiện tại là bắt buộc')
      .max(MAX_PASSWORD_LENGTH, `Mật khẩu tối đa ${MAX_PASSWORD_LENGTH} ký tự`),
    newPassword: z
      .string({ required_error: 'Mật khẩu mới là bắt buộc' })
      .min(MIN_PASSWORD_LENGTH, `Mật khẩu mới phải có ít nhất ${MIN_PASSWORD_LENGTH} ký tự`)
      .max(MAX_PASSWORD_LENGTH, `Mật khẩu mới tối đa ${MAX_PASSWORD_LENGTH} ký tự`),
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: 'Mật khẩu mới phải khác mật khẩu hiện tại',
    path: ['newPassword'],
  });

module.exports = {
  MIN_PASSWORD_LENGTH,
  MAX_PASSWORD_LENGTH,
  loginBodySchema,
  changePasswordBodySchema,
};
