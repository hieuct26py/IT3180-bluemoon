/**
 * Interface (Abstract Base Class) cho Repository quản lý bảng kê thu hộ Điện-Nước-Internet (UtilityBill).
 */
class IUtilityBillRepository {
  async findApartmentsByCodes(_codes) {
    throw new Error(
      'IUtilityBillRepository.findApartmentsByCodes() must be implemented by subclass'
    );
  }

  async findByPeriod(_billingPeriodId) {
    throw new Error('IUtilityBillRepository.findByPeriod() must be implemented by subclass');
  }

  async findExistingKeysByPeriod(_billingPeriodId) {
    throw new Error(
      'IUtilityBillRepository.findExistingKeysByPeriod() must be implemented by subclass'
    );
  }

  async commitUtilityBillsTransaction(_billingPeriod, _records, _feeTypesByCode) {
    throw new Error(
      'IUtilityBillRepository.commitUtilityBillsTransaction() must be implemented by subclass'
    );
  }
}

module.exports = { IUtilityBillRepository };
