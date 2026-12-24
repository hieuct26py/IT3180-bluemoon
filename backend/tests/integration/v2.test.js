/**
 * IT-VEH, IT-PRK, IT-UTL, IT-V2S: Phương tiện, phí gửi xe, nhập bảng kê thu hộ, thống kê v2 (US-46 → US-55).
 * Seed: 4 xe đang gửi (2 xe máy, 2 ô tô), 1 xe đã ngừng gửi; kỳ 2026-10 có 9 bảng kê điện, nước, internet.
 * Đơn giá seed: PARKING_MOTORBIKE 70.000 đ, PARKING_CAR 1.200.000 đ.
 */
const request = require('supertest');
const { createApp } = require('../../src/app');
const { prisma, resetDatabase, disconnectDatabase } = require('./helpers/db');
const { MISSING_ID, seedUsersByRole } = require('./helpers/fixtures');
const { bearer } = require('./helpers/auth');
const { expectContract } = require('./helpers/contract');

let app;
let staff;
let accountant;
let seed;

beforeEach(async () => {
  await resetDatabase();
  app = createApp();
  const users = await seedUsersByRole();
  staff = bearer(users.STAFF);
  accountant = bearer(users.ACCOUNTANT);
  const [households, period, apartments] = await Promise.all([
    prisma.household.findMany(),
    prisma.billingPeriod.findFirst({ where: { code: '2026-10' } }),
    prisma.apartment.findMany({ include: { utilityBills: true } }),
  ]);
  seed = {
    hh: Object.fromEntries(households.map((h) => [h.householdCode, h])),
    period,
    apt: Object.fromEntries(apartments.map((a) => [a.code, a])),
  };
});

afterAll(async () => {
  await disconnectDatabase();
});

const asStaff = (method, url) => request(app)[method](url).set(staff);
const asAccountant = (method, url) => request(app)[method](url).set(accountant);

