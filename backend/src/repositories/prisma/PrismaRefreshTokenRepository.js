const { PrismaService } = require('../../lib/prisma');
const { IRefreshTokenRepository } = require('../interfaces/IRefreshTokenRepository');

/**
 * Prisma implementation cho IRefreshTokenRepository (Dual-Token SHA-256).
 */
class PrismaRefreshTokenRepository extends IRefreshTokenRepository {
  constructor(prismaClient = PrismaService.getInstance()) {
    super();
    this.prisma = prismaClient;
  }

  async create({ userId, tokenHash, expiresAt }) {
    return this.prisma.refreshToken.create({
      data: {
        userId,
        tokenHash,
        expiresAt,
      },
    });
  }

  async findByTokenHash(tokenHash) {
    return this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });
  }

  async revokeById(id) {
    return this.prisma.refreshToken.update({
      where: { id },
      data: { isRevoked: true },
    });
  }

  async revokeByTokenHash(tokenHash) {
    return this.prisma.refreshToken.updateMany({
      where: { tokenHash, isRevoked: false },
      data: { isRevoked: true },
    });
  }

  async revokeAllByUserId(userId) {
    return this.prisma.refreshToken.updateMany({
      where: { userId, isRevoked: false },
      data: { isRevoked: true },
    });
  }

  async rotateToken({ oldTokenId, userId, newTokenHash, newExpiresAt }) {
    const [, createdToken] = await this.prisma.$transaction([
      this.prisma.refreshToken.update({
        where: { id: oldTokenId },
        data: { isRevoked: true },
      }),
      this.prisma.refreshToken.create({
        data: {
          userId,
          tokenHash: newTokenHash,
          expiresAt: newExpiresAt,
        },
      }),
    ]);

    return createdToken;
  }

  async deleteExpired(beforeDate = new Date()) {
    return this.prisma.refreshToken.deleteMany({
      where: {
        expiresAt: { lt: beforeDate },
      },
    });
  }
}

module.exports = { PrismaRefreshTokenRepository };
