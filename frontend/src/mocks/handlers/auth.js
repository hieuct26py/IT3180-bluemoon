import { http } from 'msw';
import { addAuditLog, authorize, db, endSession, startSession } from '../state';
import { api, fail, ok, readBody, validationError } from '../utils';

export const authHandlers = [
  http.post(api('/auth/login'), async ({ request }) => {
    const { username, password } = await readBody(request);
    const errors = {};
    if (!username) errors.username = ['Vui lòng nhập tên đăng nhập'];
    if (!password) errors.password = ['Vui lòng nhập mật khẩu'];
    if (Object.keys(errors).length > 0) return validationError(errors);

    const user = db.users.find((item) => item.username === username);
    if (!user || user.status !== 'ACTIVE' || db.passwords.get(user.id) !== password) {
      return fail(401, 'INVALID_CREDENTIALS', 'Sai tên đăng nhập hoặc mật khẩu');
    }
    startSession(user.id);
    return ok({ user });
  }),

  http.post(api('/auth/logout'), () => {
    endSession();
    return ok({ loggedOut: true });
  }),

  http.post(api('/auth/refresh'), () => {
    const { user, error } = authorize();
    return error ?? ok({ user });
  }),

  http.get(api('/auth/me'), () => {
    const { user, error } = authorize();
    return error ?? ok({ user });
  }),

  http.patch(api('/auth/change-password'), async ({ request }) => {
    const { user, error } = authorize();
    if (error) return error;

    const { currentPassword, newPassword } = await readBody(request);
    const errors = {};
    if (!currentPassword) errors.currentPassword = ['Vui lòng nhập mật khẩu hiện tại'];
    if (typeof newPassword !== 'string' || newPassword.length < 8 || newPassword.length > 72) {
      errors.newPassword = ['Mật khẩu mới phải từ 8 đến 72 ký tự'];
    } else if (newPassword === currentPassword) {
      errors.newPassword = ['Mật khẩu mới phải khác mật khẩu hiện tại'];
    }
    if (Object.keys(errors).length > 0) return validationError(errors);
    if (db.passwords.get(user.id) !== currentPassword) {
      return fail(400, 'INVALID_CURRENT_PASSWORD', 'Mật khẩu hiện tại không đúng');
    }

    db.passwords.set(user.id, newPassword);
    addAuditLog(user, 'PASSWORD_CHANGED', 'User', user.id);
    endSession();
    return ok({ passwordChanged: true });
  }),
];
