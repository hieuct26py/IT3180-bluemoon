/**
 * IT-STA, IT-RPT: Dashboard, thống kê theo kỳ, quỹ tự nguyện, tra cứu công nợ, xuất báo cáo (US-40 → US-45).
 * Số liệu mong đợi tính lại từ CSDL để so với API, không ghi cứng theo seed.
 */
const request = require('supertest');
const { createApp } = require('../../src/app');
const { prisma, resetDatabase, disconnectDatabase } = require('./helpers/db');
const { seedUsersByRole } = require('./helpers/fixtures');
const { bearer } = require('./helpers/auth');
const { expectContract } = require('./helpers/contract');

let app;
let accountant;
let period;

beforeAll(async () => {
  await resetDatabase();
  app = createApp();
  accountant = bearer((await seedUsersByRole()).ACCOUNTANT);
  period = await prisma.billingPeriod.findFirst({ where: { code: '2026-10' } });
});

afterAll(async () => {
  await disconnectDatabase();
});

const call = (url) => request(app).get(url).set(accountant);
const sum = (rows, key) => rows.reduce((total, row) => total + row[key], 0);

/** Tách CSV có BOM thành mảng dòng, mỗi dòng là mảng ô (đủ cho dữ liệu không chứa dấu phẩy trong ô). */
function csvRows(res) {
  return res.text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((line) => line.trim() !== '');
}

describe('Thống kê', () => {
  test('IT-STA-01 dashboard khớp số liệu trong CSDL', async () => {
    const [invoices, apartments, households, residents, vehicles] = await Promise.all([
      prisma.invoice.findMany(),
      prisma.apartment.findMany(),
      prisma.household.count({ where: { status: 'ACTIVE' } }),
      prisma.resident.count({ where: { isActive: true } }),
      prisma.vehicle.count({ where: { isActive: true } }),
    ]);

    const res = await call('/api/stats/dashboard');

    expect(res.status).toBe(200);
    expectContract(res, 'get', '/stats/dashboard');
    const data = res.body.data;
    expect(data).toMatchObject({
      totalApartments: apartments.length,
      occupiedApartments: apartments.filter((a) => a.status === 'OCCUPIED').length,
      vacantApartments: apartments.filter((a) => a.status === 'VACANT').length,
      activeHouseholds: households,
      activeResidents: residents,
      activeVehicles: vehicles,
      totalDue: sum(invoices, 'totalAmount'),
      totalCollected: sum(invoices, 'paidAmount'),
    });
    expect(data.totalOutstanding).toBe(data.totalDue - data.totalCollected);
    expect(data.latestPeriod.code).toBe('2026-10');
  });

  test('IT-STA-02 dashboard chỉ cộng phiếu góp quỹ COMPLETED', async () => {
    const voluntary = await prisma.payment.aggregate({
      where: { status: 'COMPLETED', feeTypeId: { not: null } },
      _sum: { amount: true },
    });

    const res = await call('/api/stats/dashboard');

    expect(res.body.data.voluntaryTotal).toBe(voluntary._sum.amount ?? 0);
  });

  test('IT-STA-03 thống kê theo kỳ: tỷ lệ hoàn thành và số hóa đơn đã thu đủ', async () => {
    const invoices = await prisma.invoice.findMany({ where: { billingPeriodId: period.id } });

    const res = await call('/api/stats/by-period?year=2026');

    expect(res.status).toBe(200);
    expectContract(res, 'get', '/stats/by-period');
    const row = res.body.data.periods.find((r) => r.code === '2026-10');
    const due = sum(invoices, 'totalAmount');
    const collected = sum(invoices, 'paidAmount');
    expect(row).toMatchObject({
      invoiceCount: invoices.length,
      paidInvoiceCount: invoices.filter((i) => i.status === 'PAID').length,
      totalDue: due,
      totalCollected: collected,
    });
    expect(row.completionRate).toBeCloseTo((collected / due) * 100, 1);
  });

  test('IT-STA-04 thống kê quỹ tự nguyện: quỹ chưa ai góp vẫn có với số 0', async () => {
    await prisma.feeType.create({
      data: {
        code: 'EMPTY_FUND',
        name: 'Quỹ chưa ai góp',
        category: 'VOLUNTARY',
        calculationMethod: 'VOLUNTARY',
        unitPrice: 0,
      },
    });

    const res = await call('/api/stats/voluntary');

    expect(res.status).toBe(200);
    expectContract(res, 'get', '/stats/voluntary');
    const empty = res.body.data.campaigns.find((c) => c.code === 'EMPTY_FUND');
    expect(empty).toBeDefined();
    expect(empty.totalAmount).toBe(0);
  });

  test('IT-STA-05 tra cứu công nợ chỉ gồm hóa đơn UNPAID, PARTIAL, hạn sớm nhất trước', async () => {
    const res = await call('/api/stats/debtors');

    expect(res.status).toBe(200);
    expectContract(res, 'get', '/stats/debtors');
    expect(res.body.data.length).toBeGreaterThan(0);
    for (const row of res.body.data) {
      expect(['UNPAID', 'PARTIAL']).toContain(row.status);
      expect(row.remainingAmount).toBe(row.totalAmount - row.paidAmount);
    }
    const dueDates = res.body.data.map((row) => row.dueDate.slice(0, 10));
    expect(dueDates).toEqual([...dueDates].sort());
  });

  test('IT-STA-06 lọc công nợ theo trạng thái PARTIAL', async () => {
    const res = await call('/api/stats/debtors?status=PARTIAL');

    expect(res.status).toBe(200);
    expect(res.body.data.map((row) => row.household.householdCode)).toEqual(['HK-K101']);
  });
});

