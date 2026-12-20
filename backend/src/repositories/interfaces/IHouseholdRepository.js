/**
 * Interface (Abstract Base Class) cho Repository quản lý Hộ khẩu (Household).
 */
class IHouseholdRepository {
  async findMany(_filters) {
    throw new Error('IHouseholdRepository.findMany() must be implemented by subclass');
  }

  async findById(_id, _options) {
    throw new Error('IHouseholdRepository.findById() must be implemented by subclass');
  }

  async findByCode(_householdCode) {
    throw new Error('IHouseholdRepository.findByCode() must be implemented by subclass');
  }

  async createWithApartmentSync(_payload) {
    throw new Error(
      'IHouseholdRepository.createWithApartmentSync() must be implemented by subclass'
    );
  }

  async updateWithApartmentSync(_id, _payload, _previousHousehold) {
    throw new Error(
      'IHouseholdRepository.updateWithApartmentSync() must be implemented by subclass'
    );
  }

  async splitHouseholdTransaction(_payload) {
    throw new Error(
      'IHouseholdRepository.splitHouseholdTransaction() must be implemented by subclass'
    );
  }

  async changeHeadTransaction(_payload) {
    throw new Error('IHouseholdRepository.changeHeadTransaction() must be implemented by subclass');
  }
}

module.exports = { IHouseholdRepository };
