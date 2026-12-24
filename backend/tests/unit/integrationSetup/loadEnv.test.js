/**
 * Kiểm tra guard của Integration Test: không bao giờ reset CSDL ngoài bluemoon_test ở localhost.
 * Không kết nối CSDL: đọc file .env.test và lệnh Prisma đều được giả lập.
 */
jest.mock('node:child_process', () => ({ execSync: jest.fn() }));

const fs = require('node:fs');
const { execSync } = require('node:child_process');
const {
  assertSafeTestDatabase,
  loadTestEnv,
  ENV_FILE,
} = require('../../integration/setup/loadEnv');
const globalSetup = require('../../integration/setup/globalSetup');

const SAFE_URL = 'postgresql://postgres:secret@localhost:5432/bluemoon_test?schema=public';

function envFile(lines) {
  return Object.entries(lines)
    .map(([key, value]) => `${key}="${value}"`)
    .join('\n');
}

describe('assertSafeTestDatabase', () => {
  test('cho phép khi cả hai URL trỏ tới bluemoon_test ở localhost', () => {
    expect(() =>
      assertSafeTestDatabase({ DATABASE_URL: SAFE_URL, DIRECT_URL: SAFE_URL })
    ).not.toThrow();
  });

  test('cho phép 127.0.0.1, cổng tùy chọn và thiếu tham số schema', () => {
    const url = 'postgresql://postgres:secret@127.0.0.1:1907/bluemoon_test';
    expect(() => assertSafeTestDatabase({ DATABASE_URL: url, DIRECT_URL: url })).not.toThrow();
  });

  test.each([
    ['thiếu DIRECT_URL', { DATABASE_URL: SAFE_URL }, /DIRECT_URL chưa có/],
    ['thiếu DATABASE_URL', { DIRECT_URL: SAFE_URL }, /DATABASE_URL chưa có/],
    [
      'DIRECT_URL trỏ tới CSDL dev',
      {
        DATABASE_URL: SAFE_URL,
        DIRECT_URL: 'postgresql://postgres:secret@localhost:5432/bluemoon_dev?schema=public',
      },
      /DIRECT_URL đang trỏ tới CSDL "bluemoon_dev"/,
    ],
    [
      'tên CSDL chỉ chứa chữ test',
      {
        DATABASE_URL: 'postgresql://postgres:secret@localhost:5432/bluemoon_test_old',
        DIRECT_URL: 'postgresql://postgres:secret@localhost:5432/bluemoon_test_old',
      },
      /CSDL "bluemoon_test_old"/,
    ],
    [
      'DIRECT_URL trỏ tới máy chủ cloud',
      {
        DATABASE_URL: SAFE_URL,
        DIRECT_URL: 'postgresql://postgres:secret@db.example.supabase.co:5432/bluemoon_test',
      },
      /máy chủ "db.example.supabase.co"/,
    ],
    [
      'hai URL khác cổng',
      {
        DATABASE_URL: SAFE_URL,
        DIRECT_URL: 'postgresql://postgres:secret@localhost:6543/bluemoon_test?schema=public',
      },
      /phải trỏ tới cùng một CSDL test/,
    ],
    [
      'hai URL khác schema',
      {
        DATABASE_URL: SAFE_URL,
        DIRECT_URL: 'postgresql://postgres:secret@localhost:5432/bluemoon_test?schema=dev',
      },
      /phải trỏ tới cùng một CSDL test/,
    ],
    [
      'URL không phải PostgreSQL',
      { DATABASE_URL: 'mysql://root@localhost:3306/bluemoon_test', DIRECT_URL: SAFE_URL },
      /DATABASE_URL phải là URL PostgreSQL/,
    ],
    [
      'URL sai định dạng',
      { DATABASE_URL: 'not a url', DIRECT_URL: SAFE_URL },
      /DATABASE_URL trong .env.test không phải URL hợp lệ/,
    ],
  ])('chặn khi %s', (_name, env, message) => {
    expect(() => assertSafeTestDatabase(env)).toThrow(message);
  });
});

describe('loadTestEnv và globalSetup', () => {
  const originalEnv = { ...process.env };
  let readSpy;

  function mockEnvFile(content) {
    readSpy = jest.spyOn(fs, 'readFileSync').mockImplementation((file) => {
      if (file === ENV_FILE) return Buffer.from(content);
      throw new Error(`Không mong đợi đọc ${file}`);
    });
  }

  afterEach(() => {
    readSpy?.mockRestore();
    readSpy = undefined;
    process.env = { ...originalEnv };
  });

  test('đọc DIRECT_URL từ .env.test, không dùng giá trị sẵn có trong biến môi trường', () => {
    process.env.DIRECT_URL = SAFE_URL;
    mockEnvFile(envFile({ DATABASE_URL: SAFE_URL }));

    expect(() => loadTestEnv()).toThrow(/DIRECT_URL chưa có/);
  });

  test('nạp biến từ .env.test và đặt NODE_ENV=test khi hợp lệ', () => {
    mockEnvFile(envFile({ DATABASE_URL: SAFE_URL, DIRECT_URL: SAFE_URL, PORT: '4001' }));

    loadTestEnv();

    expect(process.env.DIRECT_URL).toBe(SAFE_URL);
    expect(process.env.PORT).toBe('4001');
    expect(process.env.NODE_ENV).toBe('test');
  });

  test('báo lỗi rõ ràng khi không có file .env.test', () => {
    readSpy = jest.spyOn(fs, 'readFileSync').mockImplementation(() => {
      throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' });
    });

    expect(() => loadTestEnv()).toThrow(/Không đọc được/);
  });

  test.each([
    ['thiếu DIRECT_URL', { DATABASE_URL: SAFE_URL }],
    [
      'DIRECT_URL trỏ tới bluemoon_dev',
      {
        DATABASE_URL: SAFE_URL,
        DIRECT_URL: 'postgresql://postgres:secret@localhost:5432/bluemoon_dev',
      },
    ],
  ])('globalSetup không gọi prisma migrate reset khi %s', async (_name, lines) => {
    mockEnvFile(envFile(lines));

    await expect(globalSetup()).rejects.toThrow();
    expect(execSync).not.toHaveBeenCalled();
  });

  test('globalSetup chỉ reset khi cả hai URL hợp lệ', async () => {
    mockEnvFile(envFile({ DATABASE_URL: SAFE_URL, DIRECT_URL: SAFE_URL }));

    await globalSetup();

    expect(execSync).toHaveBeenCalledTimes(1);
    expect(execSync.mock.calls[0][0]).toMatch(/prisma migrate reset --force/);
    expect(execSync.mock.calls[0][1].env.DIRECT_URL).toBe(SAFE_URL);
  });
});
