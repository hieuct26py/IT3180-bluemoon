/**
 * Luồng 4 (Sprint 2, P6 + P4 + P5): ACCOUNTANT nhập bảng kê Điện–Nước–Internet → kiểm tra trước
 * → xác nhận phát hành → thu hộ cùng hóa đơn → xuất bảng đối soát thu hộ.
 * US-50, US-51, US-52, US-53, US-54, US-55.
 * Phát hành hóa đơn trước, nhập bảng kê sau là thứ tự đúng; thứ tự ngược đang lỗi (issue #55).
 */
const fs = require('node:fs');
const { test, expect } = require('@playwright/test');
const { resetDatabase } = require('../support/resetDatabase.cjs');
const {
  login,
  selectByText,
  download,
  readWorkbookText,
  evidence,
  createPeriodAndGenerate,
  getInvoice,
  collectInvoice,
} = require('../support/app.cjs');

const INVOICE_CODE = 'INV-2027-01-HK-601';
const ROWS = [
  ['601', 'ELECTRICITY', 1200, 1350, 525000],
  ['601', 'WATER', 45, 58, 130000],
  ['601', 'INTERNET', '', '', 220000],
];
const UTILITY_TOTAL = ROWS.reduce((sum, row) => sum + row[4], 0);

test.beforeAll(() => resetDatabase());

test('E2E-04 nhập bảng kê thu hộ, kiểm tra trước, phát hành, thu hộ, xuất đối soát', async ({
  page,
}, testInfo) => {
  let before;

  await test.step('ACCOUNTANT phát hành kỳ thu tháng 01/2027', async () => {
    await login(page, 'accountant');
    await createPeriodAndGenerate(page, '2027-01', '2027-02-15');
    before = await getInvoice(page, INVOICE_CODE);
  });

  await test.step('Tải file mẫu CSV (US-50)', async () => {
    await page.goto('/utilities/import');
    const template = await download(
      page,
      () => page.getByRole('button', { name: 'Tải mẫu CSV (.csv)' }).click(),
      testInfo
    );
    const header = fs
      .readFileSync(template.path, 'utf8')
      .replace(/^\uFEFF/, '')
      .split(/\r?\n/)[0];
    expect(header).toBe('apartmentCode,utilityType,oldIndex,newIndex,amount');
  });

  await test.step('Tải lên bảng kê 3 dòng của căn 601, xem trước đều hợp lệ (US-51)', async () => {
    const csv = testInfo.outputPath('bang-ke-2027-01.csv');
    const lines = [
      'apartmentCode,utilityType,oldIndex,newIndex,amount',
      ...ROWS.map((r) => r.join(',')),
    ];
    fs.writeFileSync(csv, lines.join('\n'));

    await selectByText(page.getByLabel('Kỳ thu tháng áp dụng'), /01\/2027|2027-01/);
    await page.locator('input[type="file"]').setInputFiles(csv);
    await page.getByRole('button', { name: 'Kiểm tra & Xem trước' }).click();
    const preview = page.getByRole('region', { name: 'Kết quả kiểm tra xem trước' });
    await expect(preview).toBeVisible();
    await expect(preview).toContainText(new Intl.NumberFormat('vi-VN').format(UTILITY_TOTAL));
    await evidence(page, testInfo, '01-xem-truoc-bang-ke');
  });

  await test.step('Xác nhận phát hành, hóa đơn HK-601 tăng đúng tổng bảng kê (US-52)', async () => {
    await page.getByRole('button', { name: 'Xác nhận phát hành thu hộ' }).click();
    await page.getByRole('button', { name: 'Xác nhận phát hành', exact: true }).click();
    await expect(page.getByLabel('Kết quả phát hành bảng kê thu hộ')).toBeVisible();
    await evidence(page, testInfo, '02-ket-qua-phat-hanh');

    const after = await getInvoice(page, INVOICE_CODE);
    expect(after.totalAmount - before.totalAmount).toBe(UTILITY_TOTAL);
    before = after;
  });

  await test.step('Thu một lần cả phí quản lý và tiền thu hộ (US-53)', async () => {
    await collectInvoice(page, 'HK-601', INVOICE_CODE, before.totalAmount, 'Nguyễn Văn An');
    const paid = await getInvoice(page, INVOICE_CODE);
    expect(paid).toMatchObject({ status: 'PAID', paidAmount: before.totalAmount });
  });

  await test.step('Đối soát thu hộ tách khỏi doanh thu BQT, xuất bảng đối soát (US-54, US-55)', async () => {
    await page.goto('/utilities/reconciliation');
    await selectByText(page.getByLabel('Chọn kỳ thu đối soát'), /01\/2027|2027-01/);
    await expect(
      page.getByRole('heading', { name: 'Thu hộ Điện – Nước – Internet' })
    ).toBeVisible();
    await evidence(page, testInfo, '03-doi-soat');

    const format = page.getByLabel('Chọn định dạng bảng đối soát');
    const xlsx = await format
      .locator('option', { hasText: /xlsx|Excel/i })
      .first()
      .getAttribute('value');
    await format.selectOption(xlsx);
    const file = await download(
      page,
      () => page.getByRole('button', { name: 'Xuất bảng đối soát' }).click(),
      testInfo
    );
    expect(file.name).toMatch(/\.xlsx$/);
    const text = await readWorkbookText(file.path);
    for (const label of ['Tiền điện', 'Tiền nước', 'Internet']) {
      expect(text).toMatch(new RegExp(`601 \\| 6 \\| ${label}`));
    }
    expect(text).toContain(String(UTILITY_TOTAL));
  });
});

// Lỗi đã biết BUG-E2E-01 (issue #80): thu đủ hóa đơn nhưng bảng kê thu hộ vẫn ở BILLED, không chuyển PAID,
// nên mục "Đã thu hộ xong" trên màn đối soát luôn bằng 0. Sửa xong ca này báo đỏ, bỏ test.fail.
test('E2E-04b sau khi thu hộ, bảng kê chuyển trạng thái đã thu (BUG-E2E-01)', async ({ page }) => {
  test.fail();
  await login(page, 'accountant');
  const periods = await (await page.request.get('/api/billing-periods?limit=100')).json();
  const period = periods.data.find((p) => p.code === '2027-01');
  const csv = await (
    await page.request.get(`/api/reports/export/utilities?billingPeriodId=${period.id}&format=csv`)
  ).text();

  expect(csv).not.toContain('Đã lên hóa đơn');
});
