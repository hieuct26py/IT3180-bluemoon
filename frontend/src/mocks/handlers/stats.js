import { HttpResponse, http } from 'msw';
import { authorize, db } from '../state';
import {
  checkDateRange,
  completionRate,
  findFeeType,
  findPeriod,
  inDateRange,
  invoiceView,
  isUuid,
  remainingOf,
} from '../billing';
import { findApartment, findHousehold, findResident } from '../residency';
import { api, isEmpty, matches, notFound, ok, paginate, validationError } from '../utils';

const STATUS_LABELS = { UNPAID: 'Chưa nộp', PARTIAL: 'Nộp một phần', PAID: 'Đã nộp đủ' };

/** Tổng phải thu, đã thu, còn nợ và tỷ lệ của một nhóm hóa đơn. */
function amounts(invoices) {
  const totalDue = invoices.reduce((sum, item) => sum + item.totalAmount, 0);
  const totalCollected = invoices.reduce((sum, item) => sum + item.paidAmount, 0);
  return {
    totalDue,
    totalCollected,
    totalOutstanding: Math.max(0, totalDue - totalCollected),
    completionRate: completionRate(totalCollected, totalDue),
  };
}

const invoicesOf = (periodId) => db.invoices.filter((item) => item.billingPeriodId === periodId);
const newestPeriod = (a, b) => b.year - a.year || b.month - a.month;

/** File CSV UTF-8 có BOM. Mock không tạo được .xlsx nên luôn trả CSV. */
function csvFile(baseName, rows) {
  const cell = (value) => {
    const text = String(value ?? '');
    return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  const body = `﻿${rows.map((row) => row.map(cell).join(',')).join('\r\n')}\r\n`;
  return new HttpResponse(body, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${baseName}.csv"`,
    },
  });
}

function checkFormat(searchParams, errors) {
  const format = searchParams.get('format');
  if (format && !['xlsx', 'csv'].includes(format))
    errors.format = ['Định dạng chỉ nhận xlsx hoặc csv'];
}

/** Phiếu góp quỹ COMPLETED theo bộ lọc feeTypeId, from, to. */
function voluntaryPayments(searchParams, feeIds) {
  return db.payments.filter(
    (item) =>
      item.status === 'COMPLETED' &&
      feeIds.includes(item.feeTypeId) &&
      inDateRange(item.paymentDate, searchParams)
  );
}

function checkVoluntaryQuery(searchParams) {
  const feeTypeId = searchParams.get('feeTypeId');
  const errors = checkDateRange(searchParams);
  if (feeTypeId && !isUuid(feeTypeId))
    errors.feeTypeId = ['ID khoản thu không đúng định dạng UUID'];
  return errors;
}

const voluntaryFees = (feeTypeId) =>
  db.feeTypes
    .filter((fee) => fee.category === 'VOLUNTARY' && (!feeTypeId || fee.id === feeTypeId))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

