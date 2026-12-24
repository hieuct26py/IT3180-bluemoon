const fs = require('node:fs');
const path = require('node:path');
const dotenv = require('dotenv');

const ENV_FILE = path.resolve(__dirname, '../../../.env.test');

// Integration Test xóa sạch dữ liệu, nên chỉ chạy trên đúng CSDL test ở máy cục bộ hoặc CI.
const ALLOWED_DATABASES = ['bluemoon_test'];
const ALLOWED_HOSTS = ['localhost', '127.0.0.1', '[::1]'];
const URL_KEYS = ['DATABASE_URL', 'DIRECT_URL'];

function describeTarget(target) {
  return `${target.host}:${target.port}/${target.database}?schema=${target.schema}`;
}

function parseDatabaseUrl(key, value) {
  if (!value) {
    throw new Error(`${key} chưa có trong .env.test. Khai báo cả DATABASE_URL và DIRECT_URL.`);
  }

  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${key} trong .env.test không phải URL hợp lệ.`);
  }

  if (!['postgresql:', 'postgres:'].includes(url.protocol)) {
    throw new Error(`${key} phải là URL PostgreSQL (postgresql://...).`);
  }

  return {
    host: url.hostname.toLowerCase(),
    port: url.port || '5432',
    database: decodeURIComponent(url.pathname.replace(/^\//, '')),
    schema: url.searchParams.get('schema') || 'public',
  };
}

/**
 * Dừng nếu một trong hai URL không trỏ tới CSDL test được phép.
 * Prisma Migrate dùng DIRECT_URL khi reset, nên phải kiểm tra cả hai URL.
 */
function assertSafeTestDatabase(env) {
  const targets = URL_KEYS.map((key) => {
    const target = parseDatabaseUrl(key, env[key]);

    if (!ALLOWED_DATABASES.includes(target.database)) {
      throw new Error(
        `${key} đang trỏ tới CSDL "${target.database}". Integration Test xóa sạch dữ liệu nên chỉ chạy trên ${ALLOWED_DATABASES.join(', ')}.`
      );
    }
    if (!ALLOWED_HOSTS.includes(target.host)) {
      throw new Error(
        `${key} đang trỏ tới máy chủ "${target.host}". Integration Test chỉ chạy trên CSDL ở localhost.`
      );
    }
    return target;
  });

  const [databaseTarget, directTarget] = targets;
  if (describeTarget(databaseTarget) !== describeTarget(directTarget)) {
    throw new Error(
      `DATABASE_URL (${describeTarget(databaseTarget)}) và DIRECT_URL (${describeTarget(directTarget)}) phải trỏ tới cùng một CSDL test.`
    );
  }
}

/**
 * Nạp backend/.env.test và chặn chạy nhầm vào CSDL không phải CSDL test.
 * Hai URL được đọc từ chính file .env.test, không lấy giá trị sẵn có trong biến môi trường.
 */
function loadTestEnv(envFile = ENV_FILE) {
  let parsed;
  try {
    parsed = dotenv.parse(fs.readFileSync(envFile));
  } catch {
    throw new Error(
      `Không đọc được ${envFile}. Tạo file này theo hướng dẫn trong tests/integration/README.md`
    );
  }

  assertSafeTestDatabase(parsed);

  Object.assign(process.env, parsed);
  process.env.NODE_ENV = 'test';
}

module.exports = { loadTestEnv, assertSafeTestDatabase, ENV_FILE };
