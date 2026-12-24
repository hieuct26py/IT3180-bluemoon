/**
 * IT-PWD: Đổi mật khẩu (US-05). Đổi xong phải thu hồi mọi phiên cũ và ghi Audit Log.
 * File riêng vì đổi mật khẩu dùng chung authLimiter với đăng nhập (15 lượt/15 phút); file dùng 14 lượt.
 */
const request = require('supertest');
const { createApp } = require('../../src/app');
const { prisma, resetDatabase, disconnectDatabase } = require('./helpers/db');
const { SEED_PASSWORD, findUser, findAuditLogs } = require('./helpers/fixtures');
const { bearer, loginAgent, parseSetCookie } = require('./helpers/auth');
const { expectContract } = require('./helpers/contract');

const app = createApp();
const NEW_PASSWORD = 'BlueMoon@2027';

beforeAll(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await disconnectDatabase();
});

describe('PATCH /api/auth/change-password', () => {
  test('IT-PWD-01 chưa đăng nhập trả 401', async () => {
    const res = await request(app)
      .patch('/api/auth/change-password')
      .send({ currentPassword: SEED_PASSWORD, newPassword: NEW_PASSWORD });

    expect(res.status).toBe(401);
    expectContract(res, 'patch', '/auth/change-password');
  });

  test('IT-PWD-02 sai mật khẩu hiện tại trả 400 INVALID_CURRENT_PASSWORD', async () => {
    const agent = await loginAgent(app, 'staff');

    const res = await agent
      .patch('/api/auth/change-password')
      .send({ currentPassword: 'SaiMatKhau@1', newPassword: NEW_PASSWORD });

    expect(res.status).toBe(400);
    expectContract(res, 'patch', '/auth/change-password');
    expect(res.body.error.code).toBe('INVALID_CURRENT_PASSWORD');
  });

  test.each([
    ['trùng mật khẩu cũ', { currentPassword: SEED_PASSWORD, newPassword: SEED_PASSWORD }],
    ['ngắn hơn 8 ký tự', { currentPassword: SEED_PASSWORD, newPassword: 'Ab@1' }],
    ['thiếu mật khẩu mới', { currentPassword: SEED_PASSWORD }],
  ])('IT-PWD-03 mật khẩu mới %s trả 400 VALIDATION_ERROR', async (_label, body) => {
    const agent = await loginAgent(app, 'accountant');

    const res = await agent.patch('/api/auth/change-password').send(body);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('IT-PWD-04 đổi thành công thì thu hồi mọi phiên cũ, mật khẩu mới dùng được', async () => {
    const login = await request(app)
      .post('/api/auth/login')
      .send({ username: 'staff', password: SEED_PASSWORD });
    const cookies = parseSetCookie(login);
    const session = `accessToken=${cookies.accessToken.value}; refreshToken=${cookies.refreshToken.value}`;

    const res = await request(app)
      .patch('/api/auth/change-password')
      .set('Cookie', session)
      .send({ currentPassword: SEED_PASSWORD, newPassword: NEW_PASSWORD });

    expect(res.status).toBe(200);
    expectContract(res, 'patch', '/auth/change-password');
    expect(res.body.data).toEqual({ passwordChanged: true });
    expect(parseSetCookie(res).accessToken.value).toBe('');

    // Access token cũ bị chặn dù chưa hết hạn 15 phút.
    const oldAccess = await request(app).get('/api/auth/me').set('Cookie', session);
    expect(oldAccess.status).toBe(401);
    expect(oldAccess.body.error.code).toBe('INVALID_TOKEN');

    // Refresh token cũ bị thu hồi.
    const oldRefresh = await request(app).post('/api/auth/refresh').set('Cookie', session);
    expect(oldRefresh.status).toBe(401);

    const staff = await findUser('staff');
    const active = await prisma.refreshToken.count({
      where: { userId: staff.id, isRevoked: false },
    });
    expect(active).toBe(0);

    const oldPassword = await request(app)
      .post('/api/auth/login')
      .send({ username: 'staff', password: SEED_PASSWORD });
    expect(oldPassword.status).toBe(401);

    const logs = await findAuditLogs({ action: 'PASSWORD_CHANGED', entityId: staff.id });
    expect(logs).toHaveLength(1);
    expect(logs[0].actorId).toBe(staff.id);
    expect(JSON.stringify(logs[0].detail)).not.toMatch(/BlueMoon@/); // không ghi mật khẩu
  });

  // BUG-IT-01 (TV1), issue #81: JWT `iat` tính theo giây còn passwordChangedAt tính theo mili giây,
  // nên token cấp trong cùng giây với lúc đổi mật khẩu bị coi là token cũ và trả 401.
  // Khi backend sửa xong, ca này sẽ báo lỗi: đổi `test.failing` thành `test`.
  test.failing(
    'IT-PWD-05 đăng nhập lại trong cùng giây với lúc đổi mật khẩu vẫn dùng được',
    async () => {
      // Cố định đồng hồ ở giữa một giây để lần đổi mật khẩu và lần đăng nhập luôn rơi vào cùng giây.
      jest.useFakeTimers({
        now: new Date('2026-12-20T03:00:00.500Z'),
        doNotFake: [
          'nextTick',
          'setImmediate',
          'clearImmediate',
          'setTimeout',
          'clearTimeout',
          'setInterval',
          'clearInterval',
          'queueMicrotask',
          'hrtime',
          'performance',
        ],
      });
      try {
        const accountant = await findUser('accountant');
        const changed = await request(app)
          .patch('/api/auth/change-password')
          .set(bearer(accountant))
          .send({ currentPassword: SEED_PASSWORD, newPassword: NEW_PASSWORD });
        expect(changed.status).toBe(200);

        const agent = await loginAgent(app, 'accountant', NEW_PASSWORD);
        const res = await agent.get('/api/auth/me');

        expect(res.status).toBe(200);
      } finally {
        jest.useRealTimers();
      }
    }
  );
});
