import { http } from 'msw';
import { addAuditLog, authorize, db } from '../state';
import {
  api,
  conflict,
  duplicate,
  isEmpty,
  isPhone,
  isText,
  matches,
  notFound,
  ok,
  paginate,
  readBody,
  touch,
  validationError,
} from '../utils';

const ROLES = ['ADMIN', 'ACCOUNTANT', 'STAFF'];
const STATUSES = ['ACTIVE', 'DISABLED'];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME = /^[a-zA-Z0-9._-]{3,50}$/;

const emailTaken = (email, exceptId) =>
  Boolean(email) && db.users.some((user) => user.email === email && user.id !== exceptId);

function checkContact({ fullName, email, phone }) {
  const errors = {};
  if (fullName !== undefined && !isText(fullName, 120)) {
    errors.fullName = ['Họ tên phải từ 1 đến 120 ký tự'];
  }
  if (email != null && !EMAIL.test(email)) errors.email = ['Email không hợp lệ'];
  if (phone != null && !isPhone(phone)) {
    errors.phone = ['Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0'];
  }
  return errors;
}

/** Dùng chung cho đổi vai trò và đổi trạng thái. */
function updateFieldHandler(path, field, allowed, action, buildDetail) {
  return http.patch(api(path), async ({ params, request }) => {
    const { user: actor, error } = authorize('ADMIN');
    if (error) return error;

    const value = (await readBody(request))[field];
    if (!allowed.includes(value)) {
      return validationError({ [field]: [`Giá trị phải là một trong: ${allowed.join(', ')}`] });
    }
    const target = db.users.find((user) => user.id === params.id);
    if (!target) return notFound();
    if (target.id === actor.id) {
      return conflict('Không thể thực hiện thao tác này trên chính tài khoản của bạn');
    }

    const detail = buildDetail(target[field], value);
    touch(target, { [field]: value });
    addAuditLog(actor, action, 'User', target.id, detail);
    return ok({ user: target });
  });
}

export const userHandlers = [
  http.patch(api('/users/profile'), async ({ request }) => {
    const { user, error } = authorize();
    if (error) return error;

    const body = await readBody(request);
    const changes = {};
    for (const key of ['fullName', 'email', 'phone']) {
      if (body[key] !== undefined) changes[key] = body[key];
    }
    if (isEmpty(changes)) return validationError({}, ['Cần gửi ít nhất một trường để cập nhật']);
    const errors = checkContact(changes);
    if (!isEmpty(errors)) return validationError(errors);
    if (emailTaken(changes.email, user.id)) return duplicate('email');
    return ok({ user: touch(user, changes) });
  }),

  http.get(api('/users'), ({ request }) => {
    const { error } = authorize('ADMIN');
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const role = searchParams.get('role');
    const status = searchParams.get('status');
    const errors = {};
    if (role && !ROLES.includes(role)) errors.role = ['Vai trò không hợp lệ'];
    if (status && !STATUSES.includes(status)) errors.status = ['Trạng thái không hợp lệ'];
    if (!isEmpty(errors)) return validationError(errors);

    const items = db.users
      .filter(
        (user) =>
          (!role || user.role === role) &&
          (!status || user.status === status) &&
          matches(searchParams.get('search'), user.username, user.fullName, user.email)
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return paginate(items, searchParams);
  }),

  http.post(api('/users'), async ({ request }) => {
    const { user: actor, error } = authorize('ADMIN');
    if (error) return error;

    const body = await readBody(request);
    const { username, password, fullName = '', email = null, phone = null, role } = body;
    const errors = checkContact({ fullName, email, phone });
    if (!USERNAME.test(username ?? '')) {
      errors.username = ['Tên đăng nhập từ 3 đến 50 ký tự, chỉ gồm chữ, số và . _ -'];
    }
    if (typeof password !== 'string' || password.length < 8 || password.length > 72) {
      errors.password = ['Mật khẩu phải từ 8 đến 72 ký tự'];
    }
    if (!ROLES.includes(role)) errors.role = ['Vai trò không hợp lệ'];
    if (!isEmpty(errors)) return validationError(errors);
    if (db.users.some((user) => user.username === username)) return duplicate('username');
    if (emailTaken(email)) return duplicate('email');

    const now = new Date().toISOString();
    const user = {
      id: crypto.randomUUID(),
      username,
      fullName,
      email,
      phone,
      role,
      status: 'ACTIVE',
      createdAt: now,
      updatedAt: now,
    };
    db.users.push(user);
    db.passwords.set(user.id, password);
    addAuditLog(actor, 'ACCOUNT_CREATED', 'User', user.id, { username, role });
    return ok({ user }, { status: 201 });
  }),

  updateFieldHandler(
    '/users/:id/role',
    'role',
    ROLES,
    'ACCOUNT_ROLE_UPDATED',
    (previousRole, newRole) => ({ previousRole, newRole })
  ),

  updateFieldHandler(
    '/users/:id/status',
    'status',
    STATUSES,
    'ACCOUNT_STATUS_CHANGED',
    (previousStatus, newStatus) => ({ previousStatus, newStatus })
  ),
];
