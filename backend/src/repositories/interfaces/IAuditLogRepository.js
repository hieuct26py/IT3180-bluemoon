/**
 * Interface (Abstract Base Class) cho Repository quản lý nhật ký kiểm toán (AuditLog).
 */
class IAuditLogRepository {
  async create(_data) {
    throw new Error('IAuditLogRepository.create() must be implemented by subclass');
  }

  async findMany(_filters) {
    throw new Error('IAuditLogRepository.findMany() must be implemented by subclass');
  }
}

module.exports = { IAuditLogRepository };
