/**
 * IT-FIN: Khoản thu, quỹ tự nguyện, kỳ thu, hóa đơn, thu phí, biên lai và hủy phiếu (US-25 → US-39).
 * Seed: kỳ 2026-10 (OPEN) có 3 hóa đơn: HK-601 PAID, HK-K101 PARTIAL (đã thu 2.000.000), HK-P3001 UNPAID.
 * Đơn giá seed: SERVICE_FEE 5.000 đ/m², MANAGEMENT_FEE 7.000 đ/m², quỹ VOLUNTARY_POOR_FUND.
 */
const request = require('supertest');
const { createApp } = require('../../src/app');
const { prisma, resetDatabase, disconnectDatabase } = require('./helpers/db');
const { seedUsersByRole } = require('./helpers/fixtures');
const { bearer } = require('./helpers/auth');
const { expectContract } = require('./helpers/contract');

let app;
let accountant;
let seed;
let keySeq = 0;

beforeEach(async () => {
  await resetDatabase();
  app = createApp();
  accountant = bearer((await seedUsersByRole()).ACCOUNTANT);
  const [feeTypes, invoices, households, period] = await Promise.all([
    prisma.feeType.findMany(),
    prisma.invoice.findMany({ include: { household: true } }),
    prisma.household.findMany(),
    prisma.billingPeriod.findFirst({ where: { code: '2026-10' } }),
  ]);
  seed = {
    fee: Object.fromEntries(feeTypes.map((f) => [f.code, f])),
    invoice: Object.fromEntries(invoices.map((i) => [i.household.householdCode, i])),
    hh: Object.fromEntries(households.map((h) => [h.householdCode, h])),
    period,
  };
});

afterAll(async () => {
  await disconnectDatabase();
});

const call = (method, url) => request(app)[method](url).set(accountant);
// Audit Log lưu loại sự kiện ở `action`, tên thao tác cụ thể ở `detail.action`.
const auditActions = async (action) => prisma.auditLog.count({ where: { action } });
const auditDetails = async (action) =>
  prisma.auditLog.count({ where: { detail: { path: ['action'], equals: action } } });
const newKey = () => `it-fin-${Date.now()}-${(keySeq += 1)}`;

function pay(body, key = newKey()) {
  return call('post', '/api/payments')
    .set('Idempotency-Key', key)
    .send({ payerName: 'Người nộp', method: 'CASH', ...body });
}

const payInvoice = (code, amount, key) =>
  pay({ householdId: seed.hh[code].id, invoiceId: seed.invoice[code].id, amount }, key);

