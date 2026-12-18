/**
 * Interface (Abstract Base Class) cho Repository quản lý Phiếu thu (Payment).
 */
class IPaymentRepository {
  async findMany(_filters) {
    throw new Error('IPaymentRepository.findMany() must be implemented by subclass');
  }

  async findById(_id) {
    throw new Error('IPaymentRepository.findById() must be implemented by subclass');
  }

  async findByIdempotencyKey(_idempotencyKey) {
    throw new Error('IPaymentRepository.findByIdempotencyKey() must be implemented by subclass');
  }

  async findByHouseholdId(_householdId, _filters) {
    throw new Error('IPaymentRepository.findByHouseholdId() must be implemented by subclass');
  }

  async createPayment(_data) {
    throw new Error('IPaymentRepository.createPayment() must be implemented by subclass');
  }

  async voidPayment(_id, _voidReason, _voidedAt) {
    throw new Error('IPaymentRepository.voidPayment() must be implemented by subclass');
  }

  async runInTransaction(_callback) {
    throw new Error('IPaymentRepository.runInTransaction() must be implemented by subclass');
  }
}

module.exports = { IPaymentRepository };