describe('Phương tiện', () => {
  const register = (overrides = {}) =>
    asStaff('post', '/api/vehicles').send({
      householdId: seed.hh['HK-601'].id,
      licensePlate: '30k 999.88',
      vehicleType: 'CAR',
      registeredAt: '2026-12-01',
      ...overrides,
    });

  test('IT-VEH-01 đăng ký xe, biển số viết hoa và bỏ khoảng trắng', async () => {
    const res = await register();

    expect(res.status).toBe(201);
    expectContract(res, 'post', '/vehicles');
    expect(res.body.data.vehicle).toMatchObject({ licensePlate: '30K999.88', isActive: true });
    expect(res.body.data.vehicle.registeredAt.slice(0, 10)).toBe('2026-12-01');
  });

  test('IT-VEH-02 trùng biển số với xe đang gửi trả 409 DUPLICATE_LICENSE_PLATE', async () => {
    await register();

    const res = await register({ householdId: seed.hh['HK-K101'].id, licensePlate: '30K999.88' });

    expect(res.status).toBe(409);
    expectContract(res, 'post', '/vehicles');
    expect(res.body.error.code).toBe('DUPLICATE_LICENSE_PLATE');
  });

  test('IT-VEH-03 biển số của xe đã ngừng gửi được đăng ký lại', async () => {
    const old = await prisma.vehicle.findFirst({ where: { isActive: false } });

    const res = await register({ licensePlate: old.licensePlate, vehicleType: old.vehicleType });

    expect(res.status).toBe(201);
  });

  test('IT-VEH-04 hộ không tồn tại trả 404, hộ đã chuyển đi trả 409', async () => {
    await prisma.household.update({
      where: { id: seed.hh['HK-K101'].id },
      data: { status: 'MOVED_OUT' },
    });

    const missing = await register({ householdId: MISSING_ID });
    const inactive = await register({ householdId: seed.hh['HK-K101'].id });

    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('HOUSEHOLD_NOT_FOUND');
    expect(inactive.status).toBe(409);
    expect(inactive.body.error.code).toBe('HOUSEHOLD_INACTIVE');
  });

  test('IT-VEH-05 lọc xe đang gửi theo loại', async () => {
    const res = await asStaff('get', '/api/vehicles?isActive=true&vehicleType=MOTORBIKE');

    expect(res.status).toBe(200);
    expectContract(res, 'get', '/vehicles');
    expect(res.body.data).toHaveLength(2);
    expect(res.body.data.every((v) => v.isActive && v.vehicleType === 'MOTORBIKE')).toBe(true);
  });

  test('IT-VEH-06 sửa loại xe', async () => {
    const created = await register();

    const res = await asStaff('patch', `/api/vehicles/${created.body.data.vehicle.id}`).send({
      vehicleType: 'MOTORBIKE',
    });

    expect(res.status).toBe(200);
    expectContract(res, 'patch', '/vehicles/{id}');
    expect(res.body.data.vehicle.vehicleType).toBe('MOTORBIKE');
  });

  test('IT-VEH-07 ngừng gửi là xóa mềm, giữ bản ghi', async () => {
    const created = await register();
    const id = created.body.data.vehicle.id;

    const res = await asStaff('delete', `/api/vehicles/${id}?unregisteredAt=2026-12-20`);

    expect(res.status).toBe(200);
    expectContract(res, 'delete', '/vehicles/{id}');
    expect(res.body.data.vehicle.isActive).toBe(false);
    expect(res.body.data.vehicle.unregisteredAt.slice(0, 10)).toBe('2026-12-20');
    expect(await prisma.vehicle.findUnique({ where: { id } })).not.toBeNull();
  });

  test('IT-VEH-08 ngày ngừng gửi trước ngày đăng ký trả 400 INVALID_UNREGISTER_DATE', async () => {
    const created = await register();

    const res = await asStaff(
      'delete',
      `/api/vehicles/${created.body.data.vehicle.id}?unregisteredAt=2026-11-01`
    );

    expect(res.status).toBe(400);
    expectContract(res, 'delete', '/vehicles/{id}');
    expect(res.body.error.code).toBe('INVALID_UNREGISTER_DATE');
  });

  test('IT-VEH-09 xe đã ngừng gửi không sửa, không ngừng gửi lại được (409)', async () => {
    const created = await register();
    const id = created.body.data.vehicle.id;
    await asStaff('delete', `/api/vehicles/${id}`);

    const update = await asStaff('patch', `/api/vehicles/${id}`).send({ vehicleType: 'MOTORBIKE' });
    const again = await asStaff('delete', `/api/vehicles/${id}`);

    expect(update.status).toBe(409);
    expect(update.body.error.code).toBe('VEHICLE_ALREADY_UNREGISTERED');
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('VEHICLE_ALREADY_UNREGISTERED');
  });

  test('IT-VEH-10 đăng ký xe ghi Audit Log VEHICLE_REGISTERED', async () => {
    await register();

    const logs = await prisma.auditLog.count({
      where: { detail: { path: ['action'], equals: 'VEHICLE_REGISTERED' } },
    });
    expect(logs).toBe(1);
  });
});

