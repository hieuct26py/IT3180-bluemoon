import { HttpResponse, http } from 'msw';
import { addAuditLog, authorize, db } from '../state';
import {
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  checkDateRange,
  findFeeType,
  findInvoice,
  findPayment,
  findPeriod,
  inDateRange,
  invoiceView,
  isUuid,
  newestFirst,
  nextReceiptCode,
  paymentDetail,
  recalcInvoice,
  remainingOf,
} from '../billing';
import { findApartment, findHousehold, findResident } from '../residency';
import {
  api,
  fail,
  invalidReference,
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

const vnd = (amount) => `${String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, '.')} đ`;
const badId = (label) => validationError({ id: [`ID ${label} không đúng định dạng UUID`] });

/** Chuỗi so sánh nội dung hai lần gửi, không phụ thuộc thứ tự trường. */
const fingerprint = (body) =>
  JSON.stringify(
    Object.keys(body)
      .sort()
      .map((key) => [key, body[key]])
  );

function paymentResult(payment, status, headers) {
  const invoice = payment.invoiceId ? invoiceView(findInvoice(payment.invoiceId)) : null;
  return HttpResponse.json(
    { success: true, data: { payment: paymentDetail(payment), invoice }, meta: null, error: null },
    { status, headers }
  );
}

function checkPayment(body) {
  const { invoiceId, feeTypeId, householdId, payerName, amount, method, paymentDate } = body;
  const errors = {};
  const formErrors = [];
  if ((invoiceId == null) === (feeTypeId == null)) {
    formErrors.push(
      'Gửi đúng một trong hai trường invoiceId (thu hóa đơn) hoặc feeTypeId (góp quỹ)'
    );
  }
  if (invoiceId != null && !isUuid(invoiceId))
    errors.invoiceId = ['ID hóa đơn không đúng định dạng UUID'];
  if (feeTypeId != null && !isUuid(feeTypeId))
    errors.feeTypeId = ['ID quỹ không đúng định dạng UUID'];
  if (householdId != null && !isUuid(householdId)) {
    errors.householdId = ['ID hộ khẩu không đúng định dạng UUID'];
  } else if (feeTypeId != null && householdId == null) {
    errors.householdId = ['Vui lòng chọn hộ góp quỹ'];
  }
  if (!isText(payerName, 120)) errors.payerName = ['Tên người nộp phải từ 1 đến 120 ký tự'];
  if (!Number.isInteger(amount) || amount < 1)
    errors.amount = ['Số tiền phải là số nguyên VND lớn hơn 0'];
  if (method !== undefined && !PAYMENT_METHODS.includes(method)) {
    errors.method = ['Hình thức nộp không hợp lệ'];
  }
  if (paymentDate !== undefined) {
    const time = Date.parse(paymentDate);
    if (typeof paymentDate !== 'string' || Number.isNaN(time)) {
      errors.paymentDate = ['Thời điểm nộp không hợp lệ'];
    } else if (time > Date.now() + 60_000) {
      errors.paymentDate = ['Thời điểm nộp không được ở tương lai'];
    }
  }
  return { errors, formErrors };
}

export const paymentHandlers = [
  http.get(api('/payments'), ({ request }) => {
    const { error } = authorize();
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const get = (key) => searchParams.get(key);
    const errors = checkDateRange(searchParams);
    for (const key of ['householdId', 'invoiceId', 'feeTypeId', 'billingPeriodId']) {
      if (get(key) && !isUuid(get(key))) errors[key] = ['ID không đúng định dạng UUID'];
    }
    if (get('kind') && !['INVOICE', 'VOLUNTARY'].includes(get('kind'))) {
      errors.kind = ['Loại phiếu chỉ nhận INVOICE hoặc VOLUNTARY'];
    }
    if (get('status') && !PAYMENT_STATUSES.includes(get('status'))) {
      errors.status = ['Trạng thái không hợp lệ'];
    }
    if (get('method') && !PAYMENT_METHODS.includes(get('method'))) {
      errors.method = ['Hình thức nộp không hợp lệ'];
    }
    if (!isEmpty(errors)) return validationError(errors);

    const items = db.payments
      .filter((payment) => {
        const invoice = payment.invoiceId ? findInvoice(payment.invoiceId) : null;
        const household = findHousehold(payment.householdId);
        return (
          (!get('kind') || (get('kind') === 'INVOICE') === Boolean(invoice)) &&
          (!get('householdId') || payment.householdId === get('householdId')) &&
          (!get('invoiceId') || payment.invoiceId === get('invoiceId')) &&
          (!get('feeTypeId') || payment.feeTypeId === get('feeTypeId')) &&
          (!get('billingPeriodId') || invoice?.billingPeriodId === get('billingPeriodId')) &&
          (!get('status') || payment.status === get('status')) &&
          (!get('method') || payment.method === get('method')) &&
          inDateRange(payment.paymentDate, searchParams) &&
          matches(
            get('search'),
            payment.receiptCode,
            payment.payerName,
            household.householdCode,
            findApartment(household.apartmentId).code
          )
        );
      })
      .sort(newestFirst)
      .map(paymentDetail);
    return paginate(items, searchParams);
  }),

  http.post(api('/payments'), async ({ request }) => {
    const { user, error } = authorize('ADMIN', 'ACCOUNTANT');
    if (error) return error;

    const key = request.headers.get('Idempotency-Key')?.trim();
    if (!key || key.length > 100) {
      return fail(
        400,
        'IDEMPOTENCY_KEY_REQUIRED',
        'Thiếu header Idempotency-Key (tối đa 100 ký tự).'
      );
    }
    const body = await readBody(request);
    const requestHash = fingerprint(body);
    const previous = db.payments.find((payment) => payment.idempotencyKey === key);
    if (previous) {
      if (previous.requestHash !== requestHash) {
        return fail(
          409,
          'IDEMPOTENCY_KEY_REUSED',
          'Idempotency-Key đã được dùng cho một phiếu thu khác.'
        );
      }
      return paymentResult(previous, 200, { 'Idempotent-Replayed': 'true' });
    }

    const { errors, formErrors } = checkPayment(body);
    if (!isEmpty(errors) || formErrors.length > 0) return validationError(errors, formErrors);

    const { invoiceId, feeTypeId, payerName, amount, method = 'CASH' } = body;
    let householdId = body.householdId;
    let invoice = null;
    if (invoiceId) {
      invoice = findInvoice(invoiceId);
      if (!invoice) return invalidReference('Hóa đơn không tồn tại');
      if (householdId && householdId !== invoice.householdId) {
        return invalidReference('Hộ khẩu không khớp với hóa đơn');
      }
      householdId = invoice.householdId;
      if (invoice.status === 'PAID') {
        return fail(409, 'INVOICE_ALREADY_PAID', 'Hóa đơn này đã được nộp đủ.');
      }
      if (amount > remainingOf(invoice)) {
        return fail(
          400,
          'AMOUNT_EXCEEDS_REMAINING',
          `Số tiền nộp vượt quá số còn nợ của hóa đơn (${vnd(remainingOf(invoice))}).`
        );
      }
    } else {
      const fee = findFeeType(feeTypeId);
      if (!fee || fee.category !== 'VOLUNTARY' || !fee.isActive) {
        return invalidReference('Quỹ tự nguyện không tồn tại hoặc đã kết thúc');
      }
      if (findHousehold(householdId)?.status !== 'ACTIVE') {
        return invalidReference('Hộ khẩu không tồn tại hoặc đã chuyển đi');
      }
    }

    const now = new Date().toISOString();
    const paymentDate = body.paymentDate ? new Date(body.paymentDate).toISOString() : now;
    const payment = {
      id: crypto.randomUUID(),
      receiptCode: nextReceiptCode(paymentDate, !invoice),
      idempotencyKey: key,
      householdId,
      invoiceId: invoiceId ?? null,
      feeTypeId: feeTypeId ?? null,
      payerName: payerName.trim(),
      amount,
      method,
      paymentDate,
      status: 'COMPLETED',
      voidReason: null,
      voidedAt: null,
      collectedById: user.id,
      createdAt: now,
      updatedAt: now,
      requestHash,
    };
    db.payments.push(payment);
    if (invoice) recalcInvoice(invoice);
    addAuditLog(user, 'PAYMENT_RECORDED', 'Payment', payment.id, {
      receiptCode: payment.receiptCode,
      amount,
      invoiceCode: invoice?.invoiceCode ?? null,
      newInvoiceStatus: invoice?.status ?? null,
    });
    return paymentResult(payment, 201);
  }),

  http.get(api('/payments/:id/receipt'), ({ params }) => {
    const { error } = authorize('ADMIN', 'ACCOUNTANT');
    if (error) return error;
    if (!isUuid(params.id)) return badId('phiếu thu');
    const payment = findPayment(params.id);
    if (!payment) return notFound();

    const household = findHousehold(payment.householdId);
    const invoice = payment.invoiceId ? findInvoice(payment.invoiceId) : null;
    const period = invoice ? findPeriod(invoice.billingPeriodId) : null;
    const fee = payment.feeTypeId ? findFeeType(payment.feeTypeId) : null;
    const {
      id,
      receiptCode,
      paymentDate,
      payerName,
      amount,
      method,
      status,
      voidReason,
      voidedAt,
    } = payment;
    return ok({
      receipt: {
        id,
        receiptCode,
        paymentDate,
        payerName,
        amount,
        method,
        status,
        voidReason,
        voidedAt,
        household: {
          householdCode: household.householdCode,
          apartmentCode: findApartment(household.apartmentId).code,
          headResidentName: findResident(household.headResidentId)?.fullName ?? null,
        },
        invoice: invoice
          ? {
              invoiceCode: invoice.invoiceCode,
              billingPeriodCode: period.code,
              billingPeriodName: period.name,
              totalAmount: invoice.totalAmount,
              paidAmount: invoice.paidAmount,
              items: invoice.items.map(({ feeName, quantity, unitPrice, amount: lineAmount }) => ({
                feeName,
                quantity,
                unitPrice,
                amount: lineAmount,
              })),
            }
          : null,
        feeType: fee ? { code: fee.code, name: fee.name } : null,
        collectedBy: { fullName: db.users.find((u) => u.id === payment.collectedById).fullName },
      },
    });
  }),

  http.post(api('/payments/:id/void'), async ({ request, params }) => {
    const { user, error } = authorize('ADMIN', 'ACCOUNTANT');
    if (error) return error;
    if (!isUuid(params.id)) return badId('phiếu thu');
    const { voidReason } = await readBody(request);
    if (!isText(voidReason, 500)) {
      return validationError({ voidReason: ['Lý do hủy phải từ 1 đến 500 ký tự'] });
    }
    const payment = findPayment(params.id);
    if (!payment) return notFound();
    if (payment.status === 'VOIDED') {
      return fail(409, 'PAYMENT_ALREADY_VOIDED', 'Phiếu thu này đã bị hủy trước đó.');
    }

    touch(payment, {
      status: 'VOIDED',
      voidReason: voidReason.trim(),
      voidedAt: new Date().toISOString(),
    });
    const invoice = payment.invoiceId ? findInvoice(payment.invoiceId) : null;
    if (invoice) recalcInvoice(invoice);
    addAuditLog(user, 'PAYMENT_VOIDED', 'Payment', payment.id, {
      receiptCode: payment.receiptCode,
      amount: payment.amount,
      voidReason: payment.voidReason,
      newInvoiceStatus: invoice?.status ?? null,
    });
    return paymentResult(payment, 200);
  }),

  http.get(api('/households/:id/payment-history'), ({ request, params }) => {
    const { error } = authorize();
    if (error) return error;
    if (!isUuid(params.id)) return badId('hộ khẩu');
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    if (status && !PAYMENT_STATUSES.includes(status)) {
      return validationError({ status: ['Trạng thái không hợp lệ'] });
    }
    if (!findHousehold(params.id)) return notFound();

    const items = db.payments
      .filter((item) => item.householdId === params.id && (!status || item.status === status))
      .sort(newestFirst)
      .map(paymentDetail);
    return paginate(items, searchParams);
  }),
];
