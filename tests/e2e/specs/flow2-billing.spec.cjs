/**
 * Luồng 2 (Sprint 1, P3 + P4 + P5): ACCOUNTANT tạo kỳ thu → phát hành hóa đơn → thu một phần
 * và bấm xác nhận 2 lần → thu nốt → hủy một phiếu → chốt sổ → xuất sổ Excel → Dashboard đúng số.
 * US-30, US-31, US-34, US-35, US-37, US-39, US-33, US-44, US-41.
 * Seed: Dashboard "Tổng đã thu" ban đầu là 3.966.000 đ (2 phiếu hóa đơn kỳ 2026-10).
 */
const { test, expect } = require('@playwright/test');
const { resetDatabase } = require('../support/resetDatabase.cjs');
const { login, download, readWorkbookText, evidence } = require('../support/app.cjs');

const SEED_COLLECTED = 3966000;
const FIRST_PAYMENT = 500000;
const INVOICE_CODE = 'INV-2026-11-HK-P3001';
const vnd = (n) => `${new Intl.NumberFormat('vi-VN').format(n)} đ`;
const parseVnd = (text) => Number(text.replace(/[^\d]/g, ''));

test.beforeAll(() => resetDatabase());

test('E2E-02 kỳ thu, thu tiền chống trùng, hủy phiếu, chốt sổ, xuất sổ, Dashboard', async ({
  page,
}, testInfo) => {
  let invoiceTotal;
  let firstReceiptCode;

  async function collect(amount) {
    await page.goto('/payments/collect');
    await page.getByRole('button', { name: 'Chọn HK-P3001' }).click();
    await page.getByRole('button', { name: `Thu hóa đơn ${INVOICE_CODE}` }).click();
    await page.getByLabel('Người nộp').fill('Phạm Minh Cường');
    await page.getByLabel('Số tiền (đ)').fill(String(amount));
    await page.getByRole('button', { name: 'Kiểm tra phiếu' }).click();
    const confirm = page.getByRole('dialog').getByRole('button', { name: 'Xác nhận' });
    return confirm;
  }

  await test.step('ACCOUNTANT tạo kỳ thu tháng 11/2026 (US-30)', async () => {
    await login(page, 'accountant');
    await page.goto('/billing-periods');
    await page.getByRole('button', { name: 'Tạo kỳ thu' }).click();
    await page.getByLabel('Tháng thu').fill('2026-11');
    await page.getByLabel('Hạn nộp').fill('2026-12-15');
    await page.getByRole('button', { name: 'Lưu kỳ thu' }).click();
    await page.getByRole('link', { name: 'Kỳ thu tháng 11/2026' }).click();
  });

  await test.step('Phát hành hóa đơn cho các hộ đang ở (US-31)', async () => {
    await page.getByRole('button', { name: 'Phát hành hóa đơn' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Xác nhận' }).click();
    await expect(page.getByText(/[1-9]\d* hóa đơn phù hợp/)).toBeVisible();
    const row = page.getByRole('row', { name: new RegExp(INVOICE_CODE) });
    invoiceTotal = parseVnd(await row.getByRole('cell').nth(2).innerText());
    expect(invoiceTotal).toBeGreaterThan(FIRST_PAYMENT);
    await evidence(page, testInfo, '01-phat-hanh-hoa-don');
  });

  await test.step('Thu một phần 500.000 đ, bấm xác nhận 2 lần chỉ ghi 1 phiếu (US-34, US-35, US-37)', async () => {
    const confirm = await collect(FIRST_PAYMENT);
    await confirm.dblclick();
    await expect(page.getByRole('heading', { name: 'Biên lai thu tiền' })).toBeVisible();
    await evidence(page, testInfo, '02-bien-lai-thu-mot-phan');

    const res = await page.request.get('/api/payments?limit=100');
    const payments = (await res.json()).data.filter((p) => p.invoice?.invoiceCode === INVOICE_CODE);
    expect(payments).toHaveLength(1);
    expect(payments[0].amount).toBe(FIRST_PAYMENT);
    firstReceiptCode = payments[0].receiptCode;
  });

  await test.step('Thu nốt số còn nợ', async () => {
    const confirm = await collect(invoiceTotal - FIRST_PAYMENT);
    await confirm.click();
    await expect(page.getByRole('heading', { name: 'Biên lai thu tiền' })).toBeVisible();
  });

  await test.step('Hủy phiếu 500.000 đ, hóa đơn quay về còn nợ 500.000 đ (US-39)', async () => {
    await page.goto('/payments/history');
    await page
      .getByRole('row', { name: new RegExp(firstReceiptCode) })
      .getByRole('link', { name: 'Hủy phiếu' })
      .click();
    await page.getByLabel('Lý do hủy').fill('Ghi nhầm số tiền');
    await page.getByRole('button', { name: 'Hủy phiếu' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Xác nhận' }).click();
    await page.goto('/payments/history');
    await expect(page.getByRole('row', { name: new RegExp(firstReceiptCode) })).toContainText(
      'Đã hủy'
    );
    await evidence(page, testInfo, '03-huy-phieu');
  });

  await test.step('Chốt sổ kỳ 11/2026 (US-33)', async () => {
    await page.goto('/billing-periods');
    await page.getByRole('link', { name: 'Kỳ thu tháng 11/2026' }).click();
    const row = page.getByRole('row', { name: new RegExp(INVOICE_CODE) });
    await expect(row.getByRole('cell').nth(4)).toHaveText(vnd(FIRST_PAYMENT));
    await page.getByRole('button', { name: 'Chốt sổ' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Xác nhận' }).click();
    await expect(page.getByRole('button', { name: 'Phát hành hóa đơn' })).toHaveCount(0);
    await evidence(page, testInfo, '04-chot-so');
  });

  await test.step('Xuất sổ thu phí tháng 11/2026 dạng Excel (US-44)', async () => {
    await page.goto('/reports/export');
    const period = page.getByLabel('Chọn kỳ thu xuất báo cáo');
    const value = await period
      .locator('option', { hasText: '11/2026' })
      .first()
      .getAttribute('value');
    await period.selectOption(value);
    await page.getByLabel('Chọn định dạng báo cáo tháng').selectOption({ index: 0 });
    const file = await download(
      page,
      () => page.getByRole('button', { name: 'Xuất báo cáo tháng' }).click(),
      testInfo
    );
    expect(file.name).toMatch(/\.(xlsx|csv)$/);
    if (file.name.endsWith('.xlsx')) {
      expect(await readWorkbookText(file.path)).toContain('HK-P3001');
    }
  });

  await test.step('Dashboard: Tổng đã thu tăng đúng phần thực thu (US-41)', async () => {
    await page.goto('/');
    const finance = page.getByRole('region', { name: 'Chỉ số thu phí và quỹ tự nguyện' });
    const expected = SEED_COLLECTED + (invoiceTotal - FIRST_PAYMENT);
    await expect(finance).toContainText(vnd(expected));
    await evidence(page, testInfo, '05-dashboard');
  });
});
