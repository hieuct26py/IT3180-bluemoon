const { IUserRepository } = require('../../../src/repositories/interfaces/IUserRepository');
const {
  IRefreshTokenRepository,
} = require('../../../src/repositories/interfaces/IRefreshTokenRepository');
const { IAuditLogRepository } = require('../../../src/repositories/interfaces/IAuditLogRepository');
const {
  PrismaUserRepository,
  USER_PUBLIC_SELECT,
} = require('../../../src/repositories/prisma/PrismaUserRepository');
const {
  PrismaRefreshTokenRepository,
} = require('../../../src/repositories/prisma/PrismaRefreshTokenRepository');
const {
  PrismaAuditLogRepository,
  AUDIT_LOG_SELECT,
} = require('../../../src/repositories/prisma/PrismaAuditLogRepository');

describe('Auth/User/Audit Repositories', () => {
  test('PrismaUserRepository filters findMany with search/role/status and revokes active tokens on Soft-Disable', async () => {
    const mockPrisma = {
      user: {
        findMany: jest.fn().mockResolvedValue([{ id: 'u-1', username: 'staff01' }]),
        count: jest.fn().mockResolvedValue(1),
        update: jest.fn().mockReturnValue('user-update-op'),
      },
      refreshToken: {
        updateMany: jest.fn().mockReturnValue('token-revoke-op'),
      },
      $transaction: jest.fn().mockResolvedValue([{ id: 'u-1', status: 'DISABLED' }, { count: 2 }]),
    };

    const repo = new PrismaUserRepository(mockPrisma);
    const listResult = await repo.findMany({
      page: 2,
      limit: 10,
      search: ' staff ',
      role: 'STAFF',
      status: 'ACTIVE',
    });

    expect(listResult).toEqual({ items: [{ id: 'u-1', username: 'staff01' }], total: 1 });
    expect(mockPrisma.user.findMany).toHaveBeenCalledWith({
      where: {
        role: 'STAFF',
        status: 'ACTIVE',
        OR: [
          { username: { contains: 'staff', mode: 'insensitive' } },
          { fullName: { contains: 'staff', mode: 'insensitive' } },
          { email: { contains: 'staff', mode: 'insensitive' } },
        ],
      },
      select: USER_PUBLIC_SELECT,
      orderBy: { createdAt: 'desc' },
      skip: 10,
      take: 10,
    });

    const disabledUser = await repo.updateStatusAndRevokeTokens('u-1', 'DISABLED');
    expect(disabledUser).toEqual({ id: 'u-1', status: 'DISABLED' });
    expect(mockPrisma.$transaction).toHaveBeenCalledWith(['user-update-op', 'token-revoke-op']);
    expect(mockPrisma.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { userId: 'u-1', isRevoked: false },
      data: { isRevoked: true },
    });
  });

  test('PrismaRefreshTokenRepository creates, rotates in a transaction, and revokes tokens by hash or userId', async () => {
    const expiresAt = new Date('2026-12-23T00:00:00.000Z');
    const mockPrisma = {
      refreshToken: {
        create: jest.fn().mockReturnValue('create-token-op'),
        update: jest.fn().mockReturnValue('revoke-old-op'),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      $transaction: jest
        .fn()
        .mockResolvedValue([{ id: 'old-id', isRevoked: true }, { id: 'new-id' }]),
    };

    const repo = new PrismaRefreshTokenRepository(mockPrisma);
    await repo.create({ userId: 'u-1', tokenHash: 'hash-a', expiresAt });
    expect(mockPrisma.refreshToken.create).toHaveBeenCalledWith({
      data: { userId: 'u-1', tokenHash: 'hash-a', expiresAt },
    });

    const rotated = await repo.rotateToken({
      oldTokenId: 'old-id',
      userId: 'u-1',
      newTokenHash: 'hash-b',
      newExpiresAt: expiresAt,
    });
    expect(rotated).toEqual({ id: 'new-id' });
    expect(mockPrisma.$transaction).toHaveBeenCalledWith(['revoke-old-op', 'create-token-op']);

    await repo.revokeByTokenHash('hash-b');
    expect(mockPrisma.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { tokenHash: 'hash-b', isRevoked: false },
      data: { isRevoked: true },
    });

    await repo.revokeAllByUserId('u-1');
    expect(mockPrisma.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { userId: 'u-1', isRevoked: false },
      data: { isRevoked: true },
    });
  });

  test('PrismaAuditLogRepository creates audit log and filters findMany by actorId, action, entityType and date range', async () => {
    const mockPrisma = {
      auditLog: {
        create: jest.fn().mockResolvedValue({ id: 'log-1' }),
        findMany: jest.fn().mockResolvedValue([{ id: 'log-1' }]),
        count: jest.fn().mockResolvedValue(1),
      },
    };

    const repo = new PrismaAuditLogRepository(mockPrisma);
    await repo.create({
      actorId: 'admin-1',
      action: 'ACCOUNT_CREATED',
      entityType: 'User',
      entityId: 42,
      detail: { username: 'staff01' },
    });

    expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
      data: {
        actorId: 'admin-1',
        action: 'ACCOUNT_CREATED',
        entityType: 'User',
        entityId: '42',
        detail: { username: 'staff01' },
      },
    });

    const from = '2026-12-01T00:00:00.000Z';
    const to = '2026-12-16T23:59:59.000Z';
    const result = await repo.findMany({
      page: 1,
      limit: 20,
      actorId: 'admin-1',
      action: 'ACCOUNT_CREATED',
      entityType: 'User',
      from,
      to,
    });

    expect(result).toEqual({ items: [{ id: 'log-1' }], total: 1 });
    expect(mockPrisma.auditLog.findMany).toHaveBeenCalledWith({
      where: {
        actorId: 'admin-1',
        action: 'ACCOUNT_CREATED',
        entityType: 'User',
        createdAt: {
          gte: new Date(from),
          lte: new Date(to),
        },
      },
      select: AUDIT_LOG_SELECT,
      orderBy: { createdAt: 'desc' },
      skip: 0,
      take: 20,
    });
  });

  test('Repository base interfaces throw unimplemented errors when methods are invoked directly', async () => {
    const userRepo = new IUserRepository();
    const tokenRepo = new IRefreshTokenRepository();
    const auditRepo = new IAuditLogRepository();

    await expect(userRepo.findById('u-1')).rejects.toThrow('must be implemented');
    await expect(tokenRepo.rotateToken({})).rejects.toThrow('must be implemented');
    await expect(auditRepo.findMany({})).rejects.toThrow('must be implemented');
  });
});
