const request = require('supertest');
const { signAccessToken } = require('../../../src/lib/token');
const { SEED_PASSWORD } = require('./fixtures');

/**
 * Tạo Authorization header ký trực tiếp bằng secret test.
 * Dùng cho ca kiểm tra phân quyền để không tốn lượt đăng nhập (authLimiter: 15 lần/15 phút mỗi file).
 */
function bearer(user) {
  return { Authorization: `Bearer ${signAccessToken(user)}` };
}

/**
 * Đăng nhập thật qua API, trả về agent giữ cookie HttpOnly cho các request sau.
 */
async function loginAgent(app, username, password = SEED_PASSWORD) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ username, password });
  if (res.status !== 200) {
    throw new Error(`Đăng nhập ${username} thất bại: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return agent;
}

/**
 * Tách cookie từ header Set-Cookie thành { name: { value, attributes } }.
 */
function parseSetCookie(res) {
  const header = res.headers['set-cookie'] ?? [];
  return Object.fromEntries(
    header.map((line) => {
      const [pair, ...attributes] = line.split(';').map((part) => part.trim());
      const index = pair.indexOf('=');
      return [
        pair.slice(0, index),
        { value: pair.slice(index + 1), attributes: attributes.map((a) => a.toLowerCase()) },
      ];
    })
  );
}

module.exports = { bearer, loginAgent, parseSetCookie };
