/**
 * IT-PERF: Thời gian phản hồi theo NFR-06 trên dữ liệu seed.
 * Mỗi API được gọi một lần để làm nóng kết nối CSDL, sau đó đo lần gọi thứ hai.
 * Seed chỉ có vài hộ, nên đây là ngưỡng tối thiểu. Đo với 500 hộ nằm ngoài phạm vi Integration Test.
 */
const request = require('supertest');
const { createApp } = require('../../src/app');
const { prisma, resetDatabase, disconnectDatabase } = require('./helpers/db');
const { seedUsersByRole } = require('./helpers/fixtures');
const { bearer } = require('./helpers/auth');

const API_LIMIT_MS = 500;
const EXPORT_LIMIT_MS = 3000;

let app;
let accountant;
let periodId;

beforeAll(async () => {
  await resetDatabase();
  app = createApp();
  accountant = bearer((await seedUsersByRole()).ACCOUNTANT);
  periodId = (await prisma.billingPeriod.findFirst({ where: { code: '2026-10' } })).id;
});

afterAll(async () => {
  await disconnectDatabase();
});

async function timed(url) {
  await request(app).get(url).set(accountant);
  const started = process.hrtime.bigint();
  const res = await request(app).get(url).set(accountant);
  const elapsedMs = Number(process.hrtime.bigint() - started) / 1e6;
  return { res, elapsedMs };
}

describe('NFR-06 thời gian phản hồi', () => {
  test.each([
    ['dashboard', '/api/stats/dashboard'],
    ['tra cứu công nợ', '/api/stats/debtors'],
    ['danh sách hộ khẩu', '/api/households'],
    ['danh sách nhân khẩu', '/api/residents'],
    ['danh sách hóa đơn', '/api/invoices'],
    ['danh sách phiếu thu', '/api/payments'],
    ['danh sách phương tiện', '/api/vehicles'],
    ['tổng hợp v2', '/api/stats/v2-summary'],
  ])(`IT-PERF-01 %s phản hồi dưới ${API_LIMIT_MS}ms`, async (_label, url) => {
    const { res, elapsedMs } = await timed(url);

    expect(res.status).toBe(200);
    expect(elapsedMs).toBeLessThan(API_LIMIT_MS);
  });

  test.each([
    [
      'sổ thu phí tháng (xlsx)',
      () => `/api/reports/export/monthly?billingPeriodId=${periodId}&format=xlsx`,
    ],
    [
      'bảng đối soát thu hộ (xlsx)',
      () => `/api/reports/export/utilities?billingPeriodId=${periodId}&format=xlsx`,
    ],
  ])(`IT-PERF-02 xuất %s dưới ${EXPORT_LIMIT_MS}ms`, async (_label, url) => {
    const { res, elapsedMs } = await timed(url());

    expect(res.status).toBe(200);
    expect(elapsedMs).toBeLessThan(EXPORT_LIMIT_MS);
  });
});
