import { HttpResponse, http } from 'msw';
import { addAuditLog, authorize, db } from '../state';
import {
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  findFeeType,
  findInvoice,
  findPayment,
  isUuid,
  newestFirst,
  nextReceiptCode,
  paymentDetail,
  recalcInvoice,
  remainingOf,
} from '../billing';
import { findApartment, findHousehold } from '../residency';
import {
  api,
  fail,
  isEmpty,
  isText,
  matches,
  ok,
  paginate,
  readBody,
  touch,
  validationError,
} from '../utils';

const badId = (label) => validationError({ id: [`ID ${label} không đúng định dạng UUID`] });

function paymentResult(payment, status, idempotentReplay) {
  const data = { payment: paymentDetail(payment) };
  if (idempotentReplay !== undefined) data.idempotentReplay = idempotentReplay;
  return HttpResponse.json({ success: true, data, meta: null, error: null }, { status });
}

/** Kiểm tra body giống createPaymentBodySchema của backend. */
function checkPayment(body) {
  const { invoiceId, feeTypeId, householdId, payerName, amount, method, paymentDate } = body;
  const errors = {};
  const formErrors = [];
  if (Boolean(invoiceId) === Boolean(feeTypeId)) {
    formErrors.push(
      'Phiếu thu phải gắn đúng một đối tượng: hóa đơn tháng (invoiceId) hoặc quỹ tự nguyện (feeTypeId)'
    );
  }
  if (!isUuid(householdId)) errors.householdId = ['ID hộ khẩu không đúng định dạng UUID'];
  if (invoiceId && !isUuid(invoiceId)) errors.invoiceId = ['ID hóa đơn không đúng định dạng UUID'];
  if (feeTypeId && !isUuid(feeTypeId))
    errors.feeTypeId = ['ID khoản thu không đúng định dạng UUID'];
  if (!isText(payerName, 120)) errors.payerName = ['Tên người nộp tiền phải từ 1 đến 120 ký tự'];
  if (!Number.isInteger(amount) || amount < 1)
    errors.amount = ['Số tiền nộp phải là số nguyên VND lớn hơn 0'];
  if (method !== undefined && !PAYMENT_METHODS.includes(method)) {
    errors.method = ['Phương thức thanh toán phải là CASH hoặc BANK_TRANSFER'];
  }
  if (paymentDate && Number.isNaN(Date.parse(paymentDate))) {
    errors.paymentDate = ['Ngày thu không hợp lệ'];
  }
  return { errors, formErrors };
}

