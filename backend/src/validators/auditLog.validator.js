const { z } = require('zod');
const { DEFAULT_PAGE, DEFAULT_LIMIT, MAX_LIMIT, emptyToUndefined } = require('../lib/pagination');

const ISO_DATE_TIME_REGEX =
  /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})?)?$/;

function createOptionalDateTimeSchema(invalidMessage) {
  return z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .refine(
        (val) => ISO_DATE_TIME_REGEX.test(val) && !Number.isNaN(Date.parse(val)),
        invalidMessage
      )
      .optional()
  );
}

const listAuditLogsQuerySchema = z
  .object({
    page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).default(DEFAULT_PAGE)),
    limit: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT)
    ),
    actorId: z.preprocess(
      emptyToUndefined,
      z.string().trim().uuid('ID người thực hiện không đúng định dạng UUID').optional()
    ),
    action: z.preprocess(
      emptyToUndefined,
      z.string().trim().max(80, 'Mã hành động tối đa 80 ký tự').optional()
    ),
    entityType: z.preprocess(
      emptyToUndefined,
      z.string().trim().max(50, 'Loại đối tượng tối đa 50 ký tự').optional()
    ),
    from: createOptionalDateTimeSchema(
      'Thời điểm bắt đầu (from) không đúng định dạng ngày giờ ISO-8601'
    ),
    to: createOptionalDateTimeSchema(
      'Thời điểm kết thúc (to) không đúng định dạng ngày giờ ISO-8601'
    ),
  })
  .refine((data) => !data.from || !data.to || Date.parse(data.to) >= Date.parse(data.from), {
    message: 'Thời điểm kết thúc (to) không được trước thời điểm bắt đầu (from)',
    path: ['to'],
  });

module.exports = {
  listAuditLogsQuerySchema,
};