export const statsHandlers = [
  http.get(api('/stats/dashboard'), () => {
    const { error } = authorize();
    if (error) return error;

    const occupied = db.apartments.filter((item) => item.status === 'OCCUPIED').length;
    const latest = [...db.billingPeriods].sort(newestPeriod)[0];
    const overall = amounts(db.invoices);
    const latestAmounts = latest ? amounts(invoicesOf(latest.id)) : null;
    return ok({
      totalApartments: db.apartments.length,
      occupiedApartments: occupied,
      vacantApartments: db.apartments.length - occupied,
      activeHouseholds: db.households.filter((item) => item.status === 'ACTIVE').length,
      activeResidents: db.residents.filter((item) => item.isActive).length,
      activeVehicles: 0,
      ...overall,
      completionRate: latestAmounts ? latestAmounts.completionRate : overall.completionRate,
      latestPeriod: latest
        ? {
            id: latest.id,
            code: latest.code,
            name: latest.name,
            year: latest.year,
            month: latest.month,
            status: latest.status,
            dueDate: latest.dueDate,
            ...latestAmounts,
          }
        : null,
      voluntaryTotal: db.payments
        .filter((item) => item.feeTypeId && item.status === 'COMPLETED')
        .reduce((sum, item) => sum + item.amount, 0),
    });
  }),

  http.get(api('/stats/by-period'), ({ request }) => {
    const { error } = authorize('ADMIN', 'ACCOUNTANT');
    if (error) return error;

    const year = new URL(request.url).searchParams.get('year');
    const value = Number(year);
    if (year && !(Number.isInteger(value) && value >= 2000 && value <= 2100)) {
      return validationError({ year: ['Năm phải từ 2000 đến 2100'] });
    }
    const periods = db.billingPeriods
      .filter((item) => !year || item.year === value)
      .sort((a, b) => -newestPeriod(a, b))
      .map((period) => {
        const invoices = invoicesOf(period.id);
        const { id, code, name, status, dueDate } = period;
        return {
          billingPeriodId: id,
          code,
          name,
          year: period.year,
          month: period.month,
          status,
          dueDate,
          invoiceCount: invoices.length,
          paidInvoiceCount: invoices.filter((item) => item.status === 'PAID').length,
          ...amounts(invoices),
        };
      });
    return ok({ periods });
  }),

  http.get(api('/stats/voluntary'), ({ request }) => {
    const { error } = authorize('ADMIN', 'ACCOUNTANT');
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const errors = checkVoluntaryQuery(searchParams);
    if (!isEmpty(errors)) return validationError(errors);

    const fees = voluntaryFees(searchParams.get('feeTypeId'));
    const payments = voluntaryPayments(
      searchParams,
      fees.map((fee) => fee.id)
    );
    const campaigns = fees.map((fee) => {
      const own = payments.filter((item) => item.feeTypeId === fee.id);
      return {
        feeTypeId: fee.id,
        code: fee.code,
        name: fee.name,
        isActive: fee.isActive,
        description: fee.description,
        totalAmount: own.reduce((sum, item) => sum + item.amount, 0),
        contributionCount: own.length,
        participatingHouseholds: new Set(own.map((item) => item.householdId)).size,
      };
    });
    return ok({
      totalAmount: payments.reduce((sum, item) => sum + item.amount, 0),
      totalContributions: payments.length,
      campaigns,
    });
  }),

  http.get(api('/stats/debtors'), ({ request }) => {
    const { error } = authorize();
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const periodId = searchParams.get('billingPeriodId');
    const floor = searchParams.get('floor');
    const status = searchParams.get('status');
    const errors = {};
    if (periodId && !isUuid(periodId))
      errors.billingPeriodId = ['ID kỳ thu không đúng định dạng UUID'];
    if (floor && !(Number.isInteger(Number(floor)) && floor >= 1 && floor <= 30)) {
      errors.floor = ['Tầng phải từ 1 đến 30'];
    }
    if (status && !['UNPAID', 'PARTIAL'].includes(status)) {
      errors.status = ['Trạng thái công nợ chỉ nhận UNPAID hoặc PARTIAL'];
    }
    if (!isEmpty(errors)) return validationError(errors);

    const items = db.invoices
      .filter((item) => (status ? item.status === status : item.status !== 'PAID'))
      .filter((item) => !periodId || item.billingPeriodId === periodId)
      .map((invoice) => {
        const view = invoiceView(invoice);
        const { id, code, name, year, month, dueDate } = findPeriod(invoice.billingPeriodId);
        const { household } = view;
        return {
          id: invoice.id,
          invoiceCode: invoice.invoiceCode,
          billingPeriodId: invoice.billingPeriodId,
          householdId: invoice.householdId,
          totalAmount: invoice.totalAmount,
          paidAmount: invoice.paidAmount,
          remainingAmount: remainingOf(invoice),
          status: invoice.status,
          dueDate: invoice.dueDate,
          createdAt: invoice.createdAt,
          updatedAt: invoice.updatedAt,
          billingPeriod: { id, code, name, year, month, dueDate },
          household: {
            id: household.id,
            householdCode: household.householdCode,
            apartment: {
              id: household.apartment.id,
              code: household.apartment.code,
              floor: household.apartment.floor,
            },
            headResident: household.headResident,
          },
        };
      })
      .filter(
        (item) =>
          (!floor || item.household.apartment.floor === Number(floor)) &&
          matches(
            searchParams.get('search'),
            item.invoiceCode,
            item.household.householdCode,
            item.household.apartment.code,
            item.household.headResident?.fullName
          )
      )
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || b.createdAt.localeCompare(a.createdAt));
    return paginate(items, searchParams);
  }),

  http.get(api('/reports/export/monthly'), ({ request }) => {
    const { error } = authorize('ADMIN', 'ACCOUNTANT');
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const periodId = searchParams.get('billingPeriodId');
    const errors = {};
    if (!periodId) errors.billingPeriodId = ['Vui lòng chọn kỳ thu'];
    else if (!isUuid(periodId)) errors.billingPeriodId = ['ID kỳ thu không đúng định dạng UUID'];
    checkFormat(searchParams, errors);
    if (!isEmpty(errors)) return validationError(errors);
    const period = findPeriod(periodId);
    if (!period) return notFound();

    const invoices = invoicesOf(period.id).map(invoiceView);
    const feeNames = [
      ...new Set(invoices.flatMap((item) => item.items.map((line) => line.feeName))),
    ];
    const rows = invoices
      .sort((a, b) =>
        a.household.apartment.code.localeCompare(b.household.apartment.code, 'vi', {
          numeric: true,
        })
      )
      .map((invoice, index) => [
        index + 1,
        invoice.household.apartment.code,
        invoice.household.householdCode,
        invoice.household.headResident?.fullName ?? '',
        ...feeNames.map(
          (feeName) => invoice.items.find((line) => line.feeName === feeName)?.amount ?? 0
        ),
        invoice.totalAmount,
        invoice.paidAmount,
        remainingOf(invoice),
        STATUS_LABELS[invoice.status],
      ]);
    const header = [
      'STT',
      'Căn hộ',
      'Mã hộ',
      'Chủ hộ',
      ...feeNames,
      'Tổng phải thu',
      'Đã thu',
      'Còn nợ',
      'Trạng thái',
    ];
    return csvFile(`bluemoon-${period.code}`, [header, ...rows]);
  }),

  http.get(api('/reports/export/voluntary'), ({ request }) => {
    const { error } = authorize('ADMIN', 'ACCOUNTANT');
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const errors = checkVoluntaryQuery(searchParams);
    checkFormat(searchParams, errors);
    if (!isEmpty(errors)) return validationError(errors);

    const fees = voluntaryFees(searchParams.get('feeTypeId'));
    const payments = voluntaryPayments(
      searchParams,
      fees.map((fee) => fee.id)
    );
    const householdIds = [...new Set(payments.map((item) => item.householdId))];
    const rows = householdIds
      .map(findHousehold)
      .sort((a, b) => a.householdCode.localeCompare(b.householdCode, 'vi', { numeric: true }))
      .map((household, index) => {
        const own = payments.filter((item) => item.householdId === household.id);
        const perFee = fees.map((fee) =>
          own
            .filter((item) => item.feeTypeId === fee.id)
            .reduce((sum, item) => sum + item.amount, 0)
        );
        const head = findResident(household.headResidentId)?.fullName ?? '';
        const apartmentCode = findApartment(household.apartmentId).code;
        return [
          index + 1,
          `${apartmentCode} - ${head}`,
          ...perFee,
          perFee.reduce((a, b) => a + b, 0),
          '',
        ];
      });
    const header = ['STT', 'Căn hộ/Chủ hộ', ...fees.map((fee) => fee.name), 'Tổng cộng', 'Ký nhận'];
    const label = searchParams.get('feeTypeId')
      ? findFeeType(searchParams.get('feeTypeId'))?.code
      : null;
    return csvFile(`bluemoon-quy-tu-nguyen${label ? `-${label}` : ''}`, [header, ...rows]);
  }),
];