describe('Phí gửi xe', () => {
  const calculate = (body = {}) =>
    asAccountant('post', `/api/billing-periods/${seed.period.id}/calculate-parking`).send(body);

  const parkingItems = () =>
    prisma.invoiceItem.findMany({
      where: { invoice: { billingPeriodId: seed.period.id }, feeType: { category: 'PARKING' } },
    });

  test('IT-PRK-01 tính tròn tháng: 2 xe máy × 70.000 + 2 ô tô × 1.200.000', async () => {
    const res = await calculate();

    expect(res.status).toBe(200);
    expectContract(res, 'post', '/billing-periods/{id}/calculate-parking');
    expect(res.body.data.summary).toMatchObject({
      totalMotorbikes: 2,
      totalCars: 2,
      totalParkingAmount: 2 * 70000 + 2 * 1200000,
      proRata: false,
    });
  });

  test('IT-PRK-02 tính lại không bị cộng trùng dòng phí và tổng hóa đơn', async () => {
    await calculate();
    const firstItems = await parkingItems();
    const firstTotals = await prisma.invoice.findMany({
      where: { billingPeriodId: seed.period.id },
    });

    await calculate();

    const secondItems = await parkingItems();
    const secondTotals = await prisma.invoice.findMany({
      where: { billingPeriodId: seed.period.id },
    });
    expect(secondItems).toHaveLength(firstItems.length);
    const total = (rows) => rows.reduce((s, r) => s + r.totalAmount, 0);
    expect(total(secondTotals)).toBe(total(firstTotals));
  });

  test('IT-PRK-03 tổng hóa đơn tăng đúng bằng phần phí gửi xe thay đổi', async () => {
    const total = (rows) => rows.reduce((sum, row) => sum + row.totalAmount, 0);
    const parkingSum = (rows) => rows.reduce((sum, row) => sum + row.amount, 0);
    const invoicesBefore = await prisma.invoice.findMany({
      where: { billingPeriodId: seed.period.id },
    });
    const parkingBefore = parkingSum(await parkingItems());

    const res = await calculate();

    const invoicesAfter = await prisma.invoice.findMany({
      where: { billingPeriodId: seed.period.id },
    });
    const parkingAfter = parkingSum(await parkingItems());
    expect(parkingAfter).toBe(res.body.data.summary.totalParkingAmount);
    expect(total(invoicesAfter) - total(invoicesBefore)).toBe(parkingAfter - parkingBefore);
  });

  test('IT-PRK-04 kỳ đã chốt sổ trả 409 BILLING_PERIOD_CLOSED', async () => {
    await prisma.billingPeriod.update({
      where: { id: seed.period.id },
      data: { status: 'CLOSED' },
    });

    const res = await calculate();

    expect(res.status).toBe(409);
    expectContract(res, 'post', '/billing-periods/{id}/calculate-parking');
    expect(res.body.error.code).toBe('BILLING_PERIOD_CLOSED');
  });

  test('IT-PRK-05 không có khoản phí gửi xe đang áp dụng trả 400', async () => {
    await prisma.feeType.updateMany({ where: { category: 'PARKING' }, data: { isActive: false } });

    const res = await calculate();

    expect(res.status).toBe(400);
    expectContract(res, 'post', '/billing-periods/{id}/calculate-parking');
    expect(res.body.error.code).toBe('NO_ACTIVE_PARKING_FEE_TYPES');
  });
});

