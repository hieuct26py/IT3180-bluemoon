const bcrypt = require('bcryptjs');
const { UserService } = require('../../../src/services/user.service');
const { DOMAIN_EVENTS } = require('../../../src/events/eventTypes');

function createMockDeps() {
  const userRepository = {
    findById: jest.fn(),
    findByUsername: jest.fn(),
    findByEmail: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    updateStatusAndRevokeTokens: jest.fn(),
  };

  const eventBus = {
    publish: jest.fn().mockResolvedValue([]),
  };

  return {
    userRepository,
    eventBus,
    service: new UserService({ userRepository, eventBus }),
  };
}

describe('UserService', () => {
  const baseUser = {
    id: '11111111-1111-4111-8111-111111111111',
    username: 'staff01',
    fullName: 'Nhân Viên Cũ',
    email: 'staff01@bluemoon.local',
    phone: '0900000003',
    role: 'STAFF',
    status: 'ACTIVE',
    passwordHash: '$2a$10$secretHashShouldNeverBeReturned',
    createdAt: new Date('2026-12-15T08:00:00.000Z'),
    updatedAt: new Date('2026-12-15T08:00:00.000Z'),
  };

  test('updateOwnProfile chuẩn hóa email lowercase, cập nhật hồ sơ và bỏ qua role/status', async () => {
    const { userRepository, service } = createMockDeps();
    userRepository.findById.mockResolvedValue(baseUser);
    userRepository.findByEmail.mockResolvedValue(null);
    userRepository.update.mockResolvedValue({
      ...baseUser,
      fullName: 'Nhân Viên Mới',
      email: 'new.staff@bluemoon.local',
      phone: '0912345678',
    });

    const result = await service.updateOwnProfile(baseUser.id, {
      fullName: '  Nhân Viên Mới  ',
      email: '  NEW.STAFF@BLUEMOON.LOCAL ',
      phone: ' 0912345678 ',
      role: 'ADMIN',
      status: 'DISABLED',
    });

    expect(userRepository.update).toHaveBeenCalledWith(baseUser.id, {
      fullName: 'Nhân Viên Mới',
      email: 'new.staff@bluemoon.local',
      phone: '0912345678',
    });
    expect(result).not.toHaveProperty('passwordHash');
    expect(result.role).toBe('STAFF');
    expect(result.email).toBe('new.staff@bluemoon.local');
  });

  test('updateOwnProfile ném 409 DUPLICATE_ENTRY khi email đã thuộc về tài khoản khác', async () => {
    const { userRepository, service } = createMockDeps();
    userRepository.findById.mockResolvedValue(baseUser);
    userRepository.findByEmail.mockResolvedValue({
      id: '22222222-2222-4222-8222-222222222222',
      email: 'taken@bluemoon.local',
    });

    await expect(
      service.updateOwnProfile(baseUser.id, { email: 'taken@bluemoon.local' })
    ).rejects.toMatchObject({
      statusCode: 409,
      code: 'DUPLICATE_ENTRY',
    });
    expect(userRepository.update).not.toHaveBeenCalled();
  });

  test('listUsers trả về danh sách public users và metadata phân trang chuẩn OpenAPI', async () => {
    const { userRepository, service } = createMockDeps();
    userRepository.findMany.mockResolvedValue({
      items: [baseUser],
      total: 25,
    });

    const result = await service.listUsers({
      page: 2,
      limit: 10,
      search: '  staff  ',
      role: 'STAFF',
      status: 'ACTIVE',
    });

    expect(userRepository.findMany).toHaveBeenCalledWith({
      page: 2,
      limit: 10,
      search: 'staff',
      role: 'STAFF',
      status: 'ACTIVE',
    });
    expect(result.items).toHaveLength(1);
    expect(result.items[0]).not.toHaveProperty('passwordHash');
    expect(result.meta).toEqual({
      total: 25,
      page: 2,
      limit: 10,
      totalPages: 3,
    });
  });

  test('createUser hash mật khẩu, phát ACCOUNT_CREATED và chặn trùng username', async () => {
    const { userRepository, eventBus, service } = createMockDeps();
    const actorId = '99999999-9999-4999-8999-999999999999';

    userRepository.findByUsername.mockResolvedValueOnce(null);
    userRepository.findByEmail.mockResolvedValueOnce(null);
    userRepository.create.mockImplementation(async (data) => ({
      id: '33333333-3333-4333-8333-333333333333',
      ...data,
      createdAt: new Date(),
      updatedAt: new Date(),
    }));

    const created = await service.createUser(actorId, {
      username: 'accountant02',
      password: 'Password@123',
      fullName: 'Kế Toán Mới',
      email: 'Acc02@bluemoon.local',
      phone: '0901112223',
      role: 'ACCOUNTANT',
    });

    const createPayload = userRepository.create.mock.calls[0][0];
    expect(createPayload.passwordHash).not.toBe('Password@123');
    expect(await bcrypt.compare('Password@123', createPayload.passwordHash)).toBe(true);
    expect(createPayload.status).toBe('ACTIVE');
    expect(created).not.toHaveProperty('passwordHash');
    expect(eventBus.publish).toHaveBeenCalledWith(
      DOMAIN_EVENTS.ACCOUNT_CREATED,
      'User',
      expect.objectContaining({
        username: 'accountant02',
        role: 'ACCOUNTANT',
        status: 'ACTIVE',
      }),
      { entityId: created.id, actorUserId: actorId }
    );

    userRepository.findByUsername.mockResolvedValueOnce(baseUser);
    await expect(
      service.createUser(actorId, {
        username: 'staff01',
        password: 'Password@123',
        fullName: 'Trùng Username',
        role: 'STAFF',
      })
    ).rejects.toMatchObject({
      statusCode: 409,
      code: 'DUPLICATE_ENTRY',
    });
  });

  test('updateUserRole chặn tự đổi vai trò chính mình và phát ACCOUNT_ROLE_UPDATED cho user khác', async () => {
    const { userRepository, eventBus, service } = createMockDeps();
    const actorId = '99999999-9999-4999-8999-999999999999';

    await expect(service.updateUserRole(actorId, actorId, 'STAFF')).rejects.toMatchObject({
      statusCode: 409,
      code: 'CONFLICT',
    });

    userRepository.findById.mockResolvedValue(baseUser);
    userRepository.update.mockResolvedValue({ ...baseUser, role: 'ACCOUNTANT' });

    const updated = await service.updateUserRole(actorId, baseUser.id, 'ACCOUNTANT');

    expect(updated.role).toBe('ACCOUNTANT');
    expect(eventBus.publish).toHaveBeenCalledWith(
      DOMAIN_EVENTS.ACCOUNT_ROLE_UPDATED,
      'User',
      {
        username: baseUser.username,
        previousRole: 'STAFF',
        newRole: 'ACCOUNTANT',
      },
      { entityId: baseUser.id, actorUserId: actorId }
    );
  });

  test('updateUserStatus chặn tự khóa chính mình và thu hồi phiên qua Soft-Disable khi DISABLED', async () => {
    const { userRepository, eventBus, service } = createMockDeps();
    const actorId = '99999999-9999-4999-8999-999999999999';

    await expect(service.updateUserStatus(actorId, actorId, 'DISABLED')).rejects.toMatchObject({
      statusCode: 409,
      code: 'CONFLICT',
    });

    userRepository.findById.mockResolvedValue(baseUser);
    userRepository.updateStatusAndRevokeTokens.mockResolvedValue({
      ...baseUser,
      status: 'DISABLED',
    });

    const updated = await service.updateUserStatus(actorId, baseUser.id, 'DISABLED');

    expect(userRepository.updateStatusAndRevokeTokens).toHaveBeenCalledWith(
      baseUser.id,
      'DISABLED'
    );
    expect(updated.status).toBe('DISABLED');
    expect(eventBus.publish).toHaveBeenCalledWith(
      DOMAIN_EVENTS.ACCOUNT_STATUS_CHANGED,
      'User',
      {
        username: baseUser.username,
        previousStatus: 'ACTIVE',
        newStatus: 'DISABLED',
        revokedSessions: true,
      },
      { entityId: baseUser.id, actorUserId: actorId }
    );
  });
});
