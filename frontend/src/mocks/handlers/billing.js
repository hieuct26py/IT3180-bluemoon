import { http } from 'msw';
import { addAuditLog, authorize, db } from '../state';
import {
  FEE_CATEGORIES,
  INVOICE_STATUSES,
  billingPeriodView,
  findFeeType,
  findInvoice,
  findPeriod,
  invoiceDetail,
  invoiceView,
  isUuid,
  lineItem,
} from '../billing';
import { findApartment } from '../residency';
import {
  api,
  fail,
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

const PERIOD_STATUSES = ['OPEN', 'CLOSED'];
const SUPPORTED_METHODS = ['BY_AREA', 'FIXED'];
const badId = (label) => validationError({ id: [`ID ${label} không đúng định dạng UUID`] });
const inRange = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;

export const billingHandlers = [
  http.get(api('/billing-periods'), ({ request }) => {
    const { error } = authorize();
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const year = searchParams.get('year');
    const status = searchParams.get('status');
    const errors = {};
    if (year && !inRange(Number(year), 2020, 2100)) errors.year = ['Năm không hợp lệ'];
    if (status && !PERIOD_STATUSES.includes(status)) errors.status = ['Trạng thái không hợp lệ'];
    if (!isEmpty(errors)) return validationError(errors);

    const items = db.billingPeriods
      .filter(
        (item) =>
          (!year || item.year === Number(year)) &&
          (!status || item.status === status) &&
          matches(searchParams.get('search'), item.code, item.name)
      )
      .sort((a, b) => b.year - a.year || b.month - a.month)
      .map(billingPeriodView);
    return paginate(items, searchParams);
  }),

  http.post(api('/billing-periods'), async ({ request }) => {
    const { user, error } = authorize('ADMIN', 'ACCOUNTANT');
    if (error) return error;

    const { year, month, dueDate, code, name } = await readBody(request);
    const errors = {};
    if (year == null) errors.year = ['Năm kỳ thu là bắt buộc'];
    else if (!inRange(year, 2020, 2100)) errors.year = ['Năm không hợp lệ'];
    if (month == null) errors.month = ['Tháng kỳ thu là bắt buộc'];
    else if (!inRange(month, 1, 12)) errors.month = ['Tháng phải từ 1 đến 12'];
    if (dueDate == null) errors.dueDate = ['Hạn nộp phí là bắt buộc'];
    else if (!isDate(dueDate)) errors.dueDate = ['Hạn nộp phí không hợp lệ'];
    if (code != null && code !== '' && !(isText(code, 20) && code.trim().length >= 3)) {
      errors.code = ['Mã kỳ thu phải từ 3 đến 20 ký tự'];
    }
    if (name != null && name !== '' && !isText(name, 120))
      errors.name = ['Tên kỳ thu tối đa 120 ký tự'];
    if (!isEmpty(errors)) return validationError(errors);

    const mm = String(month).padStart(2, '0');
    const periodCode = code ? code.trim().toUpperCase() : `${year}-${mm}`;
    if (db.billingPeriods.some((item) => item.year === year && item.month === month)) {
      return fail(409, 'DUPLICATE_ENTRY', `Kỳ thu tháng ${mm}/${year} đã tồn tại trong hệ thống.`);
    }
    if (db.billingPeriods.some((item) => item.code === periodCode)) {
      return fail(409, 'DUPLICATE_ENTRY', `Mã kỳ thu '${periodCode}' đã tồn tại trong hệ thống.`);
    }

    const now = new Date().toISOString();
    const period = {
      id: crypto.randomUUID(),
      code: periodCode,
      name: name ? name.trim() : `Kỳ thu tháng ${mm}/${year}`,
      year,
      month,
      dueDate,
      status: 'OPEN',
      createdAt: now,
      updatedAt: now,
    };
    db.billingPeriods.push(period);
    addAuditLog(user, 'BILLING_PERIOD_CREATED', 'BillingPeriod', period.id, {
      code: period.code,
      dueDate,
    });
    return ok({ billingPeriod: billingPeriodView(period) }, { status: 201 });
  }),

  http.post(api('/billing-periods/:id/generate'), async ({ request, params }) => {
    const { user, error } = authorize('ADMIN', 'ACCOUNTANT');
    if (error) return error;
    if (!isUuid(params.id)) return badId('kỳ thu');

    const { feeTypeIds, skipExisting = false } = await readBody(request);
    const errors = {};
    if (
      feeTypeIds !== undefined &&
      !(Array.isArray(feeTypeIds) && feeTypeIds.length > 0 && feeTypeIds.every(isUuid))
    ) {
      errors.feeTypeIds = ['Danh sách khoản thu phải có ít nhất một ID UUID hợp lệ'];
    }
    if (typeof skipExisting !== 'boolean')
      errors.skipExisting = ['skipExisting phải là true hoặc false'];
    if (!isEmpty(errors)) return validationError(errors);

    const period = findPeriod(params.id);
    if (!period) return notFound();
    if (period.status === 'CLOSED') {
      return fail(409, 'BILLING_PERIOD_CLOSED', 'Kỳ thu đã chốt sổ, không thể phát hành hóa đơn.');
    }

    let fees;
    if (feeTypeIds) {
      fees = [...new Set(feeTypeIds)].map(findFeeType);
      if (fees.includes(undefined) || fees.length !== feeTypeIds.length) {
        return fail(400, 'INVALID_FEE_TYPES', 'Một số khoản thu được chọn không tồn tại.');
      }
      if (fees.some((fee) => !fee.isActive)) {
        return fail(
          400,
          'INACTIVE_FEE_TYPES',
          'Không thể phát hành hóa đơn với khoản thu đã ngừng áp dụng.'
        );
      }
    } else {
      fees = db.feeTypes.filter((fee) => fee.category === 'MANDATORY' && fee.isActive);
    }
    if (fees.length === 0) {
      return fail(
        400,
        'NO_ACTIVE_FEE_TYPES',
        'Không có khoản thu bắt buộc đang hoạt động để phát hành hóa đơn.'
      );
    }

    const households = db.households
      .filter((item) => item.status === 'ACTIVE')
      .sort((a, b) => a.householdCode.localeCompare(b.householdCode));
    if (households.length === 0) {
      return fail(
        400,
        'NO_ACTIVE_HOUSEHOLDS',
        'Không có hộ khẩu đang cư trú để phát hành hóa đơn.'
      );
    }
    const billed = new Set(
      db.invoices
        .filter((item) => item.billingPeriodId === period.id)
        .map((item) => item.householdId)
    );
    if (billed.size > 0 && !skipExisting) {
      return fail(
        409,
        'DUPLICATE_PERIOD_GENERATION',
        'Kỳ thu này đã được phát hành hóa đơn trước đó.'
      );
    }
    const targets = households.filter((item) => !billed.has(item.id));
    if (targets.length === 0) {
      return fail(
        409,
        'DUPLICATE_PERIOD_GENERATION',
        'Toàn bộ hộ khẩu đang cư trú đã có hóa đơn trong kỳ thu này.'
      );
    }
    const unsupported = fees.find((fee) => !SUPPORTED_METHODS.includes(fee.calculationMethod));
    if (unsupported) {
      return fail(
        400,
        'UNSUPPORTED_FEE_METHOD',
        `Phương thức '${unsupported.calculationMethod}' của khoản thu '${unsupported.code}' không hỗ trợ phát hành kỳ thu tự động`
      );
    }

    const now = new Date().toISOString();
    const invoices = targets.map((household) => {
      const id = crypto.randomUUID();
      const apartment = findApartment(household.apartmentId);
      const items = fees.map((fee) => lineItem(id, fee, apartment));
      const invoice = {
        id,
        invoiceCode: `INV-${period.code}-${household.householdCode}`,
        billingPeriodId: period.id,
        householdId: household.id,
        totalAmount: items.reduce((sum, item) => sum + item.amount, 0),
        paidAmount: 0,
        status: 'UNPAID',
        dueDate: period.dueDate,
        createdAt: now,
        updatedAt: now,
        items,
      };
      db.invoices.push(invoice);
      return invoice;
    });

    addAuditLog(user, 'INVOICES_GENERATED', 'BillingPeriod', period.id, {
      code: period.code,
      generatedCount: invoices.length,
      totalAmount: invoices.reduce((sum, item) => sum + item.totalAmount, 0),
      feeCodes: fees.map((fee) => fee.code),
    });
    return ok(
      {
        billingPeriod: billingPeriodView(period),
        generatedCount: invoices.length,
        invoices: invoices.map(invoiceView),
      },
      { status: 201 }
    );
  }),

  http.patch(api('/billing-periods/:id/close'), ({ params }) => {
    const { user, error } = authorize('ADMIN', 'ACCOUNTANT');
    if (error) return error;
    if (!isUuid(params.id)) return badId('kỳ thu');
    const period = findPeriod(params.id);
    if (!period) return notFound();
    if (period.status === 'CLOSED') {
      return fail(409, 'BILLING_PERIOD_ALREADY_CLOSED', 'Kỳ thu này đã được chốt sổ trước đó.');
    }

    touch(period, { status: 'CLOSED' });
    addAuditLog(user, 'BILLING_PERIOD_CLOSED', 'BillingPeriod', period.id, {
      code: period.code,
      previousStatus: 'OPEN',
      newStatus: 'CLOSED',
    });
    return ok({ billingPeriod: billingPeriodView(period) });
  }),

  http.get(api('/invoices'), ({ request }) => {
    const { error } = authorize();
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const periodId = searchParams.get('billingPeriodId');
    const householdId = searchParams.get('householdId');
    const status = searchParams.get('status');
    const category = searchParams.get('category');
    const errors = {};
    if (periodId && !isUuid(periodId))
      errors.billingPeriodId = ['ID kỳ thu không đúng định dạng UUID'];
    if (householdId && !isUuid(householdId)) {
      errors.householdId = ['ID hộ khẩu không đúng định dạng UUID'];
    }
    if (status && !INVOICE_STATUSES.includes(status)) errors.status = ['Trạng thái không hợp lệ'];
    if (category && !FEE_CATEGORIES.includes(category))
      errors.category = ['Nhóm khoản thu không hợp lệ'];
    if (!isEmpty(errors)) return validationError(errors);

    const items = db.invoices
      .map(invoiceView)
      .filter(
        (item) =>
          (!periodId || item.billingPeriodId === periodId) &&
          (!householdId || item.householdId === householdId) &&
          (!status || item.status === status) &&
          (!category || item.items.some((line) => line.feeType.category === category)) &&
          matches(
            searchParams.get('search'),
            item.invoiceCode,
            item.household.householdCode,
            item.household.apartment.code,
            item.household.headResident?.fullName
          )
      )
      .sort(
        (a, b) =>
          b.createdAt.localeCompare(a.createdAt) || a.invoiceCode.localeCompare(b.invoiceCode)
      );
    return paginate(items, searchParams);
  }),

  http.get(api('/invoices/:id'), ({ params }) => {
    const { error } = authorize();
    if (error) return error;
    if (!isUuid(params.id)) return badId('hóa đơn');
    const invoice = findInvoice(params.id);
    return invoice ? ok({ invoice: invoiceDetail(invoice) }) : notFound();
  }),
];
