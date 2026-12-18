import { http } from 'msw';
import {
  HEAD,
  addHistory,
  assignHead,
  cccdTaken,
  checkPerson,
  checkRelationships,
  createHousehold,
  createResident,
  deactivateResident,
  findApartment,
  findHousehold,
  findResident,
  householdDetail,
  householdView,
  membersOf,
} from '../residency';
import { addAuditLog, authorize, db } from '../state';
import {
  api,
  conflict,
  duplicate,
  invalidReference,
  isDate,
  isEmpty,
  isText,
  matches,
  notFound,
  ok,
  paginate,
  readBody,
  today,
  touch,
  validationError,
} from '../utils';

const STATUSES = ['ACTIVE', 'MOVED_OUT'];
const CODE_ERROR = ['Mã hộ phải từ 1 đến 30 ký tự'];
const DATE_ERROR = ['Ngày không hợp lệ'];
const codeTaken = (code, exceptId) =>
  db.households.some((item) => item.householdCode === code && item.id !== exceptId);
// Căn hộ về VACANT khi không còn hộ ACTIVE nào ở.
const releaseApartmentIfEmpty = (apartmentId) => {
  const occupied = db.households.some(
    (item) => item.apartmentId === apartmentId && item.status === 'ACTIVE'
  );
  if (!occupied) touch(findApartment(apartmentId), { status: 'VACANT' });
};

