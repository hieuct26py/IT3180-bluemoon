/** Dựng dữ liệu trả về và các thao tác dùng chung cho Khoản thu, Kỳ thu, Thu phí, Thống kê. */
import { db } from './state';
import { findApartment, findHousehold, findResident } from './residency';
import { isDate, touch } from './utils';

export const FEE_CATEGORIES = ['MANDATORY', 'VOLUNTARY', 'PARKING', 'UTILITY'];
export const FEE_METHODS = ['BY_AREA', 'FIXED', 'PER_VEHICLE', 'UTILITY_IMPORT', 'VOLUNTARY'];
export const PAYMENT_METHODS = ['CASH', 'BANK_TRANSFER'];
export const PAYMENT_STATUSES = ['COMPLETED', 'VOIDED'];
export const INVOICE_STATUSES = ['UNPAID', 'PARTIAL', 'PAID'];

export const findFeeType = (id) => db.feeTypes.find((item) => item.id === id);
export const findPeriod = (id) => db.billingPeriods.find((item) => item.id === id);
export const findInvoice = (id) => db.invoices.find((item) => item.id === id);
export const findPayment = (id) => db.payments.find((item) => item.id === id);
const findUser = (id) => db.users.find((item) => item.id === id);

export const isUuid = (value) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value ?? '');
export const isMoney = (value) => Number.isInteger(value) && value >= 0;
export const remainingOf = (invoice) => Math.max(0, invoice.totalAmount - invoice.paidAmount);

/** Phần trăm đã thu, làm tròn một chữ số thập phân như backend. */
export const completionRate = (collected, due) =>
  due > 0 ? Math.round((collected / due) * 1000) / 10 : 0;

/** Kiểm tra cặp from/to dạng YYYY-MM-DD trong query, trả về lỗi theo trường. */
export function checkDateRange(searchParams) {
  const from = searchParams.get('from');
  const to = searchParams.get('to');
  const errors = {};
  if (from && !isDate(from)) errors.from = ['Ngày bắt đầu không hợp lệ'];
  if (to && !isDate(to)) errors.to = ['Ngày kết thúc không hợp lệ'];
  if (!errors.from && !errors.to && from && to && to < from) {
    errors.to = ['Ngày kết thúc không được trước ngày bắt đầu'];
  }
  return errors;
}

/** Ngày nộp (YYYY-MM-DD theo UTC) nằm trong khoảng from/to của query. */
export function inDateRange(dateTime, searchParams) {
  const day = dateTime.slice(0, 10);
  const from = searchParams.get('from');
  const to = searchParams.get('to');
  return (!from || day >= from) && (!to || day <= to);
}

export const billingPeriodView = (period) => ({
  ...period,
  _count: {
    invoices: db.invoices.filter((item) => item.billingPeriodId === period.id).length,
    utilityBills: 0,
  },
});

function householdSummary(householdId) {
  const household = findHousehold(householdId);
  const { id, code, floor, areaSqm, type } = findApartment(household.apartmentId);
  const head = findResident(household.headResidentId);
  return {
    id: household.id,
    householdCode: household.householdCode,
    apartment: { id, code, floor, areaSqm, type },
    headResident: head ? { id: head.id, fullName: head.fullName, phone: head.phone } : null,
  };
}

export function invoiceView({ items, ...invoice }) {
  const { id, code, name, year, month, status } = findPeriod(invoice.billingPeriodId);
  return {
    ...invoice,
    billingPeriod: { id, code, name, year, month, status },
    household: householdSummary(invoice.householdId),
    items: items.map((item) => {
      const fee = findFeeType(item.feeTypeId);
      const { category, calculationMethod, unit } = fee;
      return {
        ...item,
        feeType: { id: fee.id, code: fee.code, category, calculationMethod, unit },
      };
    }),
    _count: { payments: db.payments.filter((item) => item.invoiceId === invoice.id).length },
  };
}

export const newestFirst = (a, b) => b.paymentDate.localeCompare(a.paymentDate);

export const invoiceDetail = (invoice) => ({
  ...invoiceView(invoice),
  payments: db.payments
    .filter((item) => item.invoiceId === invoice.id)
    .sort(newestFirst)
    .map(paymentView),
});

export function paymentView(record) {
  const payment = { ...record };
  delete payment.requestHash; // Chỉ dùng nội bộ để so nội dung khi gửi lại Idempotency-Key
  const { id, username, fullName } = findUser(payment.collectedById);
  return { ...payment, collectedBy: { id, username, fullName } };
}

export function paymentDetail(payment) {
  const household = findHousehold(payment.householdId);
  const invoice = payment.invoiceId ? findInvoice(payment.invoiceId) : null;
  const fee = payment.feeTypeId ? findFeeType(payment.feeTypeId) : null;
  return {
    ...paymentView(payment),
    household: {
      id: household.id,
      householdCode: household.householdCode,
      apartmentCode: findApartment(household.apartmentId).code,
    },
    invoice: invoice
      ? {
          id: invoice.id,
          invoiceCode: invoice.invoiceCode,
          billingPeriodCode: findPeriod(invoice.billingPeriodId).code,
        }
      : null,
    feeType: fee ? { id: fee.id, code: fee.code, name: fee.name } : null,
  };
}

/** Một dòng hóa đơn theo cách tính của khoản thu, chỉ hỗ trợ BY_AREA và FIXED như backend. */
export function lineItem(invoiceId, fee, apartment) {
  const byArea = fee.calculationMethod === 'BY_AREA';
  const quantity = byArea ? apartment.areaSqm : 1;
  return {
    id: crypto.randomUUID(),
    invoiceId,
    feeTypeId: fee.id,
    feeName: fee.name,
    quantity,
    unitPrice: fee.unitPrice,
    amount: Math.round(quantity * fee.unitPrice),
    note: fee.unit ? `${quantity} ${fee.unit}` : null,
  };
}

/** Tính lại số đã thu và trạng thái hóa đơn từ các phiếu COMPLETED. */
export function recalcInvoice(invoice) {
  const paidAmount = db.payments
    .filter((item) => item.invoiceId === invoice.id && item.status === 'COMPLETED')
    .reduce((sum, item) => sum + item.amount, 0);
  let status = 'PARTIAL';
  if (paidAmount === 0) status = 'UNPAID';
  else if (paidAmount >= invoice.totalAmount) status = 'PAID';
  touch(invoice, { paidAmount, status });
}

/** Mã phiếu theo tháng nộp: PT-YYYY-MM-001, góp quỹ là PT-YYYY-MM-VOL-001. */
export function nextReceiptCode(paymentDate, voluntary) {
  const prefix = `PT-${paymentDate.slice(0, 7)}-${voluntary ? 'VOL-' : ''}`;
  const used = db.payments
    .map((item) => item.receiptCode)
    .filter((code) => code.startsWith(prefix) && /^\d+$/.test(code.slice(prefix.length)))
    .map((code) => Number(code.slice(prefix.length)));
  return `${prefix}${String(Math.max(0, ...used) + 1).padStart(3, '0')}`;
}