describe('Xuất báo cáo', () => {
  test('IT-RPT-01 báo cáo kỳ thu dạng CSV: mỗi hóa đơn một dòng', async () => {
    const invoiceCount = await prisma.invoice.count({ where: { billingPeriodId: period.id } });

    const res = await call(`/api/reports/export/monthly?billingPeriodId=${period.id}&format=csv`);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    expect(res.headers['content-disposition']).toMatch(/attachment;.*2026-10.*\.csv/);
    const rows = csvRows(res);
    expect(rows.some((line) => line.includes('HK-P3001'))).toBe(true);
    expect(rows.filter((line) => /HK-/.test(line))).toHaveLength(invoiceCount);
  });

  test('IT-RPT-02 báo cáo kỳ thu dạng Excel', async () => {
    const res = await call(`/api/reports/export/monthly?billingPeriodId=${period.id}`);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/spreadsheetml/);
    expect(res.headers['content-disposition']).toMatch(/\.xlsx/);
  });

  test('IT-RPT-03 thiếu kỳ thu trả 400, kỳ không tồn tại trả 404', async () => {
    const missing = await call('/api/reports/export/monthly');
    const notFound = await call(
      '/api/reports/export/monthly?billingPeriodId=00000000-0000-4000-8000-000000000000'
    );

    expect(missing.status).toBe(400);
    expectContract(missing, 'get', '/reports/export/monthly');
    expect(notFound.status).toBe(404);
    expectContract(notFound, 'get', '/reports/export/monthly');
  });

  test('IT-RPT-04 sổ góp quỹ tự nguyện dạng CSV gồm hộ đã góp', async () => {
    const res = await call('/api/reports/export/voluntary?format=csv');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    expect(csvRows(res).some((line) => line.includes('601'))).toBe(true);
  });

  test('IT-RPT-05 khoảng ngày ngược (from sau to) trả 400', async () => {
    const res = await call('/api/reports/export/voluntary?from=2026-12-31&to=2026-01-01');

    expect(res.status).toBe(400);
    expectContract(res, 'get', '/reports/export/voluntary');
  });
});
