/**
 * Interface (Abstract Base Class) cho Repository quản lý Kỳ thu phí (BillingPeriod).
 */
class IBillingPeriodRepository {
  async findMany(_filters) {
    throw new Error('IBillingPeriodRepository.findMany() must be implemented by subclass');
  }

  async findById(_id) {
    throw new Error('IBillingPeriodRepository.findById() must be implemented by subclass');
  }

  async findByYearMonth(_year, _month) {
    throw new Error('IBillingPeriodRepository.findByYearMonth() must be implemented by subclass');
  }

  async findByCode(_code) {
    throw new Error('IBillingPeriodRepository.findByCode() must be implemented by subclass');
  }

  async create(_data) {
    throw new Error('IBillingPeriodRepository.create() must be implemented by subclass');
  }

  async updateStatus(_id, _status) {
    throw new Error('IBillingPeriodRepository.updateStatus() must be implemented by subclass');
  }
}

module.exports = { IBillingPeriodRepository };
