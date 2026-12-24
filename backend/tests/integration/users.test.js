/**
 * IT-USR: Quản lý tài khoản BQT và hồ sơ cá nhân (US-06 → US-10).
 * Ca phân quyền dùng Bearer token ký sẵn để không tốn lượt đăng nhập.
 */
const request = require('supertest');
const { createApp } = require('../../src/app');
const { prisma, resetDatabase, disconnectDatabase } = require('./helpers/db');
const {
  SEED_PASSWORD,
  MISSING_ID,
  ROLES,
  seedUsersByRole,
  findUser,
  findAuditLogs,
} = require('./helpers/fixtures');
const { bearer, loginAgent } = require('./helpers/auth');
const { expectContract } = require('./helpers/contract');

const app = createApp();
let users;

beforeEach(async () => {
  await resetDatabase();
  users = await seedUsersByRole();
});

afterAll(async () => {
  await disconnectDatabase();
});

const newUserBody = (overrides = {}) => ({
  username: 'staff.moi',
  password: 'BlueMoon@2026',
  fullName: 'Nhân Viên Mới',
  email: 'staff.moi@bluemoon.local',
  role: 'STAFF',
  ...overrides,
});

describe('Phân quyền /api/users', () => {
  const adminOnly = [
    ['get', '/users', '/api/users', () => undefined],
    ['post', '/users', '/api/users', () => newUserBody()],
    [
      'patch',
      '/users/{id}/role',
      () => `/api/users/${users.STAFF.id}/role`,
      () => ({ role: 'ACCOUNTANT' }),
    ],
    [
      'patch',
      '/users/{id}/status',
      () => `/api/users/${users.STAFF.id}/status`,
      () => ({ status: 'DISABLED' }),
    ],
  ];

  describe.each(adminOnly)('%s %s', (method, contractPath, url, body) => {
    const resolveUrl = () => (typeof url === 'function' ? url() : url);

    test.each(['ACCOUNTANT', 'STAFF'])('IT-USR-RBAC %s bị chặn 403 FORBIDDEN', async (role) => {
      const res = await request(app)[method](resolveUrl()).set(bearer(users[role])).send(body());

      expect(res.status).toBe(403);
      expectContract(res, method, contractPath);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    test('IT-USR-RBAC ADMIN được phép', async () => {
      const res = await request(app)[method](resolveUrl()).set(bearer(users.ADMIN)).send(body());

      expect(res.status).toBeLessThan(300);
      expectContract(res, method, contractPath);
    });

    test('IT-USR-RBAC chưa đăng nhập trả 401', async () => {
      const res = await request(app)[method](resolveUrl()).send(body());

      expect(res.status).toBe(401);
      expectContract(res, method, contractPath);
    });
  });

  test.each(ROLES)('IT-USR-RBAC %s được sửa hồ sơ của chính mình', async (role) => {
    const res = await request(app)
      .patch('/api/users/profile')
      .set(bearer(users[role]))
      .send({ phone: '0911222333' });

    expect(res.status).toBe(200);
    expectContract(res, 'patch', '/users/profile');
    expect(res.body.data.user).toMatchObject({ id: users[role].id, phone: '0911222333' });
  });
});

describe('GET /api/users', () => {
  test('IT-USR-01 trả danh sách có phân trang, không lộ passwordHash', async () => {
    const res = await request(app).get('/api/users').set(bearer(users.ADMIN));

    expect(res.status).toBe(200);
    expectContract(res, 'get', '/users');
    expect(res.body.meta).toEqual({ total: 3, page: 1, limit: 20, totalPages: 1 });
    expect(res.body.data.every((u) => !('passwordHash' in u))).toBe(true);
  });

  test('IT-USR-02 lọc theo vai trò, trạng thái và tìm theo tên không phân biệt hoa thường', async () => {
    const auth = bearer(users.ADMIN);

    const byRole = await request(app).get('/api/users?role=STAFF').set(auth);
    expect(byRole.body.data.map((u) => u.username)).toEqual(['staff']);

    const byStatus = await request(app).get('/api/users?status=DISABLED').set(auth);
    expect(byStatus.body.data).toEqual([]);
    expect(byStatus.body.meta.totalPages).toBe(0);

    const bySearch = await request(app).get('/api/users?search=KẾ TOÁN').set(auth);
    expect(bySearch.body.data.map((u) => u.username)).toEqual(['accountant']);
  });

  test('IT-USR-03 phân trang limit=2 trả 2 trang', async () => {
    const res = await request(app).get('/api/users?page=2&limit=2').set(bearer(users.ADMIN));

    expect(res.body.data).toHaveLength(1);
    expect(res.body.meta).toEqual({ total: 3, page: 2, limit: 2, totalPages: 2 });
  });

  test.each([['limit=101'], ['page=0'], ['role=BOSS']])(
    'IT-USR-04 tham số %s không hợp lệ trả 400',
    async (query) => {
      const res = await request(app).get(`/api/users?${query}`).set(bearer(users.ADMIN));

      expect(res.status).toBe(400);
      expectContract(res, 'get', '/users');
    }
  );
});

describe('POST /api/users', () => {
  test('IT-USR-05 tạo tài khoản, ghi Audit Log và đăng nhập được ngay', async () => {
    const res = await request(app).post('/api/users').set(bearer(users.ADMIN)).send(newUserBody());

    expect(res.status).toBe(201);
    expectContract(res, 'post', '/users');
    expect(res.body.data.user).toMatchObject({
      username: 'staff.moi',
      role: 'STAFF',
      status: 'ACTIVE',
    });
    expect(res.body.data.user).not.toHaveProperty('passwordHash');

    const stored = await findUser('staff.moi');
    expect(stored.passwordHash).not.toBe('BlueMoon@2026');
    expect(stored.passwordHash).toMatch(/^\$2[aby]\$/);

    const logs = await findAuditLogs({ action: 'ACCOUNT_CREATED', entityId: stored.id });
    expect(logs).toHaveLength(1);
    expect(logs[0].actorId).toBe(users.ADMIN.id);
    expect(JSON.stringify(logs[0].detail)).not.toMatch(/BlueMoon@/);

    const agent = await loginAgent(app, 'staff.moi');
    const me = await agent.get('/api/auth/me');
    expect(me.body.data.user.role).toBe('STAFF');
  });

  test.each([
    ['username đã có', { username: 'admin', email: 'khac@bluemoon.local' }],
    ['email đã có', { email: 'admin@bluemoon.local' }],
    ['email đã có nhưng khác hoa thường', { email: 'ADMIN@BlueMoon.local' }],
  ])('IT-USR-06 %s trả 409 DUPLICATE_ENTRY', async (_label, overrides) => {
    const res = await request(app)
      .post('/api/users')
      .set(bearer(users.ADMIN))
      .send(newUserBody(overrides));

    expect(res.status).toBe(409);
    expectContract(res, 'post', '/users');
    expect(res.body.error.code).toBe('DUPLICATE_ENTRY');
  });

  test.each([
    ['vai trò không tồn tại', { role: 'BOSS' }],
    ['mật khẩu dưới 8 ký tự', { password: 'Ab@1' }],
    ['username có khoảng trắng', { username: 'staff moi' }],
    ['username dưới 3 ký tự', { username: 'ab' }],
    ['email sai định dạng', { email: 'khong-phai-email' }],
    ['số điện thoại sai định dạng', { phone: '12345' }],
    ['thiếu họ tên', { fullName: undefined }],
  ])('IT-USR-07 %s trả 400 VALIDATION_ERROR', async (_label, overrides) => {
    const res = await request(app)
      .post('/api/users')
      .set(bearer(users.ADMIN))
      .send(newUserBody(overrides));

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(await prisma.user.count()).toBe(3);
  });
});

describe('PATCH /api/users/:id/role', () => {
  test('IT-USR-08 đổi vai trò, ghi Audit Log và token cũ nhận quyền mới ngay', async () => {
    const staffToken = bearer(users.STAFF);

    const res = await request(app)
      .patch(`/api/users/${users.STAFF.id}/role`)
      .set(bearer(users.ADMIN))
      .send({ role: 'ADMIN' });

    expect(res.status).toBe(200);
    expectContract(res, 'patch', '/users/{id}/role');
    expect(res.body.data.user.role).toBe('ADMIN');

    const logs = await findAuditLogs({ action: 'ACCOUNT_ROLE_UPDATED', entityId: users.STAFF.id });
    expect(logs).toHaveLength(1);
    expect(logs[0].detail).toMatchObject({ previousRole: 'STAFF', newRole: 'ADMIN' });

    // verifyActiveUser đọc vai trò mới từ CSDL thay vì tin vai trò trong token.
    const withOldToken = await request(app).get('/api/users').set(staffToken);
    expect(withOldToken.status).toBe(200);
  });

  test('IT-USR-09 hạ quyền thì token cũ mất quyền ngay', async () => {
    const accountantToken = bearer(users.ACCOUNTANT);
    await prisma.user.update({ where: { id: users.ACCOUNTANT.id }, data: { role: 'ADMIN' } });
    expect((await request(app).get('/api/users').set(accountantToken)).status).toBe(200);

    await request(app)
      .patch(`/api/users/${users.ACCOUNTANT.id}/role`)
      .set(bearer(users.ADMIN))
      .send({ role: 'STAFF' });

    expect((await request(app).get('/api/users').set(accountantToken)).status).toBe(403);
  });

  test('IT-USR-10 gán lại đúng vai trò hiện tại trả 200 và không ghi Audit Log', async () => {
    const res = await request(app)
      .patch(`/api/users/${users.STAFF.id}/role`)
      .set(bearer(users.ADMIN))
      .send({ role: 'STAFF' });

    expect(res.status).toBe(200);
    expect(await findAuditLogs({ action: 'ACCOUNT_ROLE_UPDATED' })).toHaveLength(0);
  });

  test('IT-USR-11 ADMIN tự đổi vai trò của mình trả 409 CONFLICT', async () => {
    const res = await request(app)
      .patch(`/api/users/${users.ADMIN.id}/role`)
      .set(bearer(users.ADMIN))
      .send({ role: 'STAFF' });

    expect(res.status).toBe(409);
    expectContract(res, 'patch', '/users/{id}/role');
    expect(res.body.error.code).toBe('CONFLICT');
  });

  test('IT-USR-12 tài khoản không tồn tại trả 404, ID sai định dạng trả 400', async () => {
    const missing = await request(app)
      .patch(`/api/users/${MISSING_ID}/role`)
      .set(bearer(users.ADMIN))
      .send({ role: 'STAFF' });
    expect(missing.status).toBe(404);
    expectContract(missing, 'patch', '/users/{id}/role');

    const invalid = await request(app)
      .patch('/api/users/khong-phai-uuid/role')
      .set(bearer(users.ADMIN))
      .send({ role: 'STAFF' });
    expect(invalid.status).toBe(400);
    expectContract(invalid, 'patch', '/users/{id}/role');
  });
});

describe('PATCH /api/users/:id/status', () => {
  test('IT-USR-13 vô hiệu hóa thì phiên đang mở bị chặn ngay và không đăng nhập lại được', async () => {
    const agent = await loginAgent(app, 'staff');
    expect((await agent.get('/api/auth/me')).status).toBe(200);

    const res = await request(app)
      .patch(`/api/users/${users.STAFF.id}/status`)
      .set(bearer(users.ADMIN))
      .send({ status: 'DISABLED' });

    expect(res.status).toBe(200);
    expectContract(res, 'patch', '/users/{id}/status');
    expect(res.body.data.user.status).toBe('DISABLED');

    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(401);
    expect(me.body.error.code).toBe('ACCOUNT_DISABLED');

    const refresh = await agent.post('/api/auth/refresh');
    expect(refresh.status).toBe(401);

    const active = await prisma.refreshToken.count({
      where: { userId: users.STAFF.id, isRevoked: false },
    });
    expect(active).toBe(0);

    const login = await request(app)
      .post('/api/auth/login')
      .send({ username: 'staff', password: SEED_PASSWORD });
    expect(login.status).toBe(401);

    // Xóa mềm: tài khoản vẫn còn trong CSDL.
    expect(await findUser('staff')).toMatchObject({ status: 'DISABLED' });

    const logs = await findAuditLogs({
      action: 'ACCOUNT_STATUS_CHANGED',
      entityId: users.STAFF.id,
    });
    expect(logs[0].detail).toMatchObject({
      previousStatus: 'ACTIVE',
      newStatus: 'DISABLED',
      revokedSessions: true,
    });
  });

  test('IT-USR-14 kích hoạt lại thì đăng nhập được', async () => {
    const auth = bearer(users.ADMIN);
    await request(app)
      .patch(`/api/users/${users.STAFF.id}/status`)
      .set(auth)
      .send({ status: 'DISABLED' });

    const res = await request(app)
      .patch(`/api/users/${users.STAFF.id}/status`)
      .set(auth)
      .send({ status: 'ACTIVE' });

    expect(res.status).toBe(200);
    const agent = await loginAgent(app, 'staff');
    expect((await agent.get('/api/auth/me')).status).toBe(200);
  });

  test('IT-USR-15 ADMIN tự khóa tài khoản của mình trả 409 CONFLICT', async () => {
    const res = await request(app)
      .patch(`/api/users/${users.ADMIN.id}/status`)
      .set(bearer(users.ADMIN))
      .send({ status: 'DISABLED' });

    expect(res.status).toBe(409);
    expectContract(res, 'patch', '/users/{id}/status');
  });

  test('IT-USR-16 trạng thái không hợp lệ trả 400, tài khoản không tồn tại trả 404', async () => {
    const auth = bearer(users.ADMIN);

    const invalid = await request(app)
      .patch(`/api/users/${users.STAFF.id}/status`)
      .set(auth)
      .send({ status: 'DELETED' });
    expect(invalid.status).toBe(400);

    const missing = await request(app)
      .patch(`/api/users/${MISSING_ID}/status`)
      .set(auth)
      .send({ status: 'DISABLED' });
    expect(missing.status).toBe(404);
  });
});

describe('PATCH /api/users/profile', () => {
  test('IT-USR-17 gửi kèm role và status thì bị bỏ qua, không leo thang quyền', async () => {
    const res = await request(app)
      .patch('/api/users/profile')
      .set(bearer(users.STAFF))
      .send({ fullName: 'Cán Bộ Mới', role: 'ADMIN', status: 'DISABLED' });

    expect(res.status).toBe(200);
    expect(res.body.data.user).toMatchObject({
      fullName: 'Cán Bộ Mới',
      role: 'STAFF',
      status: 'ACTIVE',
    });
    expect(await findUser('staff')).toMatchObject({ role: 'STAFF', status: 'ACTIVE' });
  });

  test('IT-USR-18 email trùng người khác trả 409, email của chính mình thì được', async () => {
    const auth = bearer(users.STAFF);

    const duplicate = await request(app)
      .patch('/api/users/profile')
      .set(auth)
      .send({ email: 'admin@bluemoon.local' });
    expect(duplicate.status).toBe(409);
    expectContract(duplicate, 'patch', '/users/profile');

    const own = await request(app)
      .patch('/api/users/profile')
      .set(auth)
      .send({ email: 'STAFF@bluemoon.local' });
    expect(own.status).toBe(200);
    expect(own.body.data.user.email).toBe('staff@bluemoon.local');
  });

  test('IT-USR-19 gửi chuỗi rỗng thì xóa email và số điện thoại', async () => {
    const res = await request(app)
      .patch('/api/users/profile')
      .set(bearer(users.STAFF))
      .send({ email: '', phone: '' });

    expect(res.status).toBe(200);
    expectContract(res, 'patch', '/users/profile');
    expect(res.body.data.user).toMatchObject({ email: null, phone: null });
  });

  test.each([
    ['body rỗng', {}],
    ['họ tên chỉ có khoảng trắng', { fullName: '   ' }],
    ['số điện thoại sai định dạng', { phone: '+84912345678' }],
  ])('IT-USR-20 %s trả 400', async (_label, body) => {
    const res = await request(app).patch('/api/users/profile').set(bearer(users.STAFF)).send(body);

    expect(res.status).toBe(400);
    expectContract(res, 'patch', '/users/profile');
  });

  test('IT-USR-21 chưa đăng nhập trả 401', async () => {
    const res = await request(app).patch('/api/users/profile').send({ fullName: 'Không Ai' });

    expect(res.status).toBe(401);
    expectContract(res, 'patch', '/users/profile');
  });
});
