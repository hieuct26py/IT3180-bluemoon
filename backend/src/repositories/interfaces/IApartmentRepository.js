/**
 * Interface (Abstract Base Class) cho Repository quản lý Căn hộ (Apartment).
 */
class IApartmentRepository {
  async findMany(_filters) {
    throw new Error('IApartmentRepository.findMany() must be implemented by subclass');
  }

  async findById(_id) {
    throw new Error('IApartmentRepository.findById() must be implemented by subclass');
  }

  async findByCode(_code) {
    throw new Error('IApartmentRepository.findByCode() must be implemented by subclass');
  }

  async create(_data) {
    throw new Error('IApartmentRepository.create() must be implemented by subclass');
  }

  async update(_id, _data) {
    throw new Error('IApartmentRepository.update() must be implemented by subclass');
  }
}

module.exports = { IApartmentRepository };
