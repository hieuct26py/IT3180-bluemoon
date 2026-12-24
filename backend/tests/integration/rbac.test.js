/**
 * IT-RBAC: ma trận phân quyền cho mọi API nghiệp vụ, sinh từ `x-roles` trong openapi.yaml.
 * Mỗi API kiểm tra: chưa đăng nhập trả 401, vai trò không có trong x-roles trả 403,
 * vai trò được phép đi qua lớp phân quyền và phản hồi đúng schema đã khai báo.
 *
 * Không thay đổi dữ liệu: ID trên đường dẫn là UUID không tồn tại và body rỗng,
 * nên vai trò được phép nhận 200 (danh sách), 400 (dữ liệu không hợp lệ) hoặc 404.
 * Auth, Tài khoản và Audit Log đã có ca phân quyền riêng ở auth*.test.js, users.test.js, auditLogs.test.js.
 */
const fs = require('node:fs');
const path = require('node:path');
const yaml = require('js-yaml');
const request = require('supertest');
const { createApp } = require('../../src/app');
const { resetDatabase, disconnectDatabase } = require('./helpers/db');
const { MISSING_ID, ROLES, seedUsersByRole } = require('./helpers/fixtures');
const { bearer } = require('./helpers/auth');
const { expectContract } = require('./helpers/contract');

const spec = yaml.load(
  fs.readFileSync(path.resolve(__dirname, '../../../docs/api/openapi.yaml'), 'utf8')
);
const COVERED_ELSEWHERE = /^\/(health|auth|users|audit-logs)(\/|$)/;
const METHODS = ['get', 'post', 'patch', 'put', 'delete'];

const operations = Object.entries(spec.paths)
  .filter(([apiPath]) => !COVERED_ELSEWHERE.test(apiPath))
  .flatMap(([apiPath, item]) =>
    METHODS.filter((method) => item[method]).map((method) => ({
      method,
      apiPath,
      roles: item[method]['x-roles'],
      url: `/api${apiPath.replace(/\{id\}/g, MISSING_ID)}`,
    }))
  );

let users;

beforeAll(async () => {
  await resetDatabase();
  users = await seedUsersByRole();
});

afterAll(async () => {
  await disconnectDatabase();
});

test('IT-RBAC-00 contract khai báo x-roles cho mọi API nghiệp vụ', () => {
  expect(operations.length).toBeGreaterThanOrEqual(49);
  for (const op of operations) {
    expect({ op: `${op.method} ${op.apiPath}`, roles: op.roles }).toEqual({
      op: `${op.method} ${op.apiPath}`,
      roles: expect.arrayContaining([expect.stringMatching(/^(ADMIN|ACCOUNTANT|STAFF)$/)]),
    });
  }
});

describe.each(operations)('$method $apiPath', ({ method, apiPath, roles, url }) => {
  // Mỗi API một app riêng để không chạm giới hạn 300 request/15 phút của rate limiter toàn cục.
  const app = createApp();
  const forbidden = ROLES.filter((role) => !roles.includes(role));

  test('IT-RBAC chưa đăng nhập trả 401', async () => {
    const res = await request(app)[method](url).send({});

    expect(res.status).toBe(401);
    expectContract(res, method, apiPath);
  });

  if (forbidden.length > 0) {
    test.each(forbidden)('IT-RBAC %s bị chặn 403 FORBIDDEN', async (role) => {
      const res = await request(app)[method](url).set(bearer(users[role])).send({});

      expect(res.status).toBe(403);
      expectContract(res, method, apiPath);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });
  }

  test.each(roles)('IT-RBAC %s đi qua lớp phân quyền', async (role) => {
    const res = await request(app)[method](url).set(bearer(users[role])).send({});

    expect([401, 403]).not.toContain(res.status);
    expect(res.status).toBeLessThan(500);
    expectContract(res, method, apiPath);
  });
});
