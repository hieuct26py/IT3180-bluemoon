/**
 * Nạp backend/.env.test cho E2E và chặn chạy trên CSDL không phải bluemoon_test ở máy cục bộ.
 * E2E xóa và nạp lại seed, nên tuyệt đối không được trỏ tới CSDL dev, Supabase hay production.
 */
const fs = require('node:fs');
const path = require('node:path');
const dotenv = require('dotenv');

const BACKEND_DIR = path.resolve(__dirname, '../../../backend');
const ENV_FILE = path.join(BACKEND_DIR, '.env.test');
const ALLOWED_DATABASE = 'bluemoon_test';
const ALLOWED_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

function assertLocalTestDatabase(env) {
  for (const key of ['DATABASE_URL', 'DIRECT_URL']) {
    if (!env[key]) {
      throw new Error(`E2E: thiếu ${key} trong backend/.env.test`);
    }
    let url;
    try {
      url = new URL(env[key]);
    } catch {
      throw new Error(`E2E: ${key} không phải URL hợp lệ`);
    }
    const database = url.pathname.replace(/^\//, '');
    if (database !== ALLOWED_DATABASE || !ALLOWED_HOSTS.has(url.hostname)) {
      throw new Error(`E2E: ${key} phải trỏ tới ${ALLOWED_DATABASE} trên máy cục bộ`);
    }
  }
}

function loadTestEnv() {
  if (!fs.existsSync(ENV_FILE)) {
    throw new Error('E2E: chưa có backend/.env.test, xem backend/.env.test.example');
  }
  const parsed = dotenv.parse(fs.readFileSync(ENV_FILE));
  assertLocalTestDatabase(parsed);
  return parsed;
}

module.exports = { BACKEND_DIR, loadTestEnv };
