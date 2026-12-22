const { z } = require('zod');
const { emptyToUndefined } = require('./pagination');

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Kiểm tra chuỗi YYYY-MM-DD có phải ngày lịch hợp lệ thực tế không (chấp nhận 29/02 năm nhuận, loại 2026-02-30 và chuỗi giờ).
 */
function isStrictIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_REGEX.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/**
 * Chuyển chuỗi YYYY-MM-DD hợp lệ hoặc Date về mốc 00:00:00.000Z.
 */
function parseStrictIsoDate(value) {
  if (!value) {
    return null;
  }
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) {
      return null;
    }
    return startOfUtcDay(value);
  }
  if (!isStrictIsoDate(value)) {
    return null;
  }
  return new Date(`${value}T00:00:00.000Z`);
}

function startOfUtcDay(date) {
  const d = date instanceof Date ? date : new Date(date);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

function startOfNextUtcDay(date) {
  const d = date instanceof Date ? date : new Date(date);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1));
}

/**
 * Tạo điều kiện lọc Prisma paymentDate dùng [from 00:00Z, nextDay(to) 00:00Z)
 * để không bỏ sót giao dịch phát sinh trong ngày kết thúc.
 */
function buildUtcDateRangeFilter(from, to) {
  if (!from && !to) {
    return undefined;
  }
  return {
    ...(from ? { gte: startOfUtcDay(from) } : {}),
    ...(to ? { lt: startOfNextUtcDay(to) } : {}),
  };
}

/**
 * Tạo schema Zod tùy chọn kiểm tra chặt định dạng YYYY-MM-DD và ngày lịch hợp lệ.
 */
function createOptionalIsoDateSchema(
  errorMessage = 'Ngày không hợp lệ (định dạng bắt buộc YYYY-MM-DD)'
) {
  return z.preprocess(
    emptyToUndefined,
    z
      .string({ invalid_type_error: errorMessage })
      .refine(isStrictIsoDate, errorMessage)
      .transform((value) => new Date(`${value}T00:00:00.000Z`))
      .optional()
  );
}

module.exports = {
  ISO_DATE_REGEX,
  isStrictIsoDate,
  parseStrictIsoDate,
  startOfUtcDay,
  startOfNextUtcDay,
  buildUtcDateRangeFilter,
  createOptionalIsoDateSchema,
};
