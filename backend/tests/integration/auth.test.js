/**
 * IT-AUTH: Đăng nhập, phiên làm việc, làm mới token và đăng xuất (US-01 → US-04).
 * File này dùng tối đa 15 lượt gọi qua authLimiter (login + change-password).
 */
const request = require('supertest');
const { createApp } = require('../../src/app');
const { prisma, resetDatabase, disconnectDatabase } = require('./helpers/db');
const { SEED_PASSWORD, createUser, findUser } = require('./helpers/fixtures');
const { bearer, loginAgent, parseSetCookie } = require('./helpers/auth');
const { expectContract } = require('./helpers/contract');

const app = createApp();

beforeAll(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await disconnectDatabase();
});

describe('POST /api/auth/login', () => {
  test('IT-AUTH-01 đăng nhập đúng trả user và đặt 2 cookie HttpOnly', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: SEED_PASSWORD });

    expect(res.status).toBe(200);
    expectContract(res, 'post', '/auth/login');
    expect(res.body.data.user).toMatchObject({
      username: 'admin',
      role: 'ADMIN',
      status: 'ACTIVE',
    });
    expect(res.body.data.user).not.toHaveProperty('passwordHash');
    expect(JSON.stringify(res.body)).not.toMatch(/eyJ/); // không trả token trong body

    const cookies = parseSetCookie(res);
    for (const name of ['accessToken', 'refreshToken']) {
      expect(cookies[name]).toBeDefined();
      expect(cookies[name].attributes).toEqual(
        expect.arrayContaining(['httponly', 'path=/', 'samesite=lax'])
      );
    }

    const admin = await findUser('admin');
    const stored = await prisma.refreshToken.findMany({ where: { userId: admin.id } });
    expect(stored).toHaveLength(1);
    expect(stored[0].tokenHash).toMatch(/^[0-9a-f]{64}$/); // chỉ lưu hash SHA-256
    expect(stored[0].tokenHash).not.toBe(cookies.refreshToken.value);
  });

  test('IT-AUTH-02 sai mật khẩu trả 401 INVALID_CREDENTIALS, không đặt cookie', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'SaiMatKhau@1' });

    expect(res.status).toBe(401);
    expectContract(res, 'post', '/auth/login');
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  test('IT-AUTH-03 tên đăng nhập không tồn tại trả cùng thông báo như sai mật khẩu', async () => {
    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'SaiMatKhau@1' });
    const unknownUser = await request(app)
      .post('/api/auth/login')
      .send({ username: 'khong.ton.tai', password: SEED_PASSWORD });

    expect(unknownUser.status).toBe(401);
    expect(unknownUser.body.error).toEqual(wrongPassword.body.error);
  });

  test('IT-AUTH-04 thiếu mật khẩu trả 400 VALIDATION_ERROR', async () => {
    const res = await request(app).post('/api/auth/login').send({ username: 'admin' });

    expect(res.status).toBe(400);
    expectContract(res, 'post', '/auth/login');
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('IT-AUTH-05 tài khoản bị vô hiệu hóa không đăng nhập được', async () => {
    await createUser({ username: 'staff.disabled', status: 'DISABLED' });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'staff.disabled', password: SEED_PASSWORD });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });
});

describe('GET /api/auth/me', () => {
  test('IT-AUTH-06 có cookie phiên trả đúng người đang đăng nhập', async () => {
    const agent = await loginAgent(app, 'accountant');

    const res = await agent.get('/api/auth/me');

    expect(res.status).toBe(200);
    expectContract(res, 'get', '/auth/me');
    expect(res.body.data.user).toMatchObject({ username: 'accountant', role: 'ACCOUNTANT' });
  });

  test('IT-AUTH-07 không có cookie trả 401 UNAUTHORIZED', async () => {
    const res = await request(app).get('/api/auth/me');

    expect(res.status).toBe(401);
    expectContract(res, 'get', '/auth/me');
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  test('IT-AUTH-08 token giả hoặc ký sai secret trả 401 INVALID_TOKEN', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Cookie', 'accessToken=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4In0.sai-chu-ky');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_TOKEN');
  });

  test('IT-AUTH-09 access token còn hạn nhưng tài khoản đã bị khóa trả 401 ACCOUNT_DISABLED', async () => {
    const user = await createUser({ username: 'staff.locked' });
    const headers = bearer(user);
    await prisma.user.update({ where: { id: user.id }, data: { status: 'DISABLED' } });

    const res = await request(app).get('/api/auth/me').set(headers);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('ACCOUNT_DISABLED');
  });
});

