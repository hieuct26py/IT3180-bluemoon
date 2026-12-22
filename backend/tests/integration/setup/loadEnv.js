const path = require('node:path');
const dotenv = require('dotenv');

const ENV_FILE = path.resolve(__dirname, '../../../.env.test');

/**
 * Nạp backend/.env.test và chặn chạy nhầm vào CSDL không phải CSDL test.
 * Dùng chung cho globalSetup (tiến trình chính) và setupFiles (từng file test).
 */
function loadTestEnv() {
  const result = dotenv.config({ path: ENV_FILE, override: true });
  if (result.error) {
    throw new Error(
      `Không đọc được ${ENV_FILE}. Tạo file này theo hướng dẫn trong tests/integration/README.md`
    );
  }

  process.env.NODE_ENV = 'test';

  const databaseName = new URL(process.env.DATABASE_URL).pathname.replace('/', '');
  if (!/test/i.test(databaseName)) {
    throw new Error(
      `DATABASE_URL đang trỏ tới "${databaseName}". Integration Test xóa sạch dữ liệu nên chỉ chạy trên CSDL có chữ "test" trong tên.`
    );
  }
}

loadTestEnv();

module.exports = { loadTestEnv };