describe('Nhập bảng kê thu hộ', () => {
  // Kỳ 2026-11 mới phát hành hóa đơn, chưa có bảng kê nào: giống thao tác thật của kế toán.
  let period;
  const slot = (apartmentCode = '601', utilityType = 'INTERNET') => ({
    apartmentCode,
    utilityType,
  });

  beforeEach(async () => {
    const created = await asAccountant('post', '/api/billing-periods').send({
      year: 2026,
      month: 11,
      dueDate: '2026-11-25',
    });
    period = created.body.data.billingPeriod;
    await asAccountant('post', `/api/billing-periods/${period.id}/generate`).send({});
  });

  const preview = (body) =>
    asAccountant('post', '/api/utilities/import/preview').send({
      billingPeriodId: period.id,
      ...body,
    });
  const commit = (body) =>
    asAccountant('post', '/api/utilities/import/commit').send({
      billingPeriodId: period.id,
      ...body,
    });

  test.each([
    ['csv', /text\/csv/, /\.csv/],
    ['xlsx', /spreadsheetml/, /\.xlsx/],
  ])('IT-UTL-01 tải file mẫu %s', async (format, type, name) => {
    const res = await asAccountant('get', `/api/utilities/template?format=${format}`);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(type);
    expect(res.headers['content-disposition']).toMatch(name);
  });

  test('IT-UTL-02 file mẫu CSV có đúng 5 cột theo thứ tự', async () => {
    const res = await asAccountant('get', '/api/utilities/template?format=csv');

    const header = res.text.replace(/^\uFEFF/, '').split(/\r?\n/)[0];
    expect(header).toBe('apartmentCode,utilityType,oldIndex,newIndex,amount');
  });

  test('IT-UTL-03 xem trước báo lỗi từng dòng và không ghi gì vào CSDL', async () => {
    const before = await prisma.utilityBill.count();

    const res = await preview({
      rows: [
        { ...slot('601', 'INTERNET'), amount: 220000 },
        { ...slot('601', 'INTERNET'), oldIndex: 1, newIndex: 2, amount: 1000 },
        { apartmentCode: 'ZZZ', utilityType: 'GAS', amount: 'abc' },
      ],
    });

    expect(res.status).toBe(200);
    expectContract(res, 'post', '/utilities/import/preview');
    expect(res.body.data).toMatchObject({ totalRows: 3, validCount: 1, errorCount: 2 });
    expect(res.body.data.rows[1].duplicate).toBe(true);
    expect(res.body.data.errors[1].messages.length).toBeGreaterThanOrEqual(3);
    expect(await prisma.utilityBill.count()).toBe(before);
  });

  test('IT-UTL-04 xem trước bằng file CSV tải lên (multipart)', async () => {
    const csv = 'apartmentCode,utilityType,oldIndex,newIndex,amount\r\n601,WATER,45,58,130000\r\n';

    const res = await asAccountant('post', '/api/utilities/import/preview')
      .field('billingPeriodId', period.id)
      .attach('file', Buffer.from(csv), 'bang-ke.csv');

    expect(res.status).toBe(200);
    expectContract(res, 'post', '/utilities/import/preview');
    expect(res.body.data.validCount).toBe(1);
  });

  test('IT-UTL-05 chỉ số mới nhỏ hơn chỉ số cũ bị báo lỗi', async () => {
    const res = await preview({
      rows: [{ ...slot('601', 'ELECTRICITY'), oldIndex: 200, newIndex: 100, amount: 50000 }],
    });

    expect(res.status).toBe(200);
    expect(res.body.data.errorCount).toBe(1);
  });

  test('IT-UTL-06 không gửi dữ liệu trả 400 MISSING_IMPORT_DATA', async () => {
    const res = await preview({});

    expect(res.status).toBe(400);
    expectContract(res, 'post', '/utilities/import/preview');
    expect(res.body.error.code).toBe('MISSING_IMPORT_DATA');
  });

  test('IT-UTL-07 file lớn hơn 5MB trả 413 FILE_TOO_LARGE', async () => {
    const res = await asAccountant('post', '/api/utilities/import/preview')
      .field('billingPeriodId', period.id)
      .attach('file', Buffer.alloc(5 * 1024 * 1024 + 10, 'a'), 'lon.csv');

    expect(res.status).toBe(413);
    expectContract(res, 'post', '/utilities/import/preview');
    expect(res.body.error.code).toBe('FILE_TOO_LARGE');
  });

  test('IT-UTL-08 xác nhận nhập: lưu bảng kê và cộng vào hóa đơn của hộ', async () => {
    const invoice = await prisma.invoice.findFirst({
      where: { billingPeriodId: period.id, household: { apartment: { code: '601' } } },
    });

    const res = await commit({ rows: [{ ...slot(), amount: 220000 }] });

    expect(res.status).toBe(201);
    expectContract(res, 'post', '/utilities/import/commit');
    expect(res.body.data).toMatchObject({ committedCount: 1, totalUtilityAmount: 220000 });
    const after = await prisma.invoice.findUnique({ where: { id: invoice.id } });
    expect(after.totalAmount).toBe(invoice.totalAmount + 220000);
  });

  test('IT-UTL-09 còn dòng lỗi thì không lưu gì (400 UTILITY_VALIDATION_FAILED)', async () => {
    const before = await prisma.utilityBill.count();

    const res = await commit({
      rows: [
        { ...slot(), amount: 220000 },
        { apartmentCode: 'ZZZ', utilityType: 'WATER', amount: 1000 },
      ],
    });

    expect(res.status).toBe(400);
    expectContract(res, 'post', '/utilities/import/commit');
    expect(res.body.error.code).toBe('UTILITY_VALIDATION_FAILED');
    expect(res.body.error.details.errors).toHaveLength(1);
    expect(await prisma.utilityBill.count()).toBe(before);
  });

  test('IT-UTL-10 dòng đã nhập trong kỳ: 409, hoặc bỏ qua khi skipDuplicates', async () => {
    await commit({ rows: [{ ...slot('601', 'WATER'), amount: 130000 }] });
    const rows = [
      { ...slot(), amount: 220000 },
      { ...slot('601', 'WATER'), amount: 130000 },
    ];

    const conflict = await commit({ rows });
    const skipped = await commit({ rows, skipDuplicates: true });

    expect(conflict.status).toBe(409);
    expect(conflict.body.error.code).toBe('DUPLICATE_UTILITY_BILL');
    expect(skipped.status).toBe(201);
    expect(skipped.body.data).toMatchObject({ committedCount: 1, skippedDuplicates: 1 });
  });

  test('IT-UTL-11 mọi dòng đều đã nhập trả 409 NO_NEW_UTILITY_BILLS', async () => {
    await commit({ rows: [{ ...slot(), amount: 220000 }] });

    const res = await commit({ rows: [{ ...slot(), amount: 220000 }], skipDuplicates: true });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('NO_NEW_UTILITY_BILLS');
  });

  test('IT-UTL-12 kỳ đã chốt sổ không nhập được (409)', async () => {
    await prisma.billingPeriod.update({ where: { id: period.id }, data: { status: 'CLOSED' } });

    const res = await commit({ rows: [{ ...slot(), amount: 220000 }] });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('BILLING_PERIOD_CLOSED');
  });
});

