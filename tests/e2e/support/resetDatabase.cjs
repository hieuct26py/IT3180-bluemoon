/**
 * Xóa 15 bảng và nạp lại seed trên bluemoon_test bằng chính script của backend.
 * Mỗi luồng E2E gọi hàm này trước khi chạy để không phụ thuộc dữ liệu của luồng khác.
 */
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const { BACKEND_DIR, loadTestEnv } = require('./env.cjs');

function resetDatabase() {
  // Chạy trên bản deploy thì không chạm CSDL: dữ liệu phải là seed vừa nạp (xem README).
  // E2E_KEEP_DATA=1: chạy cả 4 luồng trên một lần seed, giống điều kiện trên bản deploy.
  if (process.env.E2E_BASE_URL || process.env.E2E_KEEP_DATA) return;
  const env = loadTestEnv();
  execFileSync(process.execPath, [path.join(BACKEND_DIR, 'prisma', 'resetSeed.js')], {
    cwd: BACKEND_DIR,
    env: { ...process.env, ...env, NODE_ENV: 'test' },
    stdio: 'ignore',
  });
}

module.exports = { resetDatabase };

if (require.main === module) resetDatabase();
