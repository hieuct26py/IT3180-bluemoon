import { HttpResponse, http } from 'msw';
import {
  addHistory,
  cccdTaken,
  checkPerson,
  createResident,
  deactivateResident,
  findHousehold,
  findResident,
  householdDetail,
  isHead,
  residentView,
  temporaryResidenceView,
} from '../residency';
import { addAuditLog, authorize, db } from '../state';
import {
  api,
  conflict,
  duplicate,
  invalidReference,
  isDate,
  isEmpty,
  matches,
  notFound,
  ok,
  paginate,
  readBody,
  today,
  touch,
  validationError,
} from '../utils';

const RESIDENCY_STATUSES = ['PERMANENT', 'TEMPORARY_RESIDENT', 'TEMPORARY_ABSENT', 'MOVED_OUT'];
const CHANGE_TYPES = [
  'MOVE_IN',
  'BIRTH',
  'MOVE_OUT',
  'DEATH',
  'SPLIT',
  'CHANGE_HEAD',
  'UPDATE_RELATIONSHIP',
];
const EDITABLE = ['fullName', 'cccd', 'dateOfBirth', 'gender', 'phone', 'relationshipToHead'];
const REQUIRED = ['householdId', 'fullName', 'dateOfBirth', 'gender', 'relationshipToHead'];
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Kiểm tra loại biến động, ngày và ghi chú khi thêm hoặc cho nhân khẩu chuyển đi. */
function checkChange({ changeType, changeDate, note }, allowedTypes) {
  const errors = {};
  if (!allowedTypes.includes(changeType)) errors.changeType = ['Loại biến động không hợp lệ'];
  if (!isDate(changeDate)) errors.changeDate = ['Ngày không hợp lệ'];
  if (note && note.length > 500) errors.note = ['Ghi chú tối đa 500 ký tự'];
  return errors;
}

function toCsv({ households }) {
  const header = ['Mã hộ', 'Căn hộ', 'Họ tên', 'CCCD', 'Ngày sinh', 'Quan hệ', 'Tình trạng cư trú'];
  const rows = households.flatMap((household) =>
    household.residents.map((item) => [
      household.householdCode,
      household.apartment.code,
      item.fullName,
      item.cccd,
      item.dateOfBirth,
      item.relationshipToHead,
      item.residencyStatus,
    ])
  );
  const escape = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
  return `﻿${[header, ...rows].map((row) => row.map(escape).join(',')).join('\r\n')}`;
}

