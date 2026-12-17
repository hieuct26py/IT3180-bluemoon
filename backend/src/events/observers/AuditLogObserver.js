const { prisma } = require('../../lib/prisma');

/**
 * Observer ghi nhật ký kiểm toán vào bảng audit_logs (khớp schema 15 bảng: actorId, detail).
 */
class AuditLogObserver {
  constructor(prismaClient = prisma) {
    this.prisma = prismaClient;
  }

  supports() {
    return true;
  }

  async handle(event) {
    await this.prisma.auditLog.create({
      data: {
        actorId: event.actorUserId ?? event.actorId ?? null,
        action: event.type,
        entityType: event.entityType,
        entityId: event.entityId != null ? String(event.entityId) : null,
        detail: event.payload ?? null,
      },
    });
  }
}

module.exports = { AuditLogObserver };
