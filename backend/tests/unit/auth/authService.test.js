const bcrypt = require('bcryptjs');
const { AuthService, INVALID_CREDENTIALS_MESSAGE } = require('../../../src/services/auth.service');
const {
  hashTokenSha256,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
} = require('../../../src/lib/token');
const { DOMAIN_EVENTS } = require('../../../src/events/eventTypes');

describe('AuthService', () => {
  const originalEnv = { ...process.env };
  const passwordHash = bcrypt.hashSync('Password@123', 4);

  const makeUser = (overrides = {}) => ({
    id: '11111111-1111-4111-8111-111111111111',
    username: 'admin',
    fullName: 'Quản trị viên',
    email: 'admin@bluemoon.local',
    phone: '0900000001',
    role: 'ADMIN',
    status: 'ACTIVE',
    passwordHash,
    passwordChangedAt: null,
    createdAt: new Date('2026-12-15T00:00:00.000Z'),
    updatedAt: new Date('2026-12-15T00:00:00.000Z'),
    ...overrides,
  });

  const makeDeps = () => ({
    userRepository: {
      findById: jest.fn(),
      findByUsername: jest.fn(),
      updatePasswordAndRevokeTokens: jest.fn(),
    },
    refreshTokenRepository: {
      create: jest.fn(),
      findByTokenHash: jest.fn(),
      revokeById: jest.fn(),
      revokeByTokenHash: jest.fn(),
      revokeAllByUserId: jest.fn(),
      rotateToken: jest.fn(),
    },
    eventBus: {
      publish: jest.fn().mockResolvedValue({}),
    },
  });

  beforeEach(() => {
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-32-characters-min';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-32-characters-min';
    process.env.JWT_ACCESS_EXPIRES_IN = '15m';
    process.env.JWT_REFRESH_EXPIRES_IN = '7d';
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    jest.clearAllMocks();
  });

  test('1. login authenticates active user, hides passwordHash, and stores SHA-256 refresh token', async () => {
    const deps = makeDeps();
    const user = makeUser();
    deps.userRepository.findByUsername.mockResolvedValue(user);
    deps.refreshTokenRepository.create.mockResolvedValue({ id: 'rt-1' });

    const service = new AuthService(deps);
    const result = await service.login({ username: ' admin ', password: 'Password@123' });

    expect(deps.userRepository.findByUsername).toHaveBeenCalledWith('admin');
    expect(result.user).not.toHaveProperty('passwordHash');
    expect(result.user.username).toBe('admin');
    expect(verifyAccessToken(result.accessToken).sub).toBe(user.id);
    expect(verifyRefreshToken(result.refreshToken).sub).toBe(user.id);

    expect(deps.refreshTokenRepository.create).toHaveBeenCalledWith({
      userId: user.id,
      tokenHash: hashTokenSha256(result.refreshToken),
      expiresAt: expect.any(Date),
    });
  });

  test('2. login uniformly rejects unknown user, wrong password, and DISABLED user with 401 INVALID_CREDENTIALS', async () => {
    const deps = makeDeps();
    const service = new AuthService(deps);
    const compareSpy = jest.spyOn(bcrypt, 'compare');

    const expectedError = {
      statusCode: 401,
      code: 'INVALID_CREDENTIALS',
      message: INVALID_CREDENTIALS_MESSAGE,
      details: undefined,
    };

    deps.userRepository.findByUsername.mockResolvedValueOnce(null);
    await expect(
      service.login({ username: 'ghost', password: 'Password@123' })
    ).rejects.toMatchObject(expectedError);
    expect(compareSpy).toHaveBeenCalledTimes(1);

    deps.userRepository.findByUsername.mockResolvedValueOnce(makeUser());
    await expect(
      service.login({ username: 'admin', password: 'WrongPassword' })
    ).rejects.toMatchObject(expectedError);
    expect(compareSpy).toHaveBeenCalledTimes(2);

    deps.userRepository.findByUsername.mockResolvedValueOnce(makeUser({ status: 'DISABLED' }));
    await expect(
      service.login({ username: 'admin', password: 'Password@123' })
    ).rejects.toMatchObject(expectedError);
    expect(compareSpy).toHaveBeenCalledTimes(3);

    compareSpy.mockRestore();
    expect(deps.refreshTokenRepository.create).not.toHaveBeenCalled();
  });

  test('3. refresh rotates valid refresh token atomically and returns new Dual Tokens', async () => {
    const deps = makeDeps();
    const user = makeUser();
    const oldRefreshToken = signRefreshToken(user);
    deps.refreshTokenRepository.findByTokenHash.mockResolvedValue({
      id: 'old-rt-id',
      userId: user.id,
      tokenHash: hashTokenSha256(oldRefreshToken),
      isRevoked: false,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      user,
    });
    deps.refreshTokenRepository.rotateToken.mockResolvedValue({ id: 'new-rt-id' });

    const service = new AuthService(deps);
    const result = await service.refresh(oldRefreshToken);

    expect(result.user.id).toBe(user.id);
    expect(result.user).not.toHaveProperty('passwordHash');
    expect(result.refreshToken).not.toBe(oldRefreshToken);
    expect(deps.refreshTokenRepository.rotateToken).toHaveBeenCalledWith({
      oldTokenId: 'old-rt-id',
      userId: user.id,
      newTokenHash: hashTokenSha256(result.refreshToken),
      newExpiresAt: expect.any(Date),
    });
  });

  test('4. refresh detects reuse of revoked token and revokes all sessions for the user', async () => {
    const deps = makeDeps();
    const user = makeUser();
    const reusedToken = signRefreshToken(user);
    deps.refreshTokenRepository.findByTokenHash.mockResolvedValue({
      id: 'revoked-rt-id',
      userId: user.id,
      isRevoked: true,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      user,
    });

    const service = new AuthService(deps);

    await expect(service.refresh(reusedToken)).rejects.toMatchObject({
      statusCode: 401,
      code: 'INVALID_TOKEN',
    });
    expect(deps.refreshTokenRepository.revokeAllByUserId).toHaveBeenCalledWith(user.id);
    expect(deps.refreshTokenRepository.rotateToken).not.toHaveBeenCalled();
  });

  test('5. refresh rejects missing/invalid JWT and DISABLED user while revoking sessions', async () => {
    const deps = makeDeps();
    const service = new AuthService(deps);

    await expect(service.refresh(undefined)).rejects.toMatchObject({
      statusCode: 401,
      code: 'UNAUTHORIZED',
    });

    await expect(service.refresh('not-a-valid-jwt')).rejects.toMatchObject({
      statusCode: 401,
      code: 'INVALID_TOKEN',
    });

    const disabledUser = makeUser({ status: 'DISABLED' });
    const token = signRefreshToken(disabledUser);
    deps.refreshTokenRepository.findByTokenHash.mockResolvedValue({
      id: 'rt-disabled',
      userId: disabledUser.id,
      isRevoked: false,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      user: disabledUser,
    });

    await expect(service.refresh(token)).rejects.toMatchObject({
      statusCode: 401,
      code: 'ACCOUNT_DISABLED',
    });
    expect(deps.refreshTokenRepository.revokeAllByUserId).toHaveBeenCalledWith(disabledUser.id);
  });

  test('6. logout revokes SHA-256 hash when cookie exists and succeeds idempotently when empty', async () => {
    const deps = makeDeps();
    const service = new AuthService(deps);

    const emptyRes = await service.logout(undefined);
    expect(emptyRes).toEqual({ loggedOut: true });
    expect(deps.refreshTokenRepository.revokeByTokenHash).not.toHaveBeenCalled();

    const rawToken = 'sample-refresh-token';
    const res = await service.logout(rawToken);
    expect(res).toEqual({ loggedOut: true });
    expect(deps.refreshTokenRepository.revokeByTokenHash).toHaveBeenCalledWith(
      hashTokenSha256(rawToken)
    );
  });

  test('7. changePassword rejects wrong current password (400 INVALID_CURRENT_PASSWORD) and identical new password', async () => {
    const deps = makeDeps();
    const user = makeUser();
    deps.userRepository.findById.mockResolvedValue(user);

    const service = new AuthService(deps);

    await expect(
      service.changePassword(user.id, {
        currentPassword: 'WrongPassword',
        newPassword: 'NewPassword@123',
      })
    ).rejects.toMatchObject({
      statusCode: 400,
      code: 'INVALID_CURRENT_PASSWORD',
    });

    await expect(
      service.changePassword(user.id, {
        currentPassword: 'Password@123',
        newPassword: 'Password@123',
      })
    ).rejects.toMatchObject({
      statusCode: 400,
      code: 'VALIDATION_ERROR',
    });

    expect(deps.userRepository.updatePasswordAndRevokeTokens).not.toHaveBeenCalled();
  });

  test('8. changePassword updates passwordHash + passwordChangedAt, revokes tokens, and emits PASSWORD_CHANGED', async () => {
    const deps = makeDeps();
    const user = makeUser();
    deps.userRepository.findById.mockResolvedValue(user);
    deps.userRepository.updatePasswordAndRevokeTokens.mockResolvedValue(user);

    const service = new AuthService(deps);
    const result = await service.changePassword(user.id, {
      currentPassword: 'Password@123',
      newPassword: 'NewPassword@456',
    });

    expect(result).toEqual({ passwordChanged: true });
    expect(deps.userRepository.updatePasswordAndRevokeTokens).toHaveBeenCalledWith(
      user.id,
      expect.any(String),
      expect.any(Date)
    );

    const savedHash = deps.userRepository.updatePasswordAndRevokeTokens.mock.calls[0][1];
    expect(await bcrypt.compare('NewPassword@456', savedHash)).toBe(true);

    expect(deps.eventBus.publish).toHaveBeenCalledWith(
      DOMAIN_EVENTS.PASSWORD_CHANGED,
      'User',
      { username: user.username },
      { entityId: user.id, actorUserId: user.id }
    );
  });
});
