const { PrismaService } = require('../../lib/prisma');
const { IAuditLogRepository } = require('../interfaces/IAuditLogRepository');

const AUDIT_LOG_SELECT = Object.freeze({
  id: true,
  action: true,
  entityType: true,
  entityId: true,
  detail: true,
  createdAt: true,
  actor: {
    select: {
      id: true,
      username: true,
      fullName: true,
    },
  },
});

/**
 * Prisma implementation cho IAuditLogRepository.
 */
class PrismaAuditLogRepository extends IAuditLogRepository {
  constructor(prismaClient = PrismaService.getInstance()) {
    super();
    this.prisma = prismaClient;
  }

  async create({ actorId = null, action, entityType, entityId = null, detail = null }) {
    return this.prisma.auditLog.create({
      data: {
        actorId,
        action,
        entityType,
        entityId: entityId != null ? String(entityId) : null,
        detail,
      },
    });
  }

  async findMany({ page = 1, limit = 20, actorId, action, entityType, from, to } = {}) {
    const where = {};
    if (actorId) {
      where.actorId = actorId;
    }
    if (action) {
      where.action = action;
    }
    if (entityType) {
      where.entityType = entityType;
    }
    if (from || to) {
      where.createdAt = {
        ...(from ? { gte: new Date(from) } : {}),
        ...(to ? { lte: new Date(to) } : {}),
      };
    }

    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        select: AUDIT_LOG_SELECT,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return { items, total };
  }
}

module.exports = { PrismaAuditLogRepository, AUDIT_LOG_SELECT };
