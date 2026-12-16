const { PrismaService } = require('../../lib/prisma');
const { IUserRepository } = require('../interfaces/IUserRepository');

const USER_PUBLIC_SELECT = Object.freeze({
  id: true,
  username: true,
  fullName: true,
  email: true,
  phone: true,
  role: true,
  status: true,
  createdAt: true,
  updatedAt: true,
});

/**
 * Prisma implementation cho IUserRepository.
 */
class PrismaUserRepository extends IUserRepository {
  constructor(prismaClient = PrismaService.getInstance()) {
    super();
    this.prisma = prismaClient;
  }

  async findById(id, options = {}) {
    return this.prisma.user.findUnique({
      where: { id },
      ...(options.select ? { select: options.select } : {}),
    });
  }

  async findByUsername(username) {
    return this.prisma.user.findUnique({
      where: { username },
    });
  }

  async findByEmail(email) {
    return this.prisma.user.findUnique({
      where: { email },
    });
  }

  async findMany({ page = 1, limit = 20, search, role, status } = {}) {
    const where = {};
    if (role) {
      where.role = role;
    }
    if (status) {
      where.status = status;
    }
    if (search && String(search).trim()) {
      const keyword = String(search).trim();
      where.OR = [
        { username: { contains: keyword, mode: 'insensitive' } },
        { fullName: { contains: keyword, mode: 'insensitive' } },
        { email: { contains: keyword, mode: 'insensitive' } },
      ];
    }

    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: USER_PUBLIC_SELECT,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.user.count({ where }),
    ]);

    return { items, total };
  }

  async create(data) {
    return this.prisma.user.create({
      data,
      select: USER_PUBLIC_SELECT,
    });
  }

  async update(id, data) {
    return this.prisma.user.update({
      where: { id },
      data,
      select: USER_PUBLIC_SELECT,
    });
  }

  async updatePasswordAndRevokeTokens(userId, passwordHash, passwordChangedAt = new Date()) {
    const [updatedUser] = await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { passwordHash, passwordChangedAt },
        select: USER_PUBLIC_SELECT,
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId, isRevoked: false },
        data: { isRevoked: true },
      }),
    ]);

    return updatedUser;
  }

  async updateStatusAndRevokeTokens(userId, status) {
    if (status === 'DISABLED') {
      const [updatedUser] = await this.prisma.$transaction([
        this.prisma.user.update({
          where: { id: userId },
          data: { status },
          select: USER_PUBLIC_SELECT,
        }),
        this.prisma.refreshToken.updateMany({
          where: { userId, isRevoked: false },
          data: { isRevoked: true },
        }),
      ]);

      return updatedUser;
    }

    return this.prisma.user.update({
      where: { id: userId },
      data: { status },
      select: USER_PUBLIC_SELECT,
    });
  }
}

module.exports = { PrismaUserRepository, USER_PUBLIC_SELECT };
