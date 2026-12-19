/**
 * Interface (Abstract Base Class) cho Repository quản lý Nhân khẩu & Biến động cư trú.
 */
class IResidentRepository {
  async findMany(_filters) {
    throw new Error('IResidentRepository.findMany() must be implemented by subclass');
  }

  async findById(_id) {
    throw new Error('IResidentRepository.findById() must be implemented by subclass');
  }

  async findByCccd(_cccd) {
    throw new Error('IResidentRepository.findByCccd() must be implemented by subclass');
  }

  async createWithHistory(_payload) {
    throw new Error('IResidentRepository.createWithHistory() must be implemented by subclass');
  }

  async updateWithHistory(_id, _updateData, _historyData) {
    throw new Error('IResidentRepository.updateWithHistory() must be implemented by subclass');
  }

  async softDeleteWithHistory(_id, _historyData) {
    throw new Error('IResidentRepository.softDeleteWithHistory() must be implemented by subclass');
  }

  async findHistories(_filters) {
    throw new Error('IResidentRepository.findHistories() must be implemented by subclass');
  }
}

module.exports = { IResidentRepository };
