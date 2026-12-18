import { http } from 'msw';
import { findResident, temporaryResidenceView } from '../residency';
import { authorize, db } from '../state';
import {
  api,
  conflict,
  invalidReference,
  isDate,
  isEmpty,
  isText,
  matches,
  notFound,
  ok,
  paginate,
  readBody,
  touch,
  validationError,
} from '../utils';

const RESIDENCY_BY_TYPE = {
  TEMPORARY_RESIDENCE: 'TEMPORARY_RESIDENT',
  TEMPORARY_ABSENCE: 'TEMPORARY_ABSENT',
};
const TYPES = Object.keys(RESIDENCY_BY_TYPE);
const STATUSES = ['ACTIVE', 'EXPIRED', 'CANCELLED'];
const EDITABLE = ['endDate', 'address', 'reason', 'status'];

function checkDetails({ address, reason, endDate }, startDate) {
  const errors = {};
  if (!isText(address, 255)) errors.address = ['Địa chỉ phải từ 1 đến 255 ký tự'];
  if (!isText(reason, 500)) errors.reason = ['Lý do phải từ 1 đến 500 ký tự'];
  if (endDate != null && (!isDate(endDate) || endDate < startDate)) {
    errors.endDate = ['Ngày kết thúc không hợp lệ hoặc trước ngày bắt đầu'];
  }
  return errors;
}

export const temporaryResidenceHandlers = [
  http.get(api('/temporary-residences'), ({ request }) => {
    const { error } = authorize();
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const residentId = searchParams.get('residentId');
    const type = searchParams.get('type');
    const status = searchParams.get('status');
    const errors = {};
    if (type && !TYPES.includes(type)) errors.type = ['Loại khai báo không hợp lệ'];
    if (status && !STATUSES.includes(status)) errors.status = ['Trạng thái không hợp lệ'];
    if (!isEmpty(errors)) return validationError(errors);

    const items = db.temporaryResidences
      .map(temporaryResidenceView)
      .filter(
        (item) =>
          (!residentId || item.resident.id === residentId) &&
          (!type || item.type === type) &&
          (!status || item.status === status) &&
          matches(searchParams.get('search'), item.resident.fullName, item.resident.apartmentCode)
      )
      .sort((a, b) => b.startDate.localeCompare(a.startDate));
    return paginate(items, searchParams);
  }),

  http.post(api('/temporary-residences'), async ({ request }) => {
    const { error } = authorize('ADMIN', 'STAFF');
    if (error) return error;

    const body = await readBody(request);
    const { residentId, type, startDate, endDate = null, address, reason } = body;
    const errors = checkDetails(body, startDate);
    if (!residentId) errors.residentId = ['Vui lòng chọn nhân khẩu'];
    if (!TYPES.includes(type)) errors.type = ['Loại khai báo không hợp lệ'];
    if (!isDate(startDate)) errors.startDate = ['Ngày bắt đầu không hợp lệ'];
    if (!isEmpty(errors)) return validationError(errors);

    const resident = findResident(residentId);
    if (!resident?.isActive) {
      return invalidReference('Nhân khẩu không tồn tại hoặc đã chuyển đi');
    }
    const hasActive = db.temporaryResidences.some(
      (item) => item.residentId === residentId && item.status === 'ACTIVE'
    );
    if (hasActive) return conflict('Nhân khẩu đang có khai báo còn hiệu lực');

    const now = new Date().toISOString();
    const record = {
      id: crypto.randomUUID(),
      residentId,
      type,
      startDate,
      endDate,
      address,
      reason,
      status: 'ACTIVE',
      createdAt: now,
      updatedAt: now,
    };
    db.temporaryResidences.push(record);
    touch(resident, { residencyStatus: RESIDENCY_BY_TYPE[type] });
    return ok({ temporaryResidence: temporaryResidenceView(record) }, { status: 201 });
  }),

  http.patch(api('/temporary-residences/:id'), async ({ params, request }) => {
    const { error } = authorize('ADMIN', 'STAFF');
    if (error) return error;

    const body = await readBody(request);
    const changes = {};
    for (const key of EDITABLE) {
      if (body[key] !== undefined) changes[key] = body[key];
    }
    if (isEmpty(changes)) return validationError({}, ['Cần gửi ít nhất một trường để cập nhật']);
    const record = db.temporaryResidences.find((item) => item.id === params.id);
    if (!record) return notFound();
    const errors = checkDetails({ ...record, ...changes }, record.startDate);
    if (changes.status && !['EXPIRED', 'CANCELLED'].includes(changes.status)) {
      errors.status = ['Chỉ có thể chuyển sang EXPIRED hoặc CANCELLED'];
    }
    if (!isEmpty(errors)) return validationError(errors);
    if (record.status !== 'ACTIVE') return conflict('Khai báo đã kết thúc, không thể cập nhật');

    touch(record, changes);
    if (changes.status && record.type === 'TEMPORARY_ABSENCE') {
      touch(findResident(record.residentId), { residencyStatus: 'PERMANENT' });
    }
    return ok({ temporaryResidence: temporaryResidenceView(record) });
  }),
];