export const householdHandlers = [
  http.get(api('/households'), ({ request }) => {
    const { error } = authorize();
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const floor = searchParams.get('floor');
    const status = searchParams.get('status');
    const errors = {};
    if (floor && !/^([1-9]|[12]\d|30)$/.test(floor)) errors.floor = ['Tầng phải từ 1 đến 30'];
    if (status && !STATUSES.includes(status)) errors.status = ['Trạng thái không hợp lệ'];
    if (!isEmpty(errors)) return validationError(errors);

    const items = db.households
      .map(householdView)
      .filter(
        (item) =>
          (!floor || item.apartment.floor === Number(floor)) &&
          (!status || item.status === status) &&
          matches(
            searchParams.get('search'),
            item.householdCode,
            item.apartment.code,
            item.headResident?.fullName
          )
      )
      .sort((a, b) => a.householdCode.localeCompare(b.householdCode));
    return paginate(items, searchParams);
  }),

  http.post(api('/households'), async ({ request }) => {
    const { user, error } = authorize('ADMIN', 'STAFF');
    if (error) return error;

    const body = await readBody(request);
    const { householdCode, apartmentId, moveInDate, headResident: head } = body;
    const errors = {};
    if (!isText(householdCode, 30)) errors.householdCode = CODE_ERROR;
    if (!apartmentId) errors.apartmentId = ['Vui lòng chọn căn hộ'];
    if (!isDate(moveInDate)) errors.moveInDate = DATE_ERROR;
    // Giống ZodError.flatten(): lỗi của object lồng nhau gom vào trường cha.
    const headErrors = checkPerson(head ?? {}, ['fullName', 'dateOfBirth', 'gender']);
    if (!isEmpty(headErrors)) errors.headResident = Object.values(headErrors).flat();
    if (!isEmpty(errors)) return validationError(errors);
    if (!findApartment(apartmentId)) return invalidReference('Căn hộ không tồn tại');
    if (codeTaken(householdCode)) return duplicate('householdCode');
    if (cccdTaken(head.cccd)) return duplicate('cccd');

    const household = createHousehold(body);
    const resident = createResident(household.id, { ...head, relationshipToHead: HEAD });
    household.headResidentId = resident.id;
    addHistory(user, resident, 'MOVE_IN', moveInDate);
    addAuditLog(user, 'RESIDENCY_CHANGED', 'Household', household.id, { changeType: 'MOVE_IN' });
    return ok({ household: householdDetail(household) }, { status: 201 });
  }),

  http.get(api('/households/:id'), ({ params }) => {
    const { error } = authorize();
    if (error) return error;
    const household = findHousehold(params.id);
    return household ? ok({ household: householdDetail(household) }) : notFound();
  }),

  http.patch(api('/households/:id'), async ({ params, request }) => {
    const { user, error } = authorize('ADMIN', 'STAFF');
    if (error) return error;

    const { householdCode, apartmentId, moveInDate, status, moveOutDate } = await readBody(request);
    const fields = [householdCode, apartmentId, moveInDate, status, moveOutDate];
    if (fields.every((value) => value === undefined)) {
      return validationError({}, ['Cần gửi ít nhất một trường để cập nhật']);
    }
    const household = findHousehold(params.id);
    if (!household) return notFound();

    const newMoveInDate = moveInDate ?? household.moveInDate;
    const errors = {};
    if (householdCode !== undefined && !isText(householdCode, 30)) {
      errors.householdCode = CODE_ERROR;
    }
    if (apartmentId !== undefined && !apartmentId) {
      errors.apartmentId = ['Vui lòng chọn căn hộ'];
    }
    if (apartmentId !== undefined && status !== undefined) {
      errors.apartmentId = ['Không đổi căn hộ cùng lúc với chuyển đi'];
    }
    if (moveInDate !== undefined && !isDate(moveInDate)) errors.moveInDate = DATE_ERROR;
    if (status !== undefined && status !== 'MOVED_OUT') {
      errors.status = ['Chỉ có thể chuyển sang MOVED_OUT'];
    }
    if (status === 'MOVED_OUT' && (!isDate(moveOutDate) || moveOutDate < newMoveInDate)) {
      errors.moveOutDate = ['Ngày chuyển đi là bắt buộc và không được trước ngày chuyển đến'];
    }
    if (status === undefined && moveOutDate !== undefined) {
      errors.moveOutDate = ['Chỉ gửi ngày chuyển đi khi status là MOVED_OUT'];
    }
    if (!isEmpty(errors)) return validationError(errors);
    if (household.status === 'MOVED_OUT') return conflict('Hộ đã chuyển đi, không thể cập nhật');
    if (householdCode && codeTaken(householdCode, household.id)) return duplicate('householdCode');
    if (apartmentId && !findApartment(apartmentId)) {
      return invalidReference('Căn hộ không tồn tại');
    }

    const oldApartmentId = household.apartmentId;
    touch(household, {
      householdCode: householdCode ?? household.householdCode,
      apartmentId: apartmentId ?? oldApartmentId,
      moveInDate: newMoveInDate,
    });
    if (apartmentId && apartmentId !== oldApartmentId) {
      touch(findApartment(apartmentId), { status: 'OCCUPIED' });
      releaseApartmentIfEmpty(oldApartmentId);
      addAuditLog(user, 'RESIDENCY_CHANGED', 'Household', household.id, {
        changeType: 'CHANGE_APARTMENT',
        fromApartmentId: oldApartmentId,
        toApartmentId: apartmentId,
      });
    }
    if (status === 'MOVED_OUT') {
      for (const member of membersOf(household.id)) {
        deactivateResident(user, member, 'MOVE_OUT', moveOutDate, 'Cả hộ chuyển đi');
      }
      touch(household, { status, moveOutDate });
      releaseApartmentIfEmpty(household.apartmentId);
      addAuditLog(user, 'RESIDENCY_CHANGED', 'Household', household.id, {
        changeType: 'MOVE_OUT',
      });
    }
    return ok({ household: householdDetail(household) });
  }),

  http.post(api('/households/:id/split'), async ({ params, request }) => {
    const { user, error } = authorize('ADMIN', 'STAFF');
    if (error) return error;

    const body = await readBody(request);
    const { householdCode, apartmentId, residentIds, newHeadResidentId, splitDate } = body;
    const ids = Array.isArray(residentIds) ? residentIds : [];
    const errors = {};
    if (!isText(householdCode, 30)) errors.householdCode = CODE_ERROR;
    if (!apartmentId) errors.apartmentId = ['Vui lòng chọn căn hộ'];
    if (ids.length === 0 || new Set(ids).size !== ids.length) {
      errors.residentIds = ['Cần chọn ít nhất một nhân khẩu và không được trùng'];
    }
    if (!ids.includes(newHeadResidentId)) {
      errors.newHeadResidentId = ['Chủ hộ mới phải nằm trong danh sách được tách'];
    }
    if (!isDate(splitDate)) errors.splitDate = DATE_ERROR;
    const relationshipError = checkRelationships(body.relationships, ids);
    if (relationshipError) errors.relationships = [relationshipError];
    if (!isEmpty(errors)) return validationError(errors);

    const source = findHousehold(params.id);
    if (!source) return notFound();
    if (source.status !== 'ACTIVE') return conflict('Hộ đã chuyển đi, không thể tách');
    const memberIds = membersOf(source.id).map((item) => item.id);
    if (!ids.every((id) => memberIds.includes(id))) {
      return invalidReference('Có nhân khẩu không thuộc hộ này hoặc đã chuyển đi');
    }
    if (!findApartment(apartmentId)) return invalidReference('Căn hộ không tồn tại');
    if (ids.includes(source.headResidentId)) {
      return conflict('Cần đổi chủ hộ trước khi tách chủ hộ hiện tại');
    }
    if (codeTaken(householdCode)) return duplicate('householdCode');

    const target = createHousehold({ householdCode, apartmentId, moveInDate: splitDate });
    for (const resident of ids.map(findResident)) {
      touch(resident, { householdId: target.id });
      addHistory(user, resident, 'SPLIT', splitDate, `Tách từ hộ ${source.householdCode}`);
    }
    assignHead(target, newHeadResidentId, body.relationships);
    addAuditLog(user, 'HOUSEHOLD_SPLIT', 'Household', source.id, {
      newHouseholdId: target.id,
      residentCount: ids.length,
    });
    return ok(
      { sourceHousehold: householdDetail(source), newHousehold: householdDetail(target) },
      { status: 201 }
    );
  }),

  http.patch(api('/households/:id/change-head'), async ({ params, request }) => {
    const { user, error } = authorize('ADMIN', 'STAFF');
    if (error) return error;

    const { newHeadResidentId, relationships } = await readBody(request);
    if (!newHeadResidentId) {
      return validationError({ newHeadResidentId: ['Vui lòng chọn chủ hộ mới'] });
    }
    const household = findHousehold(params.id);
    if (!household) return notFound();
    if (household.status !== 'ACTIVE') return conflict('Hộ đã chuyển đi, không thể đổi chủ hộ');
    const memberIds = membersOf(household.id).map((item) => item.id);
    const relationshipError = checkRelationships(relationships, memberIds);
    if (relationshipError) return validationError({ relationships: [relationshipError] });
    if (!memberIds.includes(newHeadResidentId)) {
      return invalidReference('Chủ hộ mới không thuộc hộ này hoặc đã chuyển đi');
    }
    if (household.headResidentId === newHeadResidentId) {
      return conflict('Người này đang là chủ hộ');
    }

    assignHead(household, newHeadResidentId, relationships);
    addHistory(user, findResident(newHeadResidentId), 'CHANGE_HEAD', today());
    addAuditLog(user, 'RESIDENCY_CHANGED', 'Household', household.id, {
      changeType: 'CHANGE_HEAD',
    });
    return ok({ household: householdDetail(household) });
  }),
];
