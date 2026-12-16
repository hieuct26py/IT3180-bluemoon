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
