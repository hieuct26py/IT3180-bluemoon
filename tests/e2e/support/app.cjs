/**
 * Thao tác dùng chung cho các luồng E2E.
 */
const path = require('node:path');
const { expect } = require('@playwright/test');
const { BACKEND_DIR } = require('./env.cjs');

// Mật khẩu seed công khai trong README, chỉ dùng cho dữ liệu demo.
const SEED_PASSWORD = process.env.E2E_PASSWORD || 'BlueMoon@2026';

async function login(page, username, password = SEED_PASSWORD) {
  await page.goto('/login');
  await page.getByLabel('Tên đăng nhập').fill(username);
  await page.getByLabel('Mật khẩu').fill(password);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page.getByRole('button', { name: 'Đăng xuất' })).toBeVisible();
}

async function logout(page) {
  await page.getByRole('button', { name: 'Đăng xuất' }).click();
  await expect(page).toHaveURL(/\/login$/);
}

/** Chọn option có nhãn khớp `pattern` (nhãn option thường kèm mã căn, tên chủ hộ). */
async function selectByText(select, pattern) {
  await expect(select.locator('option', { hasText: pattern }).first()).toBeAttached();
  const value = await select.locator('option', { hasText: pattern }).first().getAttribute('value');
  await select.selectOption(value);
}

/** Bấm nút tải file, trả về đường dẫn file đã lưu trong thư mục kết quả của ca test. */
async function download(page, trigger, testInfo) {
  const [file] = await Promise.all([page.waitForEvent('download'), trigger()]);
  const target = testInfo.outputPath(file.suggestedFilename());
  await file.saveAs(target);
  return { name: file.suggestedFilename(), path: target };
}

/** Đọc toàn bộ chữ trong file Excel bằng exceljs của backend. */
async function readWorkbookText(filePath) {
  const ExcelJS = require(path.join(BACKEND_DIR, 'node_modules', 'exceljs'));
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);
  const lines = [];
  workbook.eachSheet((sheet) => {
    sheet.eachRow((row) => {
      lines.push(
        row.values
          .slice(1)
          .map((cell) =>
            cell && typeof cell === 'object' ? (cell.text ?? cell.result ?? '') : (cell ?? '')
          )
          .join(' | ')
      );
    });
  });
  return lines.join('\n');
}

/** Chụp ảnh làm bằng chứng (Evidence) cho từng bước chính. */
async function evidence(page, testInfo, name) {
  await testInfo.attach(name, {
    body: await page.screenshot({ fullPage: true }),
    contentType: 'image/png',
  });
}

/** ACCOUNTANT tạo kỳ thu (VD: '2026-11') rồi phát hành hóa đơn, dừng ở trang chi tiết kỳ. */
async function createPeriodAndGenerate(page, month, dueDate) {
  const [year, mm] = month.split('-');
  await page.goto('/billing-periods');
  await page.getByRole('button', { name: 'Tạo kỳ thu' }).click();
  await page.getByLabel('Tháng thu').fill(month);
  await page.getByLabel('Hạn nộp').fill(dueDate);
  await page.getByRole('button', { name: 'Lưu kỳ thu' }).click();
  await page.getByRole('link', { name: `Kỳ thu tháng ${mm}/${year}` }).click();
  await page.getByRole('button', { name: 'Phát hành hóa đơn' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Xác nhận' }).click();
  await expect(page.getByText(/[1-9]\d* hóa đơn phù hợp/)).toBeVisible();
}

/** Đọc hóa đơn qua API bằng phiên đăng nhập của trình duyệt. */
async function getInvoice(page, invoiceCode) {
  const list = await (
    await page.request.get(`/api/invoices?search=${invoiceCode}&limit=100`)
  ).json();
  const found = list.data.find((invoice) => invoice.invoiceCode === invoiceCode);
  if (!found) throw new Error('getInvoice: ' + JSON.stringify(list).slice(0, 400));
  const detail = await (await page.request.get(`/api/invoices/${found.id}`)).json();
  return detail.data.invoice;
}

/** Thu tiền một hóa đơn qua màn Thu phí, dừng ở biên lai. */
async function collectInvoice(page, householdCode, invoiceCode, amount, payer) {
  await page.goto('/payments/collect');
  await page.getByRole('button', { name: `Chọn ${householdCode}` }).click();
  await page.getByRole('button', { name: `Thu hóa đơn ${invoiceCode}` }).click();
  await page.getByLabel('Người nộp').fill(payer);
  await page.getByLabel('Số tiền (đ)').fill(String(amount));
  await page.getByRole('button', { name: 'Kiểm tra phiếu' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Xác nhận' }).click();
  await expect(page.getByRole('heading', { name: 'Biên lai thu tiền' })).toBeVisible();
}

module.exports = {
  SEED_PASSWORD,
  login,
  logout,
  selectByText,
  download,
  readWorkbookText,
  evidence,
  createPeriodAndGenerate,
  getInvoice,
  collectInvoice,
};
