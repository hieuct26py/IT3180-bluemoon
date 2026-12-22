/**
 * IT-AUD: Tra cứu nhật ký kiểm toán (US-11, chỉ ADMIN).
 * Dữ liệu nhật ký sinh ra qua chính các API quản lý tài khoản ở beforeAll.
 */
const request = require('supertest');
const { createApp } = require('../../src/app');
const { prisma, resetDatabase, disconnectDatabase } = require('./helpers/db');
const { seedUsersByRole } = require('./helpers/fixtures');
const { bearer } = require('./helpers/auth');
const { expectContract } = require('./helpers/contract');

const app = createApp();
let users;
let createdUserId;
let startedAt;

beforeAll(async () => {
  await resetDatabase();
  await prisma.auditLog.deleteMany();
  users = await seedUsersByRole();
  startedAt = new Date();

  const admin = bearer(users.ADMIN);
  const created = await request(app).post('/api/users').set(admin).send({
    username: 'staff.audit',
    password: 'BlueMoon@2026',
    fullName: 'Nhân Viên Kiểm Toán',
    role: 'STAFF',
  });
  createdUserId = created.body.data.user.id;
  await request(app)
    .patch(`/api/users/${createdUserId}/role`)
    .set(admin)
    .send({ role: 'ACCOUNTANT' });
  await request(app)
    .patch(`/api/users/${createdUserId}/status`)
    .set(admin)
    .send({ status: 'DISABLED' });
});

afterAll(async () => {
  await disconnectDatabase();
});

const list = (query = '') => request(app).get(`/api/audit-logs${query}`).set(bearer(users.ADMIN));

describe('Phân quyền GET /api/audit-logs', () => {
  test.each(['ACCOUNTANT', 'STAFF'])('IT-AUD-RBAC %s bị chặn 403', async (role) => {
    const res = await request(app).get('/api/audit-logs').set(bearer(users[role]));

    expect(res.status).toBe(403);
    expectContract(res, 'get', '/audit-logs');
  });

  test('IT-AUD-RBAC chưa đăng nhập trả 401', async () => {
    const res = await request(app).get('/api/audit-logs');

    expect(res.status).toBe(401);
    expectContract(res, 'get', '/audit-logs');
  });
});

describe('GET /api/audit-logs', () => {
  test('IT-AUD-01 trả nhật ký mới nhất trước, kèm người thực hiện', async () => {
    const res = await list();

    expect(res.status).toBe(200);
    expectContract(res, 'get', '/audit-logs');
    expect(res.body.meta).toEqual({ total: 3, page: 1, limit: 20, totalPages: 1 });
    expect(res.body.data.map((log) => log.action)).toEqual([
      'ACCOUNT_STATUS_CHANGED',
      'ACCOUNT_ROLE_UPDATED',
      'ACCOUNT_CREATED',
    ]);
    expect(res.body.data[0]).toMatchObject({
      entityType: 'User',
      entityId: createdUserId,
      actor: { id: users.ADMIN.id, username: 'admin' },
    });
  });

  test('IT-AUD-02 lọc theo action, entityType và actorId', async () => {
    const byAction = await list('?action=ACCOUNT_CREATED');
    expect(byAction.body.data).toHaveLength(1);
    expect(byAction.body.data[0].detail).toMatchObject({ username: 'staff.audit', role: 'STAFF' });

    const byEntity = await list('?entityType=Payment');
    expect(byEntity.body.data).toEqual([]);

    const byActor = await list(`?actorId=${users.STAFF.id}`);
    expect(byActor.body.meta.total).toBe(0);

    const byAdmin = await list(`?actorId=${users.ADMIN.id}`);
    expect(byAdmin.body.meta.total).toBe(3);
  });

  test('IT-AUD-03 lọc theo khoảng thời gian', async () => {
    const inside = await list(`?from=${startedAt.toISOString()}`);
    expect(inside.body.meta.total).toBe(3);

    const before = await list(`?to=${new Date(startedAt.getTime() - 60_000).toISOString()}`);
    expect(before.body.meta.total).toBe(0);
  });

  test('IT-AUD-04 phân trang limit=1 trả 3 trang', async () => {
    const res = await list('?page=2&limit=1');

    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].action).toBe('ACCOUNT_ROLE_UPDATED');
    expect(res.body.meta).toEqual({ total: 3, page: 2, limit: 1, totalPages: 3 });
  });

  test.each([
    ['from sai định dạng', '?from=hom-qua'],
    ['to trước from', '?from=2026-12-20&to=2026-12-01'],
    ['actorId không phải UUID', '?actorId=admin'],
    ['limit vượt 100', '?limit=500'],
  ])('IT-AUD-05 %s trả 400 VALIDATION_ERROR', async (_label, query) => {
    const res = await list(query);

    expect(res.status).toBe(400);
    expectContract(res, 'get', '/audit-logs');
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('IT-AUD-06 không có API sửa hay xóa nhật ký', async () => {
    const admin = bearer(users.ADMIN);
    const [log] = (await list()).body.data;

    const patch = await request(app).patch(`/api/audit-logs/${log.id}`).set(admin).send({});
    const remove = await request(app).delete(`/api/audit-logs/${log.id}`).set(admin);

    expect(patch.status).toBe(404);
    expect(remove.status).toBe(404);
    expect(await prisma.auditLog.count()).toBe(3);
  });
});
