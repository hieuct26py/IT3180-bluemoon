import { http } from 'msw';
import { authorize, db } from '../state';
import { api, paginate, validationError } from '../utils';

export const auditLogHandlers = [
  http.get(api('/audit-logs'), ({ request }) => {
    const { error } = authorize('ADMIN');
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const actorId = searchParams.get('actorId');
    const action = searchParams.get('action');
    const entityType = searchParams.get('entityType');
    const from = searchParams.get('from');
    const to = searchParams.get('to');

    const errors = {};
    if (from && Number.isNaN(Date.parse(from))) errors.from = ['Thời gian không hợp lệ'];
    if (to && Number.isNaN(Date.parse(to))) errors.to = ['Thời gian không hợp lệ'];
    if (from && to && Date.parse(to) < Date.parse(from)) {
      errors.to = ['Thời điểm kết thúc không được trước thời điểm bắt đầu'];
    }
    if (Object.keys(errors).length > 0) return validationError(errors);

    const items = db.auditLogs
      .filter(
        (log) =>
          (!actorId || log.actor?.id === actorId) &&
          (!action || log.action === action) &&
          (!entityType || log.entityType === entityType) &&
          (!from || Date.parse(log.createdAt) >= Date.parse(from)) &&
          (!to || Date.parse(log.createdAt) <= Date.parse(to))
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return paginate(items, searchParams);
  }),
];
