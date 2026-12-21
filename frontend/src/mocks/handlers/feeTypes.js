import { http } from 'msw';
import { addAuditLog, authorize, db } from '../state';
import { FEE_CATEGORIES, FEE_METHODS, findFeeType, isMoney, isUuid } from '../billing';
import {
  api,
  fail,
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

const CODE_MESSAGE = 'chỉ được chứa chữ, số, dấu gạch dưới hoặc gạch ngang (2 đến 50 ký tự)';
const isCode = (value) => typeof value === 'string' && /^[A-Za-z0-9_-]{2,50}$/.test(value.trim());
const duplicate = (code, label) =>
  fail(409, 'DUPLICATE_ENTRY', `Mã ${label} '${code}' đã tồn tại trong hệ thống.`);
const parseBoolean = (value) => (value === 'true' ? true : value === 'false' ? false : undefined);

/** Kiểm tra các trường có trong body. `required` là các trường bắt buộc. */
function checkFee(body, required = []) {
  const errors = {};
  for (const field of required) {
    if (body[field] == null) errors[field] = ['Trường này là bắt buộc'];
  }
  const check = (field, valid, message) => {
    if (body[field] !== undefined && !errors[field] && !valid) errors[field] = [message];
  };
  const { code, name, category, calculationMethod, unitPrice, unit, isActive, description } = body;
  check('code', isCode(code), `Mã ${CODE_MESSAGE}`);
  check('name', isText(name, 150), 'Tên phải từ 1 đến 150 ký tự');
  check('category', FEE_CATEGORIES.includes(category), 'Nhóm khoản thu không hợp lệ');
  check(
    'calculationMethod',
    FEE_METHODS.includes(calculationMethod),
    'Phương thức tính phí không hợp lệ'
  );
  check('unitPrice', isMoney(unitPrice), 'Đơn giá phải là số nguyên VND không âm');
  check(
    'unit',
    unit === null || (typeof unit === 'string' && unit.length <= 40),
    'Đơn vị tối đa 40 ký tự'
  );
  check('isActive', typeof isActive === 'boolean', 'isActive phải là true hoặc false');
  check(
    'description',
    description === null || (typeof description === 'string' && description.length <= 1000),
    'Mô tả tối đa 1000 ký tự'
  );
  return errors;
}

/** Khung giá của khoản thu tính theo diện tích, giống AreaBasedFeeStrategy ở backend. */
function priceRangeError(code, calculationMethod, unitPrice) {
  if (calculationMethod !== 'BY_AREA') return null;
  if (code === 'SERVICE_FEE' && (unitPrice < 2500 || unitPrice > 16500)) {
    return fail(
      400,
      'INVALID_SERVICE_FEE_RANGE',
      'Đơn giá phí dịch vụ phải nằm trong khoảng 2500 - 16500 VND/m²'
    );
  }
  if (code === 'MANAGEMENT_FEE' && unitPrice < 7000) {
    return fail(
      400,
      'INVALID_MANAGEMENT_FEE_RANGE',
      'Đơn giá phí quản lý tối thiểu là 7000 VND/m²'
    );
  }
  return null;
}

function listFees(request, fixed = {}) {
  const { searchParams } = new URL(request.url);
  const category = fixed.category ?? searchParams.get('category');
  const method = fixed.calculationMethod ?? searchParams.get('calculationMethod');
  const isActiveParam = searchParams.get('isActive');
  const isActive = parseBoolean(isActiveParam);
  const errors = {};
  if (category && !FEE_CATEGORIES.includes(category))
    errors.category = ['Nhóm khoản thu không hợp lệ'];
  if (method && !FEE_METHODS.includes(method)) {
    errors.calculationMethod = ['Phương thức tính phí không hợp lệ'];
  }
  if (isActiveParam && isActive === undefined)
    errors.isActive = ['isActive phải là true hoặc false'];
  if (!isEmpty(errors)) return validationError(errors);

  const order = (fee) => FEE_CATEGORIES.indexOf(fee.category);
  const items = db.feeTypes
    .filter(
      (fee) =>
        (!category || fee.category === category) &&
        (!method || fee.calculationMethod === method) &&
        (isActive === undefined || fee.isActive === isActive) &&
        matches(searchParams.get('search'), fee.code, fee.name, fee.description)
    )
    .sort((a, b) => order(a) - order(b) || a.createdAt.localeCompare(b.createdAt));
  return paginate(items, searchParams);
}

function createFee(fields) {
  const now = new Date().toISOString();
  const fee = {
    id: crypto.randomUUID(),
    unit: null,
    isActive: true,
    description: null,
    ...fields,
    createdAt: now,
    updatedAt: now,
  };
  db.feeTypes.push(fee);
  return fee;
}

export const feeTypeHandlers = [
  http.get(api('/fee-types'), ({ request }) => {
    const { error } = authorize();
    return error ?? listFees(request);
  }),

  http.post(api('/fee-types'), async ({ request }) => {
    const { user, error } = authorize('ADMIN', 'ACCOUNTANT');
    if (error) return error;

    const body = await readBody(request);
    const errors = checkFee(body, ['code', 'name', 'category', 'calculationMethod', 'unitPrice']);
    if (!isEmpty(errors)) return validationError(errors);
    const code = body.code.trim().toUpperCase();
    if (db.feeTypes.some((fee) => fee.code === code)) return duplicate(code, 'khoản thu');
    const rangeError = priceRangeError(code, body.calculationMethod, body.unitPrice);
    if (rangeError) return rangeError;

    const { name, category, calculationMethod, unitPrice, unit, isActive, description } = body;
    const feeType = createFee({
      code,
      name: name.trim(),
      category,
      calculationMethod,
      unitPrice,
      ...(unit !== undefined && { unit }),
      ...(isActive !== undefined && { isActive }),
      ...(description !== undefined && { description }),
    });
    addAuditLog(user, 'FEE_TYPE_CREATED', 'FeeType', feeType.id, {
      code,
      newUnitPrice: unitPrice,
    });
    return ok({ feeType }, { status: 201 });
  }),

  http.patch(api('/fee-types/:id'), async ({ request, params }) => {
    const { user, error } = authorize('ADMIN', 'ACCOUNTANT');
    if (error) return error;
    if (!isUuid(params.id))
      return validationError({ id: ['ID khoản thu không đúng định dạng UUID'] });

    const body = await readBody(request);
    const allowed = [
      'name',
      'category',
      'calculationMethod',
      'unitPrice',
      'unit',
      'isActive',
      'description',
    ];
    const changes = Object.fromEntries(
      allowed.filter((key) => key in body).map((k) => [k, body[k]])
    );
    if (isEmpty(changes)) {
      return validationError({}, ['Cần cung cấp ít nhất một trường để cập nhật khoản thu']);
    }
    const errors = checkFee(changes);
    if (!isEmpty(errors)) return validationError(errors);
    const fee = findFeeType(params.id);
    if (!fee) return notFound();

    const method = changes.calculationMethod ?? fee.calculationMethod;
    const rangeError = priceRangeError(fee.code, method, changes.unitPrice ?? fee.unitPrice);
    if (rangeError) return rangeError;

    const before = { unitPrice: fee.unitPrice, isActive: fee.isActive };
    if (typeof changes.name === 'string') changes.name = changes.name.trim();
    touch(fee, changes);
    const priceChanged = before.unitPrice !== fee.unitPrice;
    if (priceChanged || before.isActive !== fee.isActive) {
      addAuditLog(
        user,
        priceChanged ? 'FEE_PRICE_UPDATED' : 'FEE_TYPE_STATUS_UPDATED',
        'FeeType',
        fee.id,
        {
          code: fee.code,
          previousUnitPrice: before.unitPrice,
          newUnitPrice: fee.unitPrice,
          previousIsActive: before.isActive,
          newIsActive: fee.isActive,
        }
      );
    }
    return ok({ feeType: fee });
  }),

  http.delete(api('/fee-types/:id'), ({ params }) => {
    const { user, error } = authorize('ADMIN', 'ACCOUNTANT');
    if (error) return error;
    if (!isUuid(params.id))
      return validationError({ id: ['ID khoản thu không đúng định dạng UUID'] });
    const fee = findFeeType(params.id);
    if (!fee) return notFound();

    if (fee.isActive) {
      touch(fee, { isActive: false });
      addAuditLog(user, 'FEE_TYPE_DEACTIVATED', 'FeeType', fee.id, { code: fee.code });
    }
    return ok({ feeType: fee });
  }),

  http.get(api('/voluntary-campaigns'), ({ request }) => {
    const { error } = authorize();
    return error ?? listFees(request, { category: 'VOLUNTARY', calculationMethod: 'VOLUNTARY' });
  }),

  http.post(api('/voluntary-campaigns'), async ({ request }) => {
    const { user, error } = authorize('ADMIN', 'ACCOUNTANT');
    if (error) return error;

    const {
      code,
      name,
      unitPrice = 0,
      unit = 'VND',
      isActive,
      description,
    } = await readBody(request);
    const errors = checkFee({ code, name, unitPrice, unit, isActive, description }, [
      'code',
      'name',
    ]);
    if (!isEmpty(errors)) return validationError(errors);
    const normalized = code.trim().toUpperCase();
    if (db.feeTypes.some((fee) => fee.code === normalized)) {
      return duplicate(normalized, 'đợt đóng góp');
    }

    const campaign = createFee({
      code: normalized,
      name: name.trim(),
      category: 'VOLUNTARY',
      calculationMethod: 'VOLUNTARY',
      unitPrice,
      unit,
      ...(isActive !== undefined && { isActive }),
      ...(description !== undefined && { description }),
    });
    addAuditLog(user, 'VOLUNTARY_CAMPAIGN_CREATED', 'FeeType', campaign.id, {
      code: normalized,
      suggestedUnitPrice: unitPrice,
    });
    return ok({ campaign }, { status: 201 });
  }),
];