export const paymentHandlers = [
  http.get(api('/payments'), ({ request }) => {
    const { error } = authorize();
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const get = (key) => searchParams.get(key);
    const errors = {};
    for (const key of ['householdId', 'invoiceId', 'feeTypeId']) {
      if (get(key) && !isUuid(get(key))) errors[key] = ['ID không đúng định dạng UUID'];
    }
    if (get('status') && !PAYMENT_STATUSES.includes(get('status'))) {
      errors.status = ['Trạng thái không hợp lệ'];
    }
    if (get('method') && !PAYMENT_METHODS.includes(get('method'))) {
      errors.method = ['Phương thức thanh toán không hợp lệ'];
    }
    if (!isEmpty(errors)) return validationError(errors);

    const items = db.payments
      .filter((payment) => {
        const household = findHousehold(payment.householdId);
        return (
          (!get('householdId') || payment.householdId === get('householdId')) &&
          (!get('invoiceId') || payment.invoiceId === get('invoiceId')) &&
          (!get('feeTypeId') || payment.feeTypeId === get('feeTypeId')) &&
          (!get('status') || payment.status === get('status')) &&
          (!get('method') || payment.method === get('method')) &&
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

    const body = await readBody(request);
    const { errors, formErrors } = checkPayment(body);
    if (!isEmpty(errors) || formErrors.length > 0) return validationError(errors, formErrors);

    const key = String(request.headers.get('Idempotency-Key') || body.idempotencyKey || '').trim();
    if (!key) {
      return fail(400, 'MISSING_IDEMPOTENCY_KEY', 'Thiếu khóa chống trùng lặp Idempotency-Key.');
    }

    const { householdId, payerName, amount, method = 'CASH' } = body;
    const invoiceId = body.invoiceId || null;
    const feeTypeId = body.feeTypeId || null;
    const previous = db.payments.find((payment) => payment.idempotencyKey === key);
    if (previous) {
      const sameTarget =
        previous.householdId === householdId &&
        previous.amount === amount &&
        previous.invoiceId === invoiceId &&
        previous.feeTypeId === feeTypeId;
      if (!sameTarget) {
        return fail(
          409,
          'IDEMPOTENCY_KEY_CONFLICT',
          'Idempotency-Key đã được sử dụng cho một giao dịch khác.'
        );
      }
      return paymentResult(previous, 200, true);
    }

    if (!findHousehold(householdId))
      return fail(404, 'NOT_FOUND', 'Không tìm thấy hộ khẩu yêu cầu.');
    const invoice = invoiceId ? findInvoice(invoiceId) : null;
    if (invoiceId) {
      if (!invoice) return fail(404, 'NOT_FOUND', 'Không tìm thấy hóa đơn yêu cầu.');
      if (invoice.householdId !== householdId) {
        return fail(400, 'INVOICE_HOUSEHOLD_MISMATCH', 'Hóa đơn không thuộc hộ khẩu đã chọn.');
      }
      if (remainingOf(invoice) <= 0 || invoice.status === 'PAID') {
        return fail(409, 'INVOICE_ALREADY_PAID', 'Hóa đơn này đã được thanh toán đủ.');
      }
      if (amount > remainingOf(invoice)) {
        return fail(409, 'OVERPAYMENT', 'Số tiền thu vượt quá công nợ còn lại của hóa đơn.');
      }
    } else {
      const fee = findFeeType(feeTypeId);
      if (!fee) return fail(404, 'NOT_FOUND', 'Không tìm thấy quỹ đóng góp tự nguyện.');
      if (fee.category !== 'VOLUNTARY') {
        return fail(
          400,
          'INVALID_VOLUNTARY_FEE',
          'Chỉ hỗ trợ thu trực tiếp không qua hóa đơn đối với quỹ tự nguyện.'
        );
      }
      if (!fee.isActive) {
        return fail(409, 'INACTIVE_FEE_TYPE', 'Đợt đóng góp quỹ tự nguyện này đã ngừng hoạt động.');
      }
    }

    const now = new Date().toISOString();
    const paymentDate = body.paymentDate ? new Date(body.paymentDate).toISOString() : now;
    const payment = {
      id: crypto.randomUUID(),
      receiptCode: nextReceiptCode(paymentDate),
      idempotencyKey: key,
      householdId,
      invoiceId,
      feeTypeId,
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
    };
    db.payments.push(payment);
    if (invoice) recalcInvoice(invoice);
    addAuditLog(user, 'PAYMENT_RECORDED', 'Payment', payment.id, {
      receiptCode: payment.receiptCode,
      householdId,
      invoiceId,
      feeTypeId,
      amount,
      method,
      payerName: payment.payerName,
    });
    return paymentResult(payment, 201, false);
  }),

  http.get(api('/payments/:id/receipt'), ({ params }) => {
    const { error } = authorize();
    if (error) return error;
    if (!isUuid(params.id)) return badId('phiếu thu');
    const payment = findPayment(params.id);
    if (!payment) return fail(404, 'NOT_FOUND', 'Không tìm thấy phiếu thu yêu cầu.');

    const detail = paymentDetail(payment);
    const keys = [
      'id',
      'receiptCode',
      'paymentDate',
      'status',
      'method',
      'amount',
      'payerName',
      'voidReason',
      'voidedAt',
      'household',
      'invoice',
      'feeType',
      'collectedBy',
    ];
    return ok({ receipt: Object.fromEntries(keys.map((key) => [key, detail[key]])) });
  }),

  http.post(api('/payments/:id/void'), async ({ request, params }) => {
    const { user, error } = authorize('ADMIN', 'ACCOUNTANT');
    if (error) return error;
    if (!isUuid(params.id)) return badId('phiếu thu');
    const { voidReason } = await readBody(request);
    if (
      typeof voidReason !== 'string' ||
      voidReason.trim().length < 3 ||
      voidReason.trim().length > 500
    ) {
      return validationError({ voidReason: ['Lý do hủy phiếu thu phải từ 3 đến 500 ký tự'] });
    }
    const payment = findPayment(params.id);
    if (!payment) return fail(404, 'NOT_FOUND', 'Không tìm thấy phiếu thu yêu cầu.');
    if (payment.status === 'VOIDED') {
      return fail(409, 'PAYMENT_ALREADY_VOIDED', 'Phiếu thu này đã được hủy trước đó.');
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
      householdId: payment.householdId,
      invoiceId: payment.invoiceId,
      feeTypeId: payment.feeTypeId,
      amount: payment.amount,
      voidReason: payment.voidReason,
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
    if (!findHousehold(params.id)) return fail(404, 'NOT_FOUND', 'Không tìm thấy hộ khẩu yêu cầu.');

    const items = db.payments
      .filter((item) => item.householdId === params.id && (!status || item.status === status))
      .sort(newestFirst)
      .map(paymentDetail);
    return paginate(items, searchParams);
  }),
];
