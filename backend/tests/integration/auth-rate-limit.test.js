/**
 * IT-RATE: Giới hạn số lần đăng nhập (NFR bảo mật, US-01).
 * authLimiter cho 15 lượt mỗi 15 phút trên một IP, lượt thứ 16 bị chặn.
 * File riêng để có bộ đếm mới, không làm hỏng các file test khác.
 */
const request = require('supertest');
const { createApp } = require('../../src/app');
const { resetDatabase, disconnectDatabase } = require('./helpers/db');
const { SEED_PASSWORD } = require('./helpers/fixtures');
const { expectContract } = require('./helpers/contract');

const app = createApp();
const LIMIT = 15;

beforeAll(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await disconnectDatabase();
});

test('IT-RATE-01 lượt đăng nhập thứ 16 trong 15 phút trả 429 TOO_MANY_REQUESTS', async () => {
  for (let i = 1; i <= LIMIT; i += 1) {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: `SaiMatKhau@${i}` });
    expect(res.status).toBe(401);
  }

  // Kể cả mật khẩu đúng cũng bị chặn khi đã hết lượt.
  const blocked = await request(app)
    .post('/api/auth/login')
    .send({ username: 'admin', password: SEED_PASSWORD });

  expect(blocked.status).toBe(429);
  expectContract(blocked, 'post', '/auth/login');
  expect(blocked.body.error.code).toBe('TOO_MANY_REQUESTS');
  expect(blocked.headers['set-cookie']).toBeUndefined();
});

test('IT-RATE-02 đổi mật khẩu dùng chung bộ đếm nên cũng bị chặn', async () => {
  const res = await request(app)
    .patch('/api/auth/change-password')
    .send({ currentPassword: SEED_PASSWORD, newPassword: 'BlueMoon@2027' });

  expect(res.status).toBe(429);
});

test('IT-RATE-03 làm mới phiên có bộ đếm riêng nên vẫn hoạt động', async () => {
  const res = await request(app).post('/api/auth/refresh');

  expect(res.status).toBe(401); // không có cookie, nhưng không bị 429
});
