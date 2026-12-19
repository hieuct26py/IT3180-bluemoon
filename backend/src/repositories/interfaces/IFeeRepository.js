/**
 * Interface (Abstract Base Class) cho Repository quản lý Danh mục Khoản thu (FeeType).
 */
class IFeeRepository {
  async findMany(_filters) {
    throw new Error('IFeeRepository.findMany() must be implemented by subclass');
  }

  async findById(_id) {
    throw new Error('IFeeRepository.findById() must be implemented by subclass');
  }

  async findByCode(_code) {
    throw new Error('IFeeRepository.findByCode() must be implemented by subclass');
  }

  async findActiveByCategory(_category) {
    throw new Error('IFeeRepository.findActiveByCategory() must be implemented by subclass');
  }

  async findByIds(_ids) {
    throw new Error('IFeeRepository.findByIds() must be implemented by subclass');
  }

  async create(_data) {
    throw new Error('IFeeRepository.create() must be implemented by subclass');
  }

  async update(_id, _data) {
    throw new Error('IFeeRepository.update() must be implemented by subclass');
  }

  async softDelete(_id) {
    throw new Error('IFeeRepository.softDelete() must be implemented by subclass');
  }
}

module.exports = { IFeeRepository };
