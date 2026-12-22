const { execSync } = require('node:child_process');
const path = require('node:path');
const { loadTestEnv } = require('./loadEnv');

/**
 * Chạy một lần trước toàn bộ Integration Test: dựng lại schema từ migration.
 * Dữ liệu seed được nạp lại trong từng file test qua helpers/db.js.
 */
module.exports = async () => {
  loadTestEnv();
  execSync('npx prisma migrate reset --force --skip-seed --skip-generate', {
    cwd: path.resolve(__dirname, '../../..'),
    env: process.env,
    stdio: 'pipe',
  });
};
