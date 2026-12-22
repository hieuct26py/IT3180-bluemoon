/**
 * Interface (Abstract Base Class) cho Repository quản lý Hóa đơn & Chi tiết hóa đơn (Invoice / InvoiceItem).
 */
class IInvoiceRepository {
  async findMany(_filters) {
    throw new Error('IInvoiceRepository.findMany() must be implemented by subclass');
  }

  async findById(_id) {
    throw new Error('IInvoiceRepository.findById() must be implemented by subclass');
  }

  async findExistingHouseholdIdsByPeriod(_billingPeriodId) {
    throw new Error(
      'IInvoiceRepository.findExistingHouseholdIdsByPeriod() must be implemented by subclass'
    );
  }

  async findActiveHouseholdsWithApartment() {
    throw new Error(
      'IInvoiceRepository.findActiveHouseholdsWithApartment() must be implemented by subclass'
    );
  }

  async createInvoicesWithItemsTransaction(_invoicePayloads) {
    throw new Error(
      'IInvoiceRepository.createInvoicesWithItemsTransaction() must be implemented by subclass'
    );
  }

  async findActiveHouseholdsWithVehicles() {
    throw new Error(
      'IInvoiceRepository.findActiveHouseholdsWithVehicles() must be implemented by subclass'
    );
  }

  async upsertInvoiceItemsByCategoryTransaction(_billingPeriod, _entries, _category) {
    throw new Error(
      'IInvoiceRepository.upsertInvoiceItemsByCategoryTransaction() must be implemented by subclass'
    );
  }
}

module.exports = { IInvoiceRepository };
