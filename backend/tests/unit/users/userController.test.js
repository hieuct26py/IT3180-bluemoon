const { createUserController } = require('../../../src/controllers/user.controller');

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

describe('UserController', () => {
  const actorId = '99999999-9999-4999-8999-999999999999';
  const targetId = '11111111-1111-4111-8111-111111111111';

  test('updateOwnProfile gọi service với req.user.sub và trả 200 { user }', async () => {
    const updatedUser = { id: actorId, username: 'admin', fullName: 'Quản Trị Mới' };
    const userService = {
      updateOwnProfile: jest.fn().mockResolvedValue(updatedUser),
    };
    const controller = createUserController(userService);
    const req = { user: { sub: actorId }, body: { fullName: 'Quản Trị Mới' } };
    const res = createMockRes();
    const next = jest.fn();

    await controller.updateOwnProfile(req, res, next);

    expect(userService.updateOwnProfile).toHaveBeenCalledWith(actorId, req.body);
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({
      success: true,
      data: { user: updatedUser },
      meta: null,
      error: null,
    });
    expect(next).not.toHaveBeenCalled();
  });

  test('listUsers trả về 200 với mảng users và metadata phân trang', async () => {
    const items = [{ id: targetId, username: 'staff01' }];
    const meta = { total: 1, page: 1, limit: 20, totalPages: 1 };
    const userService = {
      listUsers: jest.fn().mockResolvedValue({ items, meta }),
    };
    const controller = createUserController(userService);
    const req = { query: { page: 1, limit: 20, role: 'STAFF' } };
    const res = createMockRes();
    const next = jest.fn();

    await controller.listUsers(req, res, next);

    expect(userService.listUsers).toHaveBeenCalledWith(req.query);
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({
      success: true,
      data: items,
      meta,
      error: null,
    });
  });

  test('createUser gọi service với req.user.sub và trả 201 { user }', async () => {
    const createdUser = { id: targetId, username: 'staff02', role: 'STAFF', status: 'ACTIVE' };
    const userService = {
      createUser: jest.fn().mockResolvedValue(createdUser),
    };
    const controller = createUserController(userService);
    const req = {
      user: { sub: actorId },
      body: { username: 'staff02', password: 'Password@123', fullName: 'NV 2', role: 'STAFF' },
    };
    const res = createMockRes();
    const next = jest.fn();

    await controller.createUser(req, res, next);

    expect(userService.createUser).toHaveBeenCalledWith(actorId, req.body);
    expect(res.statusCode).toBe(201);
    expect(res.body).toEqual({
      success: true,
      data: { user: createdUser },
      meta: null,
      error: null,
    });
  });

  test('updateUserRole & updateUserStatus gọi đúng tham số và chuyển lỗi sang next(error)', async () => {
    const serviceError = new Error('CONFLICT');
    const userService = {
      updateUserRole: jest.fn().mockResolvedValue({ id: targetId, role: 'ACCOUNTANT' }),
      updateUserStatus: jest.fn().mockRejectedValue(serviceError),
    };
    const controller = createUserController(userService);

    const roleReq = {
      user: { sub: actorId },
      params: { id: targetId },
      body: { role: 'ACCOUNTANT' },
    };
    const roleRes = createMockRes();
    const roleNext = jest.fn();

    await controller.updateUserRole(roleReq, roleRes, roleNext);
    expect(userService.updateUserRole).toHaveBeenCalledWith(actorId, targetId, 'ACCOUNTANT');
    expect(roleRes.statusCode).toBe(200);
    expect(roleRes.body.data).toEqual({ user: { id: targetId, role: 'ACCOUNTANT' } });

    const statusReq = {
      user: { sub: actorId },
      params: { id: targetId },
      body: { status: 'DISABLED' },
    };
    const statusRes = createMockRes();
    const statusNext = jest.fn();

    await controller.updateUserStatus(statusReq, statusRes, statusNext);
    expect(userService.updateUserStatus).toHaveBeenCalledWith(actorId, targetId, 'DISABLED');
    expect(statusNext).toHaveBeenCalledWith(serviceError);
  });
});