describe('Thứ tự phát hành phí bắt buộc và phí bổ sung (issue #55)', () => {
  // Kỳ 2026-12 chưa phát hành: kế toán tính tiền xe hoặc nhập bảng kê trước, phát hành sau.
  let period;

  beforeEach(async () => {
    const created = await asAccountant('post', '/api/billing-periods').send({
      year: 2026,
      month: 12,
      dueDate: '2026-12-25',
    });
    period = created.body.data.billingPeriod;
  });

  const generate = () =>
    asAccountant('post', `/api/billing-periods/${period.id}/generate`).send({ skipExisting: true });
  const mandatoryCodesOf = async (householdCode) => {
    const invoice = await prisma.invoice.findFirst({
      where: { billingPeriodId: period.id, household: { householdCode } },
      include: { items: { include: { feeType: true } } },
    });
    return invoice.items
      .filter((item) => item.feeType.category === 'MANDATORY')
      .map((item) => item.feeType.code)
      .sort();
  };

  // Lỗi đã biết, issue #55: phát hành bỏ qua hộ đã có hóa đơn chỉ gồm phí bổ sung.
  test.failing(
    'IT-ORD-01 nhập bảng kê trước rồi phát hành: hộ vẫn có đủ phí bắt buộc',
    async () => {
      const imported = await asAccountant('post', '/api/utilities/import/commit').send({
        billingPeriodId: period.id,
        rows: [
          {
            apartmentCode: '601',
            utilityType: 'WATER',
            oldIndex: 45,
            newIndex: 58,
            amount: 130000,
          },
        ],
      });
      expect(imported.status).toBe(201);

      const res = await generate();

      expect(res.status).toBe(201);
      expect(await mandatoryCodesOf('HK-601')).toEqual(['MANAGEMENT_FEE', 'SERVICE_FEE']);
    }
  );

  test.failing(
    'IT-ORD-02 tính tiền xe trước rồi phát hành: mọi hộ vẫn có đủ phí bắt buộc',
    async () => {
      const parking = await asAccountant(
        'post',
        `/api/billing-periods/${period.id}/calculate-parking`
      ).send({});
      expect(parking.status).toBe(200);

      const res = await generate();

      expect(res.status).toBe(201);
      for (const code of ['HK-601', 'HK-K101', 'HK-P3001']) {
        expect(await mandatoryCodesOf(code)).toEqual(['MANAGEMENT_FEE', 'SERVICE_FEE']);
      }
    }
  );

  // Lỗi đã biết, issue #55: amount null bị ép thành 0.
  test.failing('IT-UTL-13 số tiền để trống (null) trả 400 và không ghi bảng kê', async () => {
    const before = await prisma.utilityBill.count();

    const res = await asAccountant('post', '/api/utilities/import/commit').send({
      billingPeriodId: period.id,
      rows: [
        { apartmentCode: '601', utilityType: 'WATER', oldIndex: 45, newIndex: 58, amount: null },
      ],
    });

    expect(res.status).toBe(400);
    expect(await prisma.utilityBill.count()).toBe(before);
  });
});

