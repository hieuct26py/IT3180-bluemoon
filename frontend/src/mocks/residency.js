/** Dựng dữ liệu trả về và các thao tác dùng chung cho Căn hộ, Hộ khẩu, Nhân khẩu, Tạm trú. */
import { db } from './state';
import { isDate, isPhone, isText, touch } from './utils';

export const HEAD = 'Chủ hộ';
const DEFAULT_RELATIONSHIP = 'Thành viên';

export const findApartment = (id) => db.apartments.find((item) => item.id === id);
export const findHousehold = (id) => db.households.find((item) => item.id === id);
export const findResident = (id) => db.residents.find((item) => item.id === id);
export const membersOf = (householdId) =>
  db.residents.filter((item) => item.householdId === householdId && item.isActive);
export const isHead = (resident) =>
  findHousehold(resident.householdId).headResidentId === resident.id;

export function residentView({ householdId, ...resident }) {
  const household = findHousehold(householdId);
  return {
    ...resident,
    isHead: household.headResidentId === resident.id,
    household: {
      id: household.id,
      householdCode: household.householdCode,
      apartmentCode: findApartment(household.apartmentId).code,
    },
  };
}

export function householdView({ apartmentId, headResidentId, ...household }) {
  const { id, code, floor, areaSqm } = findApartment(apartmentId);
  const head = findResident(headResidentId);
  return {
    ...household,
    apartment: { id, code, floor, areaSqm },
    headResident: head ? { id: head.id, fullName: head.fullName, phone: head.phone } : null,
    memberCount: membersOf(household.id).length,
  };
}

export const householdDetail = (household) => ({
  ...householdView(household),
  residents: membersOf(household.id).map(residentView),
});

export function temporaryResidenceView({ residentId, ...record }) {
  const { id, fullName, cccd, household } = residentView(findResident(residentId));
  const { householdCode, apartmentCode } = household;
  return { ...record, resident: { id, fullName, cccd, householdCode, apartmentCode } };
}

/** Kiểm tra các trường cá nhân có trong body. `required` là các trường bắt buộc. */
export function checkPerson(person, required = []) {
  const errors = {};
  for (const field of required) {
    if (person[field] == null) errors[field] = ['Trường này là bắt buộc'];
  }
  const check = (field, valid, message) => {
    if (person[field] !== undefined && !errors[field] && !valid) errors[field] = [message];
  };
  const { fullName, cccd, dateOfBirth, gender, phone, relationshipToHead } = person;
  check('fullName', isText(fullName, 120), 'Họ tên phải từ 1 đến 120 ký tự');
  check('cccd', cccd === null || /^\d{9,12}$/.test(cccd), 'CCCD phải gồm từ 9 đến 12 chữ số');
  check('dateOfBirth', isDate(dateOfBirth), 'Ngày sinh không hợp lệ');
  check('gender', ['MALE', 'FEMALE', 'OTHER'].includes(gender), 'Giới tính không hợp lệ');
  check(
    'phone',
    phone === null || isPhone(phone),
    'Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0'
  );
  check(
    'relationshipToHead',
    isText(relationshipToHead, 50) && relationshipToHead !== HEAD,
    'Quan hệ phải từ 1 đến 50 ký tự và không phải "Chủ hộ"'
  );
  return errors;
}

export const cccdTaken = (cccd, exceptId) =>
  Boolean(cccd) && db.residents.some((item) => item.cccd === cccd && item.id !== exceptId);

export function addHistory(actor, resident, changeType, changeDate, note = null) {
  db.residentHistories.push({
    id: crypto.randomUUID(),
    residentId: resident.id,
    householdId: resident.householdId,
    changeType,
    changeDate,
    note,
    recordedById: actor.id,
    createdAt: new Date().toISOString(),
  });
}

export function createResident(householdId, person) {
  const now = new Date().toISOString();
  const resident = {
    id: crypto.randomUUID(),
    householdId,
    fullName: person.fullName,
    cccd: person.cccd ?? null,
    dateOfBirth: person.dateOfBirth,
    gender: person.gender,
    phone: person.phone ?? null,
    relationshipToHead: person.relationshipToHead,
    residencyStatus: 'PERMANENT',
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };
  db.residents.push(resident);
  return resident;
}

export function createHousehold({ householdCode, apartmentId, moveInDate }) {
  const now = new Date().toISOString();
  const household = {
    id: crypto.randomUUID(),
    householdCode,
    apartmentId,
    headResidentId: null,
    status: 'ACTIVE',
    moveInDate,
    moveOutDate: null,
    createdAt: now,
    updatedAt: now,
  };
  db.households.push(household);
  touch(findApartment(apartmentId), { status: 'OCCUPIED' });
  return household;
}

export function deactivateResident(actor, resident, changeType, changeDate, note) {
  touch(resident, { isActive: false, residencyStatus: 'MOVED_OUT' });
  db.temporaryResidences
    .filter((item) => item.residentId === resident.id && item.status === 'ACTIVE')
    .forEach((item) => touch(item, { status: 'EXPIRED' }));
  addHistory(actor, resident, changeType, changeDate, note);
}

/** Trả về thông báo lỗi nếu `relationships` sai, ngược lại trả về null. */
export function checkRelationships(relationships, memberIds) {
  if (relationships === undefined) return null;
  const valid =
    Array.isArray(relationships) &&
    relationships.every(
      (item) =>
        memberIds.includes(item?.residentId) &&
        isText(item.relationshipToHead, 50) &&
        item.relationshipToHead !== HEAD
    );
  return valid ? null : 'Danh sách quan hệ với chủ hộ không hợp lệ';
}

/** Đặt chủ hộ và quan hệ của mọi thành viên với chủ hộ đó. */
export function assignHead(household, headResidentId, relationships = []) {
  const byId = new Map(relationships.map((item) => [item.residentId, item.relationshipToHead]));
  touch(household, { headResidentId });
  for (const member of membersOf(household.id)) {
    const relationshipToHead =
      member.id === headResidentId ? HEAD : (byId.get(member.id) ?? DEFAULT_RELATIONSHIP);
    touch(member, { relationshipToHead });
  }
}
