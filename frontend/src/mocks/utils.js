import { HttpResponse } from 'msw';

// Khớp mọi origin, dùng được cả khi baseURL là '/api' lẫn 'http://localhost:4000/api'.
export const api = (path) => `*/api${path}`;

export function ok(data, { status = 200, meta = null } = {}) {
  return HttpResponse.json({ success: true, data, meta, error: null }, { status });
}

export function fail(status, code, message, details) {
  const error = { code, message, ...(details ? { details } : {}) };
  return HttpResponse.json({ success: false, data: null, meta: null, error }, { status });
}

export function validationError(fieldErrors, formErrors = []) {
  return fail(400, 'VALIDATION_ERROR', 'Dữ liệu đầu vào không hợp lệ', {
    formErrors,
    fieldErrors,
  });
}

export const invalidReference = (message) => fail(400, 'INVALID_REFERENCE', message);
export const conflict = (message) => fail(409, 'CONFLICT', message);
export const duplicate = (field) =>
  fail(409, 'DUPLICATE_ENTRY', `Dữ liệu '${field}' đã tồn tại trong hệ thống.`);
export const notFound = () =>
  fail(404, 'NOT_FOUND', 'Không tìm thấy dữ liệu yêu cầu hoặc bản ghi đã bị xóa.');

export const isEmpty = (object) => Object.keys(object).length === 0;
export const touch = (record, changes) =>
  Object.assign(record, changes, { updatedAt: new Date().toISOString() });
export const isPhone = (value) => /^0\d{9}$/.test(value);
export const isText = (value, max) =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= max;

/** Kiểm tra chuỗi YYYY-MM-DD là một ngày có thật. */
export function isDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? '')) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}
export const today = () => new Date().toISOString().slice(0, 10);

/** So khớp từ khóa với một trong các giá trị, không phân biệt hoa thường. */
export function matches(search, ...values) {
  const keyword = (search ?? '').trim().toLowerCase();
  return values.some((value) => (value ?? '').toLowerCase().includes(keyword));
}

export async function readBody(request) {
  try {
    const body = await request.json();
    return body && typeof body === 'object' ? body : {};
  } catch {
    return {};
  }
}

/** Cắt trang một mảng theo ?page & ?limit, trả 400 nếu tham số sai. */
export function paginate(items, searchParams) {
  const page = Number(searchParams.get('page') ?? 1);
  const limit = Number(searchParams.get('limit') ?? 20);
  const errors = {};
  if (!Number.isInteger(page) || page < 1) errors.page = ['page phải là số nguyên từ 1'];
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    errors.limit = ['limit phải là số nguyên từ 1 đến 100'];
  }
  if (Object.keys(errors).length > 0) return validationError(errors);

  const total = items.length;
  const start = (page - 1) * limit;
  return ok(items.slice(start, start + limit), {
    meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
  });
}