describe('Thống kê và đối soát v2', () => {
  test('IT-V2S-01 tổng hợp gửi xe và thu hộ theo kỳ khớp CSDL', async () => {
    const bills = await prisma.utilityBill.findMany({ where: { billingPeriodId: seed.period.id } });

    const res = await asAccountant(
      'get',
      `/api/stats/v2-summary?billingPeriodId=${seed.period.id}`
    );

    expect(res.status).toBe(200);
    expectContract(res, 'get', '/stats/v2-summary');
    const { parking, utilities } = res.body.data;
    expect(parking).toMatchObject({ activeVehicles: 4, motorbikeCount: 2, carCount: 2 });
    expect(parking.totalOutstanding).toBe(parking.totalDue - parking.totalCollected);
    expect(utilities.totalCount).toBe(bills.length);
    expect(utilities.totalAmount).toBe(bills.reduce((s, b) => s + b.amount, 0));
    expect(utilities.byType.map((t) => t.utilityType)).toEqual([
      'ELECTRICITY',
      'WATER',
      'INTERNET',
    ]);
    expect(utilities.byStatus.map((t) => t.status)).toEqual(['IMPORTED', 'BILLED', 'PAID']);
  });

  test('IT-V2S-02 không lọc kỳ thì billingPeriod = null', async () => {
    const res = await asAccountant('get', '/api/stats/v2-summary');

    expect(res.status).toBe(200);
    expectContract(res, 'get', '/stats/v2-summary');
    expect(res.body.data.billingPeriod).toBeNull();
  });

  test('IT-V2S-03 kỳ không tồn tại trả 404', async () => {
    const res = await asAccountant('get', `/api/stats/v2-summary?billingPeriodId=${MISSING_ID}`);

    expect(res.status).toBe(404);
    expectContract(res, 'get', '/stats/v2-summary');
  });

  test('IT-V2S-04 xuất đối soát thu hộ CSV theo kỳ, mỗi bảng kê một dòng', async () => {
    const count = await prisma.utilityBill.count({ where: { billingPeriodId: seed.period.id } });

    const res = await asAccountant(
      'get',
      `/api/reports/export/utilities?billingPeriodId=${seed.period.id}&format=csv`
    );

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    expect(res.headers['content-disposition']).toMatch(/bluemoon-utilities-2026-10\.csv/);
    const dataLines = res.text
      .replace(/^\uFEFF/, '')
      .split(/\r?\n/)
      .filter((line) => /ELECTRICITY|WATER|INTERNET|Điện|Nước|Internet/i.test(line));
    expect(dataLines.length).toBeGreaterThanOrEqual(count);
  });

  test('IT-V2S-05 xuất đối soát lọc loại dịch vụ không hợp lệ trả 400', async () => {
    const res = await asAccountant('get', '/api/reports/export/utilities?utilityType=GAS');

    expect(res.status).toBe(400);
    expectContract(res, 'get', '/reports/export/utilities');
  });
});
