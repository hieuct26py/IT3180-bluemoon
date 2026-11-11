const { prisma } = require('../../lib/prisma');

class AuditLogObserver {
  supports() {
    return true;
  }

  async handle(event) {
    await prisma.auditLog.create({
      data: {
        userId: event.actorUserId ?? null,
        action: event.type,
        entityType: event.entityType,
        entityId: event.entityId ?? null,
        details: event.payload,
      },
    });
  }
}

module.exports = { AuditLogObserver };