describe('Khoản thu', () => {
  test('IT-FEE-01 thêm khoản thu, mã chuyển chữ in hoa, ghi Audit Log', async () => {
    const res = await call('post', '/api/fee-types').send({
      code: 'cleaning_fee',
      name: 'Phí vệ sinh',
      category: 'MANDATORY',
      calculationMethod: 'FIXED',
      unitPrice: 50000,
    });

    expect(res.status).toBe(201);
    expectContract(res, 'post', '/fee-types');
    expect(res.body.data.feeType.code).toBe('CLEANING_FEE');
    expect(await auditDetails('FEE_TYPE_CREATED')).toBe(1);
  });

  test('IT-FEE-02 trùng mã khoản thu trả 409', async () => {
    const res = await call('post', '/api/fee-types').send({
      code: 'SERVICE_FEE',
      name: 'Phí dịch vụ',
      category: 'MANDATORY',
      calculationMethod: 'BY_AREA',
      unitPrice: 5000,
    });

    expect(res.status).toBe(409);
    expectContract(res, 'post', '/fee-types');
  });

  test.each([
    ['SERVICE_FEE', 20000, 'INVALID_SERVICE_FEE_RANGE'],
    ['SERVICE_FEE', 2000, 'INVALID_SERVICE_FEE_RANGE'],
    ['MANAGEMENT_FEE', 6000, 'INVALID_MANAGEMENT_FEE_RANGE'],
  ])('IT-FEE-03 %s đơn giá %i ngoài khung trả 400 %s', async (code, unitPrice, errorCode) => {
    const res = await call('patch', `/api/fee-types/${seed.fee[code].id}`).send({ unitPrice });

    expect(res.status).toBe(400);
    expectContract(res, 'patch', '/fee-types/{id}');
    expect(res.body.error.code).toBe(errorCode);
  });

  test('IT-FEE-04 đổi đơn giá ghi FEE_PRICE_UPDATED, hóa đơn cũ giữ đơn giá đã lưu', async () => {
    const res = await call('patch', `/api/fee-types/${seed.fee.SERVICE_FEE.id}`).send({
      unitPrice: 6000,
    });

    expect(res.status).toBe(200);
    expectContract(res, 'patch', '/fee-types/{id}');
    expect(res.body.data.feeType.unitPrice).toBe(6000);
    expect(await auditActions('FEE_PRICE_UPDATED')).toBe(1);
    const oldItems = await prisma.invoiceItem.findMany({
      where: { feeTypeId: seed.fee.SERVICE_FEE.id },
    });
    expect(oldItems.length).toBeGreaterThan(0);
    expect(oldItems.every((item) => item.unitPrice === 5000)).toBe(true);
  });

  test('IT-FEE-05 ngừng áp dụng là xóa mềm, gọi lại vẫn trả 200', async () => {
    const url = `/api/fee-types/${seed.fee.SERVICE_FEE.id}`;

    const first = await call('delete', url);
    const second = await call('delete', url);

    expect(first.status).toBe(200);
    expectContract(first, 'delete', '/fee-types/{id}');
    expect(second.status).toBe(200);
    const fee = await prisma.feeType.findUnique({ where: { id: seed.fee.SERVICE_FEE.id } });
    expect(fee.isActive).toBe(false);
  });

  test('IT-FEE-06 lọc danh mục theo nhóm khoản thu', async () => {
    const res = await call('get', '/api/fee-types?category=PARKING');

    expect(res.status).toBe(200);
    expectContract(res, 'get', '/fee-types');
    expect(res.body.data.map((f) => f.code).sort()).toEqual(['PARKING_CAR', 'PARKING_MOTORBIKE']);
    expect(res.body.meta.total).toBe(2);
  });

  test('IT-FEE-07 tìm theo mã hoặc tên không phân biệt hoa thường', async () => {
    const res = await call('get', '/api/fee-types?search=internet');

    expect(res.status).toBe(200);
    expectContract(res, 'get', '/fee-types');
    expect(res.body.data.map((f) => f.code)).toEqual(['UTILITY_INTERNET']);
  });

  test('IT-FEE-08 lọc theo trạng thái áp dụng sau khi ngừng một khoản', async () => {
    await call('delete', `/api/fee-types/${seed.fee.UTILITY_INTERNET.id}`);

    const active = await call('get', '/api/fee-types?isActive=true&limit=100');
    const inactive = await call('get', '/api/fee-types?isActive=false');

    expectContract(active, 'get', '/fee-types');
    expectContract(inactive, 'get', '/fee-types');
    expect(active.body.data.map((f) => f.code)).not.toContain('UTILITY_INTERNET');
    expect(inactive.body.data.map((f) => f.code)).toEqual(['UTILITY_INTERNET']);
  });

  test('IT-FEE-09 nhóm khoản thu không hợp lệ trả 400', async () => {
    const res = await call('get', '/api/fee-types?category=OTHER');

    expect(res.status).toBe(400);
    expectContract(res, 'get', '/fee-types');
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('IT-VOL-01 tạo đợt quỹ tự nguyện', async () => {
    const res = await call('post', '/api/voluntary-campaigns').send({
      code: 'flood_relief_2026',
      name: 'Ủng hộ bão lũ 2026',
      unitPrice: 100000,
    });

    expect(res.status).toBe(201);
    expectContract(res, 'post', '/voluntary-campaigns');
    expect(await auditDetails('VOLUNTARY_CAMPAIGN_CREATED')).toBe(1);
    expect(res.body.data.campaign).toMatchObject({
      code: 'FLOOD_RELIEF_2026',
      category: 'VOLUNTARY',
      calculationMethod: 'VOLUNTARY',
    });
  });
});

describe('Kỳ thu và hóa đơn', () => {
  const createPeriod = (body = {}) =>
    call('post', '/api/billing-periods').send({
      year: 2026,
      month: 11,
      dueDate: '2026-11-25',
      ...body,
    });

  test('IT-BP-01 tạo kỳ thu với mã và tên mặc định', async () => {
    const res = await createPeriod();

    expect(res.status).toBe(201);
    expectContract(res, 'post', '/billing-periods');
    expect(res.body.data.billingPeriod).toMatchObject({
      code: '2026-11',
      name: 'Kỳ thu tháng 11/2026',
      status: 'OPEN',
    });
  });

  test('IT-BP-02 mỗi tháng chỉ có một kỳ (409)', async () => {
    const res = await createPeriod({ month: 10 });

    expect(res.status).toBe(409);
    expectContract(res, 'post', '/billing-periods');
  });

  test('IT-BP-03 phát hành hóa đơn cho mọi hộ ACTIVE, tiền = diện tích × đơn giá', async () => {
    const period = (await createPeriod()).body.data.billingPeriod;

    const res = await call('post', `/api/billing-periods/${period.id}/generate`).send({});

    expect(res.status).toBe(201);
    expectContract(res, 'post', '/billing-periods/{id}/generate');
    expect(res.body.data.generatedCount).toBe(3);
    const hk601 = res.body.data.invoices.find((i) => i.household.householdCode === 'HK-601');
    // Căn 601 rộng 75,5 m²: (5.000 + 7.000) × 75,5 = 906.000 đ
    expect(hk601.totalAmount).toBe(906000);
    expect(hk601.status).toBe('UNPAID');
  });

  test('IT-BP-04 phát hành lần hai trả 409 DUPLICATE_PERIOD_GENERATION', async () => {
    const period = (await createPeriod()).body.data.billingPeriod;
    await call('post', `/api/billing-periods/${period.id}/generate`).send({});

    const res = await call('post', `/api/billing-periods/${period.id}/generate`).send({});

    expect(res.status).toBe(409);
    expectContract(res, 'post', '/billing-periods/{id}/generate');
    expect(res.body.error.code).toBe('DUPLICATE_PERIOD_GENERATION');
  });

  test('IT-BP-05 chốt sổ: không phát hành thêm, không chốt lại được', async () => {
    const period = (await createPeriod()).body.data.billingPeriod;

    const closed = await call('patch', `/api/billing-periods/${period.id}/close`);
    const generate = await call('post', `/api/billing-periods/${period.id}/generate`).send({});
    const again = await call('patch', `/api/billing-periods/${period.id}/close`);

    expect(closed.status).toBe(200);
    expectContract(closed, 'patch', '/billing-periods/{id}/close');
    expect(closed.body.data.billingPeriod.status).toBe('CLOSED');
    expect(generate.status).toBe(409);
    expect(generate.body.error.code).toBe('BILLING_PERIOD_CLOSED');
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('BILLING_PERIOD_ALREADY_CLOSED');
  });

  test('IT-INV-01 lọc hóa đơn chưa thu', async () => {
    const res = await call('get', '/api/invoices?status=UNPAID');

    expect(res.status).toBe(200);
    expectContract(res, 'get', '/invoices');
    expect(res.body.data.map((i) => i.household.householdCode)).toEqual(['HK-P3001']);
  });

  test('IT-INV-02 chi tiết hóa đơn kèm các phiếu thu', async () => {
    const res = await call('get', `/api/invoices/${seed.invoice['HK-K101'].id}`);

    expect(res.status).toBe(200);
    expectContract(res, 'get', '/invoices/{id}');
    expect(res.body.data.invoice.payments).toHaveLength(1);
  });
});

describe('Thu phí', () => {
  test('IT-PAY-01 nộp một phần: hóa đơn chuyển PARTIAL', async () => {
    const res = await payInvoice('HK-P3001', 1000000);

    expect(res.status).toBe(201);
    expectContract(res, 'post', '/payments');
    expect(res.body.data.payment.receiptCode).toMatch(/^PT-\d{6}-[0-9A-F]{6}$/);
    const invoice = await prisma.invoice.findUnique({ where: { id: seed.invoice['HK-P3001'].id } });
    expect(invoice).toMatchObject({ paidAmount: 1000000, status: 'PARTIAL' });
  });

  // BUG-IT-06, issue #86: phản hồi trả invoice.paidAmount trước khi cộng khoản vừa thu.
  test.failing('IT-PAY-02 phản hồi trả số đã thu sau khi cộng khoản vừa thu', async () => {
    const res = await payInvoice('HK-P3001', 1000000);

    expect(res.body.data.payment.invoice.paidAmount).toBe(1000000);
  });

  test('IT-PAY-03 nộp đủ số còn nợ: hóa đơn chuyển PAID', async () => {
    const invoice = seed.invoice['HK-K101'];

    const res = await payInvoice('HK-K101', invoice.totalAmount - invoice.paidAmount);

    expect(res.status).toBe(201);
    const after = await prisma.invoice.findUnique({ where: { id: invoice.id } });
    expect(after.status).toBe('PAID');
  });

  test('IT-PAY-04 gửi lại cùng khóa trả phiếu cũ (200, idempotentReplay), không ghi thêm', async () => {
    const key = newKey();
    const first = await payInvoice('HK-P3001', 500000, key);

    const replay = await payInvoice('HK-P3001', 500000, key);

    expect(replay.status).toBe(200);
    expectContract(replay, 'post', '/payments');
    expect(replay.body.data.idempotentReplay).toBe(true);
    expect(replay.body.data.payment.id).toBe(first.body.data.payment.id);
    expect(await prisma.payment.count({ where: { idempotencyKey: key } })).toBe(1);
    const invoice = await prisma.invoice.findUnique({ where: { id: seed.invoice['HK-P3001'].id } });
    expect(invoice.paidAmount).toBe(500000);
  });

  test('IT-PAY-05 cùng khóa nhưng khác số tiền trả 409 IDEMPOTENCY_KEY_CONFLICT', async () => {
    const key = newKey();
    await payInvoice('HK-P3001', 500000, key);

    const res = await payInvoice('HK-P3001', 600000, key);

    expect(res.status).toBe(409);
    expectContract(res, 'post', '/payments');
    expect(res.body.error.code).toBe('IDEMPOTENCY_KEY_CONFLICT');
  });

  test('IT-PAY-06 khóa chống trùng gửi trong body cũng được chấp nhận', async () => {
    const res = await call('post', '/api/payments').send({
      householdId: seed.hh['HK-P3001'].id,
      invoiceId: seed.invoice['HK-P3001'].id,
      payerName: 'Người nộp',
      amount: 100000,
      idempotencyKey: newKey(),
    });

    expect(res.status).toBe(201);
    expectContract(res, 'post', '/payments');
  });

  test('IT-PAY-07 thiếu khóa chống trùng trả 400 MISSING_IDEMPOTENCY_KEY', async () => {
    const res = await call('post', '/api/payments').send({
      householdId: seed.hh['HK-P3001'].id,
      invoiceId: seed.invoice['HK-P3001'].id,
      payerName: 'Người nộp',
      amount: 100000,
    });

    expect(res.status).toBe(400);
    expectContract(res, 'post', '/payments');
    expect(res.body.error.code).toBe('MISSING_IDEMPOTENCY_KEY');
  });

  test.each([
    [
      'nộp vượt số còn nợ',
      'HK-K101',
      () => seed.invoice['HK-K101'].totalAmount,
      409,
      'OVERPAYMENT',
    ],
    ['hóa đơn đã nộp đủ', 'HK-601', () => 1000, 409, 'INVOICE_ALREADY_PAID'],
  ])('IT-PAY-08 %s bị từ chối', async (_name, code, amount, status, errorCode) => {
    const res = await payInvoice(code, amount());

    expect(res.status).toBe(status);
    expectContract(res, 'post', '/payments');
    expect(res.body.error.code).toBe(errorCode);
  });

  test('IT-PAY-09 hóa đơn không thuộc hộ đã chọn trả 400 INVOICE_HOUSEHOLD_MISMATCH', async () => {
    const res = await pay({
      householdId: seed.hh['HK-601'].id,
      invoiceId: seed.invoice['HK-P3001'].id,
      amount: 1000,
    });

    expect(res.status).toBe(400);
    expectContract(res, 'post', '/payments');
    expect(res.body.error.code).toBe('INVOICE_HOUSEHOLD_MISMATCH');
  });

  test('IT-PAY-10 góp quỹ tự nguyện với số tiền bất kỳ', async () => {
    const res = await pay({
      householdId: seed.hh['HK-P3001'].id,
      feeTypeId: seed.fee.VOLUNTARY_POOR_FUND.id,
      amount: 123000,
    });

    expect(res.status).toBe(201);
    expectContract(res, 'post', '/payments');
    expect(res.body.data.payment.invoice).toBeNull();
  });

  test('IT-PAY-11 góp quỹ bằng khoản không phải VOLUNTARY trả 400 INVALID_VOLUNTARY_FEE', async () => {
    const res = await pay({
      householdId: seed.hh['HK-P3001'].id,
      feeTypeId: seed.fee.SERVICE_FEE.id,
      amount: 100000,
    });

    expect(res.status).toBe(400);
    expectContract(res, 'post', '/payments');
    expect(res.body.error.code).toBe('INVALID_VOLUNTARY_FEE');
  });

  test('IT-PAY-12 gửi cả invoiceId và feeTypeId trả 400', async () => {
    const res = await pay({
      householdId: seed.hh['HK-P3001'].id,
      invoiceId: seed.invoice['HK-P3001'].id,
      feeTypeId: seed.fee.VOLUNTARY_POOR_FUND.id,
      amount: 100000,
    });

    expect(res.status).toBe(400);
    expectContract(res, 'post', '/payments');
  });

  test('IT-PAY-13 kỳ đã chốt sổ vẫn thu nợ được', async () => {
    await call('patch', `/api/billing-periods/${seed.period.id}/close`);

    const res = await payInvoice('HK-P3001', 100000);

    expect(res.status).toBe(201);
  });

  test('IT-PAY-14 lọc phiếu thu theo hộ', async () => {
    const res = await call('get', `/api/payments?householdId=${seed.hh['HK-601'].id}`);

    expect(res.status).toBe(200);
    expectContract(res, 'get', '/payments');
    expect(res.body.data).toHaveLength(2);
  });
});

describe('Hủy phiếu và biên lai', () => {
  const k101Payment = () =>
    prisma.payment.findFirst({ where: { invoiceId: seed.invoice['HK-K101'].id } });

  test('IT-VOID-01 hủy phiếu trừ lại số đã thu và ghi Audit Log', async () => {
    const payment = await k101Payment();

    const res = await call('post', `/api/payments/${payment.id}/void`).send({
      voidReason: 'Ghi nhầm số tiền',
    });

    expect(res.status).toBe(200);
    expectContract(res, 'post', '/payments/{id}/void');
    expect(res.body.data.payment.status).toBe('VOIDED');
    const invoice = await prisma.invoice.findUnique({ where: { id: seed.invoice['HK-K101'].id } });
    expect(invoice).toMatchObject({ paidAmount: 0, status: 'UNPAID' });
    expect(await auditActions('PAYMENT_VOIDED')).toBe(1);
  });

  test('IT-VOID-02 chỉ trừ đúng số tiền của phiếu bị hủy', async () => {
    const extra = await payInvoice('HK-K101', 300000);

    await call('post', `/api/payments/${extra.body.data.payment.id}/void`).send({
      voidReason: 'Khách đổi ý',
    });

    const invoice = await prisma.invoice.findUnique({ where: { id: seed.invoice['HK-K101'].id } });
    expect(invoice).toMatchObject({ paidAmount: 2000000, status: 'PARTIAL' });
  });

  test('IT-VOID-03 hủy lần hai trả 409 PAYMENT_ALREADY_VOIDED', async () => {
    const payment = await k101Payment();
    const url = `/api/payments/${payment.id}/void`;
    await call('post', url).send({ voidReason: 'Ghi nhầm số tiền' });

    const res = await call('post', url).send({ voidReason: 'Ghi nhầm số tiền' });

    expect(res.status).toBe(409);
    expectContract(res, 'post', '/payments/{id}/void');
    expect(res.body.error.code).toBe('PAYMENT_ALREADY_VOIDED');
  });

  test('IT-VOID-04 lý do hủy dưới 3 ký tự trả 400', async () => {
    const payment = await k101Payment();

    const res = await call('post', `/api/payments/${payment.id}/void`).send({ voidReason: 'ab' });

    expect(res.status).toBe(400);
    expectContract(res, 'post', '/payments/{id}/void');
  });

  test('IT-RCP-01 biên lai của phiếu đã hủy vẫn xem được, status VOIDED', async () => {
    const payment = await k101Payment();
    await call('post', `/api/payments/${payment.id}/void`).send({ voidReason: 'Ghi nhầm số tiền' });

    const res = await call('get', `/api/payments/${payment.id}/receipt`);

    expect(res.status).toBe(200);
    expectContract(res, 'get', '/payments/{id}/receipt');
    expect(res.body.data.receipt.status).toBe('VOIDED');
  });

  // BUG-IT-05, issue #85: payment-history trả data = { household, payments }, contract và màn hình đọc mảng.
  test.failing('IT-HIST-01 lịch sử nộp phí của hộ trả mảng, gồm cả phiếu đã hủy', async () => {
    const payment = await k101Payment();
    await call('post', `/api/payments/${payment.id}/void`).send({ voidReason: 'Ghi nhầm số tiền' });

    const res = await call('get', `/api/households/${seed.hh['HK-K101'].id}/payment-history`);

    expect(res.status).toBe(200);
    expectContract(res, 'get', '/households/{id}/payment-history');
    expect(res.body.data.map((p) => p.status)).toContain('VOIDED');
  });
});
