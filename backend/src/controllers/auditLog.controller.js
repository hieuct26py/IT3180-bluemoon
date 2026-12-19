const { AuditLogService } = require('../services/auditLog.service');
const { sendSuccess } = require('../lib/response');

/**
 * Factory tạo AuditLogController với dependency injection cho AuditLogService.
 */
function createAuditLogController(auditLogService = new AuditLogService()) {
  const listAuditLogs = async (req, res, next) => {
    try {
      const { items, meta } = await auditLogService.listAuditLogs(req.query);
      return sendSuccess(res, items, 200, meta);
    } catch (error) {
      return next(error);
    }
  };

  return {
    listAuditLogs,
  };
}

const defaultController = createAuditLogController();

module.exports = {
  createAuditLogController,
  ...defaultController,
};
