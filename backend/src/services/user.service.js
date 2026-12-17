const bcrypt = require('bcryptjs');
const {
  PrismaUserRepository,
  USER_PUBLIC_SELECT,
} = require('../repositories/prisma/PrismaUserRepository');
const { DomainEventBus } = require('../events/DomainEventBus');
const { DOMAIN_EVENTS } = require('../events/eventTypes');
const { AppError } = require('../middlewares/errorHandler');
const { toPublicUser } = require('./auth.service');
const {
  DEFAULT_PAGE,
  DEFAULT_LIMIT,
  MAX_LIMIT,
  buildPaginationMeta,
} = require('../lib/pagination');

const BCRYPT_SALT_ROUNDS = 10;
const USER_ROLES = Object.freeze(['ADMIN', 'ACCOUNTANT', 'STAFF']);
const USER_STATUSES = Object.freeze(['ACTIVE', 'DISABLED']);

/**
 * Service quản lý tài khoản BQT (ADMIN) và hồ sơ cá nhân (/api/users/*).
 * Áp dụng Soft-Disable (thu hồi toàn bộ RefreshToken trong transaction) và ghi vết AuditLog qua DomainEventBus.
 */
class UserService {
  constructor({
    userRepository = new PrismaUserRepository(),
    eventBus = DomainEventBus.getInstance(),
  } = {}) {
    this.userRepository = userRepository;
    this.eventBus = eventBus;
  }

  async updateOwnProfile(userId, payload = {}) {
    const existingUser = await this.userRepository.findById(userId, {
      select: USER_PUBLIC_SELECT,
    });
    if (!existingUser) {
      throw new AppError(404, 'NOT_FOUND', 'Người dùng không tồn tại');
    }

    // Chỉ cho phép cập nhật các trường hồ sơ cá nhân, chống leo thang đặc quyền (role/status)
    const updateData = {};

    if (payload.fullName !== undefined) {
      const normalizedFullName = String(payload.fullName).trim();
      if (!normalizedFullName) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Họ tên không được để trống');
      }
      updateData.fullName = normalizedFullName;
    }

    if (payload.email !== undefined) {
      if (payload.email === null || String(payload.email).trim() === '') {
        updateData.email = null;
      } else {
        updateData.email = String(payload.email).trim().toLowerCase();
      }
    }

    if (payload.phone !== undefined) {
      if (payload.phone === null || String(payload.phone).trim() === '') {
        updateData.phone = null;
      } else {
        updateData.phone = String(payload.phone).trim();
      }
    }

    if (Object.keys(updateData).length === 0) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Vui lòng cung cấp ít nhất một trường hợp lệ để cập nhật'
      );
    }

    if (updateData.email) {
      const duplicatedEmailUser = await this.userRepository.findByEmail(updateData.email);
      if (duplicatedEmailUser && duplicatedEmailUser.id !== userId) {
        throw new AppError(409, 'DUPLICATE_ENTRY', "Dữ liệu 'email' đã tồn tại trong hệ thống.");
      }
    }

    const updatedUser = await this.userRepository.update(userId, updateData);
    return toPublicUser(updatedUser);
  }

  async listUsers({ page = DEFAULT_PAGE, limit = DEFAULT_LIMIT, search, role, status } = {}) {
    const safePage = Math.max(1, Number(page) || DEFAULT_PAGE);
    const safeLimit = Math.min(Math.max(1, Number(limit) || DEFAULT_LIMIT), MAX_LIMIT);
    const normalizedSearch = search && String(search).trim() ? String(search).trim() : undefined;

    const { items, total } = await this.userRepository.findMany({
      page: safePage,
      limit: safeLimit,
      search: normalizedSearch,
      role,
      status,
    });

    return {
      items: items.map(toPublicUser),
      meta: buildPaginationMeta(total, safePage, safeLimit),
    };
  }

  async createUser(actorUserId, { username, password, fullName, email, phone, role }) {
    const normalizedUsername = String(username).trim();
    const normalizedFullName = String(fullName).trim();
    const normalizedEmail =
      email !== undefined && email !== null && String(email).trim() !== ''
        ? String(email).trim().toLowerCase()
        : null;
    const normalizedPhone =
      phone !== undefined && phone !== null && String(phone).trim() !== ''
        ? String(phone).trim()
        : null;

    const existingByUsername = await this.userRepository.findByUsername(normalizedUsername);
    if (existingByUsername) {
      throw new AppError(409, 'DUPLICATE_ENTRY', "Dữ liệu 'username' đã tồn tại trong hệ thống.");
    }

    if (normalizedEmail) {
      const existingByEmail = await this.userRepository.findByEmail(normalizedEmail);
      if (existingByEmail) {
        throw new AppError(409, 'DUPLICATE_ENTRY', "Dữ liệu 'email' đã tồn tại trong hệ thống.");
      }
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
    const createdUser = await this.userRepository.create({
      username: normalizedUsername,
      passwordHash,
      fullName: normalizedFullName,
      email: normalizedEmail,
      phone: normalizedPhone,
      role,
      status: 'ACTIVE',
    });

    await this.eventBus.publish(
      DOMAIN_EVENTS.ACCOUNT_CREATED,
      'User',
      {
        username: createdUser.username,
        fullName: createdUser.fullName,
        role: createdUser.role,
        status: createdUser.status,
      },
      { entityId: createdUser.id, actorUserId }
    );

    return toPublicUser(createdUser);
  }

  async updateUserRole(actorUserId, targetUserId, role) {
    if (actorUserId === targetUserId) {
      throw new AppError(409, 'CONFLICT', 'Không thể thay đổi vai trò của chính tài khoản bạn');
    }

    const targetUser = await this.userRepository.findById(targetUserId, {
      select: USER_PUBLIC_SELECT,
    });
    if (!targetUser) {
      throw new AppError(404, 'NOT_FOUND', 'Người dùng không tồn tại');
    }

    if (targetUser.role === role) {
      return toPublicUser(targetUser);
    }

    const updatedUser = await this.userRepository.update(targetUserId, { role });

    await this.eventBus.publish(
      DOMAIN_EVENTS.ACCOUNT_ROLE_UPDATED,
      'User',
      {
        username: targetUser.username,
        previousRole: targetUser.role,
        newRole: role,
      },
      { entityId: targetUser.id, actorUserId }
    );

    return toPublicUser(updatedUser);
  }

  async updateUserStatus(actorUserId, targetUserId, status) {
    if (actorUserId === targetUserId) {
      throw new AppError(409, 'CONFLICT', 'Không thể thay đổi trạng thái của chính tài khoản bạn');
    }

    const targetUser = await this.userRepository.findById(targetUserId, {
      select: USER_PUBLIC_SELECT,
    });
    if (!targetUser) {
      throw new AppError(404, 'NOT_FOUND', 'Người dùng không tồn tại');
    }

    const updatedUser = await this.userRepository.updateStatusAndRevokeTokens(targetUserId, status);

    if (targetUser.status !== status) {
      await this.eventBus.publish(
        DOMAIN_EVENTS.ACCOUNT_STATUS_CHANGED,
        'User',
        {
          username: targetUser.username,
          previousStatus: targetUser.status,
          newStatus: status,
          revokedSessions: status === 'DISABLED',
        },
        { entityId: targetUser.id, actorUserId }
      );
    }

    return toPublicUser(updatedUser);
  }
}

module.exports = { UserService, USER_ROLES, USER_STATUSES };
