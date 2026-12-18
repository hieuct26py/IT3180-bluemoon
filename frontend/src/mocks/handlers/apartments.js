import { http } from 'msw';
import { authorize, db } from '../state';
import {
  api,
  duplicate,
  isEmpty,
  isText,
  matches,
  ok,
  paginate,
  readBody,
  validationError,
} from '../utils';

const TYPES = ['KIOSK', 'PODIUM', 'RESIDENTIAL', 'PENTHOUSE'];
const STATUSES = ['VACANT', 'OCCUPIED'];
const isFloor = (value) => Number.isInteger(value) && value >= 1 && value <= 30;

export const apartmentHandlers = [
  http.get(api('/apartments'), ({ request }) => {
    const { error } = authorize();
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const floor = searchParams.get('floor');
    const type = searchParams.get('type');
    const status = searchParams.get('status');
    const errors = {};
    if (floor && !isFloor(Number(floor))) errors.floor = ['Tầng phải từ 1 đến 30'];
    if (type && !TYPES.includes(type)) errors.type = ['Loại căn hộ không hợp lệ'];
    if (status && !STATUSES.includes(status)) errors.status = ['Trạng thái không hợp lệ'];
    if (!isEmpty(errors)) return validationError(errors);

    const items = db.apartments
      .filter(
        (item) =>
          (!floor || item.floor === Number(floor)) &&
          (!type || item.type === type) &&
          (!status || item.status === status) &&
          matches(searchParams.get('search'), item.code)
      )
      .sort((a, b) => a.floor - b.floor || a.code.localeCompare(b.code));
    return paginate(items, searchParams);
  }),

  http.post(api('/apartments'), async ({ request }) => {
    const { error } = authorize('ADMIN', 'STAFF');
    if (error) return error;

    const { code, floor, areaSqm, type } = await readBody(request);
    const errors = {};
    if (!isText(code, 20)) errors.code = ['Mã căn hộ phải từ 1 đến 20 ký tự'];
    if (!isFloor(floor)) errors.floor = ['Tầng phải từ 1 đến 30'];
    if (!Number.isFinite(areaSqm) || areaSqm <= 0) errors.areaSqm = ['Diện tích phải lớn hơn 0'];
    if (!TYPES.includes(type)) errors.type = ['Loại căn hộ không hợp lệ'];
    if (!isEmpty(errors)) return validationError(errors);
    if (db.apartments.some((item) => item.code === code)) return duplicate('code');

    const now = new Date().toISOString();
    const apartment = {
      id: crypto.randomUUID(),
      code,
      floor,
      areaSqm,
      type,
      status: 'VACANT',
      createdAt: now,
      updatedAt: now,
    };
    db.apartments.push(apartment);
    return ok({ apartment }, { status: 201 });
  }),
];