export const residentHandlers = [
  http.get(api('/residents/history'), ({ request }) => {
    const { error } = authorize();
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const residentId = searchParams.get('residentId');
    const householdId = searchParams.get('householdId');
    const changeType = searchParams.get('changeType');
    const from = searchParams.get('from');
    const to = searchParams.get('to');
    const errors = {};
    if (changeType && !CHANGE_TYPES.includes(changeType)) {
      errors.changeType = ['Loại biến động không hợp lệ'];
    }
    if (from && !isDate(from)) errors.from = ['Ngày không hợp lệ'];
    if (to && (!isDate(to) || (from && to < from))) {
      errors.to = ['Ngày kết thúc không hợp lệ hoặc trước ngày bắt đầu'];
    }
    if (!isEmpty(errors)) return validationError(errors);

    const items = db.residentHistories
      .filter(
        (item) =>
          (!residentId || item.residentId === residentId) &&
          (!householdId || item.householdId === householdId) &&
          (!changeType || item.changeType === changeType) &&
          (!from || item.changeDate >= from) &&
          (!to || item.changeDate <= to)
      )
      .sort(
        (a, b) => b.changeDate.localeCompare(a.changeDate) || b.createdAt.localeCompare(a.createdAt)
      )
      .map((item) => {
        const household = findHousehold(item.householdId);
        const recordedBy = db.users.find((user) => user.id === item.recordedById);
        return {
          id: item.id,
          changeType: item.changeType,
          changeDate: item.changeDate,
          note: item.note,
          resident: { id: item.residentId, fullName: findResident(item.residentId).fullName },
          household: { id: household.id, householdCode: household.householdCode },
          recordedBy: recordedBy ? { id: recordedBy.id, fullName: recordedBy.fullName } : null,
          createdAt: item.createdAt,
        };
      });
    return paginate(items, searchParams);
  }),

  http.get(api('/residents/authority-export'), ({ request }) => {
    const { error } = authorize('ADMIN', 'STAFF');
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const format = searchParams.get('format') ?? 'json';
    const floor = searchParams.get('floor');
    const householdId = searchParams.get('householdId');
    const residencyStatus = searchParams.get('residencyStatus');
    const errors = {};
    if (!['json', 'xlsx', 'csv'].includes(format)) errors.format = ['Định dạng không hợp lệ'];
    if (floor && !/^([1-9]|[12]\d|30)$/.test(floor)) errors.floor = ['Tầng phải từ 1 đến 30'];
    if (residencyStatus && !RESIDENCY_STATUSES.slice(0, 3).includes(residencyStatus)) {
      errors.residencyStatus = ['Tình trạng cư trú không hợp lệ'];
    }
    if (!isEmpty(errors)) return validationError(errors);

    const households = db.households
      .filter((item) => item.status === 'ACTIVE' && (!householdId || item.id === householdId))
      .map(householdDetail)
      .filter((item) => !floor || item.apartment.floor === Number(floor))
      .map((item) => ({
        ...item,
        residents: item.residents.filter(
          (resident) => !residencyStatus || resident.residencyStatus === residencyStatus
        ),
      }))
      .filter((item) => item.residents.length > 0);
    const exportedIds = new Set(
      households.flatMap((item) => item.residents.map((resident) => resident.id))
    );
    const data = {
      generatedAt: new Date().toISOString(),
      households,
      temporaryResidences: db.temporaryResidences
        .filter((item) => item.status === 'ACTIVE' && exportedIds.has(item.residentId))
        .map(temporaryResidenceView),
    };
    if (format === 'json') return ok(data);

    // Bản xlsx giả chỉ để thử nút tải về, không mở được bằng Excel.
    return new HttpResponse(format === 'csv' ? toCsv(data) : 'mock xlsx', {
      headers: {
        'Content-Type': format === 'csv' ? 'text/csv; charset=utf-8' : XLSX,
        'Content-Disposition': `attachment; filename="du-lieu-cu-tru.${format}"`,
      },
    });
  }),

  http.get(api('/residents'), ({ request }) => {
    const { error } = authorize();
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const householdId = searchParams.get('householdId');
    const residencyStatus = searchParams.get('residencyStatus');
    const isActive = searchParams.get('isActive') ?? 'true';
    const errors = {};
    if (residencyStatus && !RESIDENCY_STATUSES.includes(residencyStatus)) {
      errors.residencyStatus = ['Tình trạng cư trú không hợp lệ'];
    }
    if (!['true', 'false'].includes(isActive)) errors.isActive = ['Chỉ nhận true hoặc false'];
    if (!isEmpty(errors)) return validationError(errors);

    const items = db.residents
      .filter(
        (item) =>
          String(item.isActive) === isActive &&
          (!householdId || item.householdId === householdId) &&
          (!residencyStatus || item.residencyStatus === residencyStatus) &&
          matches(searchParams.get('search'), item.fullName, item.cccd, item.phone)
      )
      .sort((a, b) => a.fullName.localeCompare(b.fullName, 'vi'))
      .map(residentView);
    return paginate(items, searchParams);
  }),

  http.post(api('/residents'), async ({ request }) => {
    const { user, error } = authorize('ADMIN', 'STAFF');
    if (error) return error;

    const body = await readBody(request);
    const change = {
      changeType: body.changeType ?? 'MOVE_IN',
      changeDate: body.changeDate ?? today(),
      note: body.note ?? null,
    };
    const errors = { ...checkPerson(body, REQUIRED), ...checkChange(change, ['MOVE_IN', 'BIRTH']) };
    if (!isEmpty(errors)) return validationError(errors);
    if (findHousehold(body.householdId)?.status !== 'ACTIVE') {
      return invalidReference('Hộ khẩu không tồn tại hoặc đã chuyển đi');
    }
    if (cccdTaken(body.cccd)) return duplicate('cccd');

    const resident = createResident(body.householdId, body);
    addHistory(user, resident, change.changeType, change.changeDate, change.note);
    addAuditLog(user, 'RESIDENCY_CHANGED', 'Resident', resident.id, {
      changeType: change.changeType,
    });
    return ok({ resident: residentView(resident) }, { status: 201 });
  }),

  http.patch(api('/residents/:id'), async ({ params, request }) => {
    const { user, error } = authorize('ADMIN', 'STAFF');
    if (error) return error;

    const body = await readBody(request);
    const changes = {};
    for (const key of EDITABLE) {
      if (body[key] !== undefined) changes[key] = body[key];
    }
    if (isEmpty(changes)) return validationError({}, ['Cần gửi ít nhất một trường để cập nhật']);
    const errors = checkPerson(changes);
    if (!isEmpty(errors)) return validationError(errors);
    const resident = findResident(params.id);
    if (!resident) return notFound();
    if (!resident.isActive) return conflict('Nhân khẩu đã chuyển đi, không thể cập nhật');
    if (changes.relationshipToHead && isHead(resident)) {
      return conflict('Không thể sửa quan hệ của chủ hộ, cần đổi chủ hộ trước');
    }
    if (cccdTaken(changes.cccd, resident.id)) return duplicate('cccd');

    const { relationshipToHead } = changes;
    const relationshipChanged =
      relationshipToHead && relationshipToHead !== resident.relationshipToHead;
    const note = `${resident.relationshipToHead} → ${relationshipToHead}`;
    touch(resident, changes);
    if (relationshipChanged) {
      addHistory(user, resident, 'UPDATE_RELATIONSHIP', today(), note);
      addAuditLog(user, 'RESIDENCY_CHANGED', 'Resident', resident.id, {
        changeType: 'UPDATE_RELATIONSHIP',
      });
    }
    return ok({ resident: residentView(resident) });
  }),

  http.delete(api('/residents/:id'), ({ params, request }) => {
    const { user, error } = authorize('ADMIN', 'STAFF');
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const changeType = searchParams.get('changeType') ?? 'MOVE_OUT';
    const changeDate = searchParams.get('changeDate') ?? today();
    const note = searchParams.get('note');
    const errors = checkChange({ changeType, changeDate, note }, ['MOVE_OUT', 'DEATH']);
    if (!isEmpty(errors)) return validationError(errors);
    const resident = findResident(params.id);
    if (!resident) return notFound();
    if (!resident.isActive) return conflict('Nhân khẩu đã chuyển đi trước đó');
    if (isHead(resident)) return conflict('Cần đổi chủ hộ trước khi thực hiện thao tác này');

    deactivateResident(user, resident, changeType, changeDate, note);
    addAuditLog(user, 'RESIDENCY_CHANGED', 'Resident', resident.id, { changeType });
    return ok({ resident: residentView(resident) });
  }),
];
