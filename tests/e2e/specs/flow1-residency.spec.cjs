/**
 * Luồng 1 (Sprint 1, P1 + P2): ADMIN cấp tài khoản STAFF → STAFF tạo hộ khẩu, thêm nhân khẩu
 * → khai báo tạm vắng → xuất dữ liệu cho cơ quan chức năng.
 * US-01, US-07, US-13, US-18, US-22, US-24.
 */
const { test, expect } = require('@playwright/test');
const { resetDatabase } = require('../support/resetDatabase.cjs');
const {
  login,
  logout,
  selectByText,
  download,
  readWorkbookText,
  evidence,
} = require('../support/app.cjs');

const STAFF = { username: 'staff.e2e', fullName: 'Cán Bộ E2E', password: 'E2e@BlueMoon2026' };
const HEAD = { name: 'Hoàng Văn Kiểm', cccd: '001099001234' };
const MEMBER = 'Hoàng Thị Thử';

test.beforeAll(() => resetDatabase());

test('E2E-01 cấp tài khoản, tạo hộ khẩu, thêm nhân khẩu, khai báo tạm vắng, xuất dữ liệu', async ({
  page,
}, testInfo) => {
  await test.step('ADMIN cấp tài khoản STAFF (US-07)', async () => {
    await login(page, 'admin');
    await page.goto('/users');
    await page.getByRole('button', { name: 'Tạo tài khoản' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Họ và tên').fill(STAFF.fullName);
    await dialog.getByLabel('Tên đăng nhập').fill(STAFF.username);
    await dialog.getByLabel('Mật khẩu ban đầu').fill(STAFF.password);
    await dialog.getByLabel('Vai trò').selectOption('STAFF');
    await dialog.getByRole('button', { name: 'Lưu tài khoản' }).click();
    await expect(page.getByRole('row', { name: new RegExp(STAFF.username) })).toContainText(
      'Hoạt động'
    );
    await evidence(page, testInfo, '01-tao-tai-khoan');
    await logout(page);
  });

  await test.step('STAFF mới đăng nhập được (US-01)', async () => {
    await login(page, STAFF.username, STAFF.password);
  });

  await test.step('STAFF tạo hộ khẩu HK-602 kèm chủ hộ (US-13)', async () => {
    await page.goto('/households');
    await page.getByRole('button', { name: 'Thêm hộ khẩu' }).click();
    await page.locator('#hh-code').fill('HK-602');
    await selectByText(page.locator('#hh-apartment'), /^602 /);
    await page.locator('#hh-move-in').fill('2026-12-01');
    await page.locator('#head-name').fill(HEAD.name);
    await page.locator('#head-dob').fill('1985-05-20');
    await page.locator('#head-gender').selectOption('MALE');
    await page.locator('#head-cccd').fill(HEAD.cccd);
    await page.getByRole('button', { name: 'Lưu hộ khẩu' }).click();
    await expect(page.getByText('HK-602').first()).toBeVisible();
    await evidence(page, testInfo, '02-tao-ho-khau');
  });

  await test.step('STAFF thêm nhân khẩu vào HK-602 (US-18)', async () => {
    await page.goto('/residents');
    await page.getByRole('button', { name: 'Thêm nhân khẩu' }).click();
    await selectByText(page.locator('#resident-household'), /HK-602/);
    await page.locator('#resident-full-name').fill(MEMBER);
    await page.locator('#resident-dob').fill('2010-09-01');
    await page.locator('#resident-gender').selectOption('FEMALE');
    await page.locator('#resident-relationship').fill('Con');
    await page.locator('#create-change-date').fill('2026-12-01');
    await page.locator('form').getByRole('button', { name: 'Thêm nhân khẩu' }).click();
    await expect(page.getByText(MEMBER).first()).toBeVisible();
    await evidence(page, testInfo, '03-them-nhan-khau');
  });

  await test.step('STAFF khai báo tạm vắng cho nhân khẩu mới (US-22)', async () => {
    await page.goto('/temporary-residences');
    await page.getByRole('button', { name: 'Đăng ký khai báo' }).click();
    await selectByText(page.locator('#temp-resident-select'), new RegExp(MEMBER));
    await page.locator('#temp-type-select').selectOption('TEMPORARY_ABSENCE');
    await page.locator('#temp-start-date').fill('2026-12-20');
    await page.locator('#temp-end-date').fill('2027-01-20');
    await page.locator('#temp-address').fill('Ký túc xá Bách khoa, Hà Nội');
    await page.locator('#temp-reason').fill('Đi học');
    await page.locator('form button[type="submit"]').click();
    await expect(page.getByRole('cell', { name: new RegExp(MEMBER) }).first()).toBeVisible();
    await evidence(page, testInfo, '04-khai-bao-tam-vang');
  });

  await test.step('STAFF xuất dữ liệu cơ quan chức năng, file có hộ và nhân khẩu mới (US-24)', async () => {
    await page.goto('/reports/authority');
    const file = await download(
      page,
      () => page.getByRole('button', { name: 'Xuất Excel (.xlsx)' }).click(),
      testInfo
    );
    expect(file.name).toMatch(/\.xlsx$/);
    const text = await readWorkbookText(file.path);
    expect(text).toContain('HK-602');
    expect(text).toContain(HEAD.name);
    expect(text).toContain(MEMBER);
    await evidence(page, testInfo, '05-xuat-co-quan-chuc-nang');
  });
});