describe('POST /api/auth/refresh', () => {
  test('IT-AUTH-10 làm mới phiên cấp cặp cookie mới và thu hồi refresh token cũ', async () => {
    const agent = await loginAgent(app, 'staff');
    const staff = await findUser('staff');

    const res = await agent.post('/api/auth/refresh');

    expect(res.status).toBe(200);
    expectContract(res, 'post', '/auth/refresh');
    expect(res.body.data.user.username).toBe('staff');
    const cookies = parseSetCookie(res);
    expect(cookies.accessToken).toBeDefined();
    expect(cookies.refreshToken).toBeDefined();

    const tokens = await prisma.refreshToken.findMany({ where: { userId: staff.id } });
    expect(tokens.filter((t) => !t.isRevoked)).toHaveLength(1);
    expect(tokens.filter((t) => t.isRevoked)).toHaveLength(1);

    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
  });

  test('IT-AUTH-11 dùng lại refresh token đã xoay vòng thì thu hồi toàn bộ phiên', async () => {
    const login = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: SEED_PASSWORD });
    const original = `refreshToken=${parseSetCookie(login).refreshToken.value}`;

    const rotated = await request(app).post('/api/auth/refresh').set('Cookie', original);
    expect(rotated.status).toBe(200);
    const latest = `refreshToken=${parseSetCookie(rotated).refreshToken.value}`;

    // Kẻ gian dùng lại token gốc đã bị xoay vòng.
    const reused = await request(app).post('/api/auth/refresh').set('Cookie', original);
    expect(reused.status).toBe(401);
    expect(reused.body.error.code).toBe('INVALID_TOKEN');

    // Token mới nhất của người dùng thật cũng bị thu hồi theo.
    const afterReuse = await request(app).post('/api/auth/refresh').set('Cookie', latest);
    expect(afterReuse.status).toBe(401);

    const admin = await findUser('admin');
    const active = await prisma.refreshToken.count({
      where: { userId: admin.id, isRevoked: false },
    });
    expect(active).toBe(0);
  });

  test('IT-AUTH-12 không có cookie refresh trả 401', async () => {
    const res = await request(app).post('/api/auth/refresh');

    expect(res.status).toBe(401);
    expectContract(res, 'post', '/auth/refresh');
  });
});

describe('POST /api/auth/logout', () => {
  test('IT-AUTH-13 đăng xuất thu hồi refresh token và xóa cookie', async () => {
    const login = await request(app)
      .post('/api/auth/login')
      .send({ username: 'staff', password: SEED_PASSWORD });
    const refreshCookie = `refreshToken=${parseSetCookie(login).refreshToken.value}`;

    const res = await request(app).post('/api/auth/logout').set('Cookie', refreshCookie);

    expect(res.status).toBe(200);
    expectContract(res, 'post', '/auth/logout');
    const cleared = parseSetCookie(res);
    expect(cleared.accessToken.value).toBe('');
    expect(cleared.refreshToken.value).toBe('');

    const afterLogout = await request(app).post('/api/auth/refresh').set('Cookie', refreshCookie);
    expect(afterLogout.status).toBe(401);
  });

  test('IT-AUTH-14 đăng xuất khi không có phiên vẫn trả 200', async () => {
    const res = await request(app).post('/api/auth/logout');

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ loggedOut: true });
  });
});
