const bcrypt = require('bcryptjs');
const {
  REFRESH_TOKEN_MAX_AGE_MS,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  hashTokenSha256,
} = require('../lib/token');
const {
  PrismaUserRepository,
  USER_PUBLIC_SELECT,
} = require('../repositories/prisma/PrismaUserRepository');
const {
  PrismaRefreshTokenRepository,
} = require('../repositories/prisma/PrismaRefreshTokenRepository');
const { DomainEventBus } = require('../events/DomainEventBus');
const { DOMAIN_EVENTS } = require('../events/eventTypes');
const { AppError } = require('../middlewares/errorHandler');

const BCRYPT_SALT_ROUNDS = 10;
const DUMMY_HASH = bcrypt.hashSync('bluemoon_dummy_password_for_timing_guard', BCRYPT_SALT_ROUNDS);
const INVALID_CREDENTIALS_MESSAGE = 'Sai tên đăng nhập hoặc mật khẩu';

function createInvalidCredentialsError() {
  return new AppError(401, 'INVALID_CREDENTIALS', INVALID_CREDENTIALS_MESSAGE);
}

/**
 * Chuẩn hóa dữ liệu User công khai theo OpenAPI v1 (tuyệt đối không trả passwordHash).
 */
function toPublicUser(user) {
  if (!user) {
    return null;
  }

  return {
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    email: user.email ?? null,
    phone: user.phone ?? null,
    role: user.role,
    status: user.status,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

/**
 * Service xử lý nghiệp vụ Xác thực Dual-Token, Token Rotation, Soft-Disable và Đổi mật khẩu.
 */
class AuthService {
  constructor({
    userRepository = new PrismaUserRepository(),
    refreshTokenRepository = new PrismaRefreshTokenRepository(),
    eventBus = DomainEventBus.getInstance(),
  } = {}) {
    this.userRepository = userRepository;
    this.refreshTokenRepository = refreshTokenRepository;
    this.eventBus = eventBus;
  }

  async login({ username, password }) {
    const normalizedUsername = String(username || '').trim();
    const candidatePassword = String(password || '');
    const user = await this.userRepository.findByUsername(normalizedUsername);

    // Luôn chạy bcrypt.compare (kể cả khi user không tồn tại) để cân bằng thời gian xử lý,
    // chống username enumeration qua timing side-channel.
    const passwordHashToVerify = user?.passwordHash || DUMMY_HASH;
    const isPasswordValid = await bcrypt.compare(candidatePassword, passwordHashToVerify);

    if (!user || !isPasswordValid || user.status !== 'ACTIVE') {
      throw createInvalidCredentialsError();
    }

    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user);

    await this.refreshTokenRepository.create({
      userId: user.id,
      tokenHash: hashTokenSha256(refreshToken),
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_MAX_AGE_MS),
    });

    return {
      user: toPublicUser(user),
      accessToken,
      refreshToken,
    };
  }

  async refresh(rawRefreshToken) {
    if (!rawRefreshToken || typeof rawRefreshToken !== 'string') {
      throw new AppError(401, 'UNAUTHORIZED', 'Không tìm thấy phiên đăng nhập trong Cookie');
    }

    let decoded;
    try {
      decoded = verifyRefreshToken(rawRefreshToken);
    } catch (err) {
      if (err.name === 'TokenExpiredError' || err.name === 'JsonWebTokenError') {
        throw new AppError(401, 'INVALID_TOKEN', 'Phiên đăng nhập đã hết hạn hoặc không hợp lệ');
      }
      throw err;
    }

    const tokenHash = hashTokenSha256(rawRefreshToken);
    const storedToken = await this.refreshTokenRepository.findByTokenHash(tokenHash);

    if (!storedToken) {
      throw new AppError(401, 'INVALID_TOKEN', 'Phiên đăng nhập không hợp lệ hoặc đã bị thu hồi');
    }

    // Phát hiện dùng lại Refresh Token đã thu hồi -> thu hồi toàn bộ phiên của user
    if (storedToken.isRevoked) {
      await this.refreshTokenRepository.revokeAllByUserId(storedToken.userId);
      throw new AppError(
        401,
        'INVALID_TOKEN',
        'Phát hiện sử dụng lại phiên đã thu hồi, vui lòng đăng nhập lại'
      );
    }

    if (storedToken.expiresAt && new Date(storedToken.expiresAt).getTime() <= Date.now()) {
      await this.refreshTokenRepository.revokeById(storedToken.id);
      throw new AppError(401, 'INVALID_TOKEN', 'Phiên đăng nhập đã hết hạn');
    }

    if (!storedToken.user || storedToken.user.status !== 'ACTIVE') {
      await this.refreshTokenRepository.revokeAllByUserId(storedToken.userId);
      throw new AppError(401, 'ACCOUNT_DISABLED', 'Tài khoản của bạn đã bị vô hiệu hóa');
    }

    if (storedToken.user.passwordChangedAt) {
      const changedAtMs = new Date(storedToken.user.passwordChangedAt).getTime();
      const issuedAtMs = typeof decoded?.iat === 'number' ? decoded.iat * 1000 : 0;
      if (issuedAtMs < changedAtMs) {
        await this.refreshTokenRepository.revokeById(storedToken.id);
        throw new AppError(
          401,
          'INVALID_TOKEN',
          'Mật khẩu đã được thay đổi, vui lòng đăng nhập lại'
        );
      }
    }

    const newAccessToken = signAccessToken(storedToken.user);
    const newRefreshToken = signRefreshToken(storedToken.user);

    await this.refreshTokenRepository.rotateToken({
      oldTokenId: storedToken.id,
      userId: storedToken.user.id,
      newTokenHash: hashTokenSha256(newRefreshToken),
      newExpiresAt: new Date(Date.now() + REFRESH_TOKEN_MAX_AGE_MS),
    });

    return {
      user: toPublicUser(storedToken.user),
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
    };
  }

  async logout(rawRefreshToken) {
    if (rawRefreshToken && typeof rawRefreshToken === 'string') {
      const tokenHash = hashTokenSha256(rawRefreshToken);
      await this.refreshTokenRepository.revokeByTokenHash(tokenHash);
    }

    return { loggedOut: true };
  }

  async getCurrentUser(userId) {
    const user = await this.userRepository.findById(userId, {
      select: USER_PUBLIC_SELECT,
    });

    if (!user || user.status !== 'ACTIVE') {
      throw new AppError(401, 'ACCOUNT_DISABLED', 'Tài khoản không tồn tại hoặc đã bị vô hiệu hóa');
    }

    return toPublicUser(user);
  }

  async changePassword(userId, { currentPassword, newPassword }) {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new AppError(404, 'NOT_FOUND', 'Người dùng không tồn tại');
    }

    if (user.status !== 'ACTIVE') {
      throw new AppError(401, 'ACCOUNT_DISABLED', 'Tài khoản của bạn đã bị vô hiệu hóa');
    }

    const isPasswordValid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isPasswordValid) {
      throw new AppError(400, 'INVALID_CURRENT_PASSWORD', 'Mật khẩu hiện tại không đúng');
    }

    if (newPassword === currentPassword) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Mật khẩu mới phải khác mật khẩu hiện tại');
    }

    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_SALT_ROUNDS);
    await this.userRepository.updatePasswordAndRevokeTokens(user.id, passwordHash, new Date());

    await this.eventBus.publish(
      DOMAIN_EVENTS.PASSWORD_CHANGED,
      'User',
      { username: user.username },
      { entityId: user.id, actorUserId: user.id }
    );

    return { passwordChanged: true };
  }
}

module.exports = { AuthService, toPublicUser, INVALID_CREDENTIALS_MESSAGE };
