/**
 * Luồng 3 (Sprint 2, P6 + P4): STAFF đăng ký xe → ACCOUNTANT phát hành kỳ thu, tính phí gửi xe
 * vào kỳ → thu một lần trả hết phí quản lý và phí gửi xe.
 * US-46, US-48, US-49, US-53.
 * Thứ tự phát hành trước, tính phí xe sau là thứ tự đúng; thứ tự ngược đang lỗi (issue #55).
 */
const { test, expect } = require('@playwright/test');
const { resetDatabase } = require('../support/resetDatabase.cjs');
const {
  login,
  logout,
  selectByText,
  evidence,
  createPeriodAndGenerate,
  getInvoice,
  collectInvoice,
} = require('../support/app.cjs');

const PLATE = '30E-555.66';
const INVOICE_CODE = 'INV-2026-12-HK-P3001';

test.beforeAll(() => resetDatabase());

test('E2E-03 đăng ký xe, tính phí gửi xe vào kỳ thu, thu gộp một lần', async ({
  page,
}, testInfo) => {
  let before;

  await test.step('STAFF đăng ký xe máy cho HK-P3001 (US-46)', async () => {
    await login(page, 'staff');
    await page.goto('/vehicles');
    await page.getByRole('button', { name: 'Đăng ký xe' }).click();
    await selectByText(page.locator('#vehicle-household-select'), /HK-P3001/);
    await page.locator('#vehicle-license-plate').fill(PLATE);
    await page.locator('#vehicle-type-select').selectOption('MOTORBIKE');
    await page.locator('#vehicle-registered-at').fill('2026-11-01');
    await page.getByRole('button', { name: 'Đăng ký phương tiện' }).click();
    await expect(
      page.getByRole('row', { name: new RegExp(PLATE.replace('.', '\\.')) })
    ).toContainText('Đang gửi');
    await evidence(page, testInfo, '01-dang-ky-xe');
    await logout(page);
  });

  await test.step('ACCOUNTANT phát hành kỳ thu tháng 12/2026', async () => {
    await login(page, 'accountant');
    await createPeriodAndGenerate(page, '2026-12', '2027-01-15');
    before = await getInvoice(page, INVOICE_CODE);
  });

  await test.step('Tính phí gửi xe vào kỳ 12/2026 (US-48, US-49)', async () => {
    await page.goto('/parking-fees');
    await selectByText(page.getByLabel('Chọn kỳ thu áp dụng'), /12\/2026|2026-12/);
    await page.getByRole('button', { name: 'Tính phí gửi xe kỳ thu' }).click();
    await page.getByRole('button', { name: 'Xác nhận tính phí', exact: true }).click();
    await expect(page.getByLabel('Kết quả tính phí gửi xe')).toContainText(
      'Đã cập nhật vào kỳ thu'
    );
    await evidence(page, testInfo, '02-tinh-phi-gui-xe');
  });

  await test.step('Hóa đơn HK-P3001 có thêm dòng phí gửi xe, tổng tăng đúng bằng phần phí xe', async () => {
    const after = await getInvoice(page, INVOICE_CODE);
    const parking = after.items.filter((item) =>
      /PARKING/.test(item.feeType?.code ?? item.feeCode ?? '')
    );
    const parkingTotal = parking.reduce((sum, item) => sum + item.amount, 0);
    expect(parking.length).toBeGreaterThan(0);
    expect(after.totalAmount - before.totalAmount).toBe(parkingTotal);
    before = after;
  });

  await test.step('Thu một lần trả hết hóa đơn gộp (US-53)', async () => {
    await collectInvoice(page, 'HK-P3001', INVOICE_CODE, before.totalAmount, 'Phạm Minh Cường');
    await evidence(page, testInfo, '03-bien-lai-thu-gop');
    const paid = await getInvoice(page, INVOICE_CODE);
    expect(paid).toMatchObject({ status: 'PAID', paidAmount: before.totalAmount });
  });
});
