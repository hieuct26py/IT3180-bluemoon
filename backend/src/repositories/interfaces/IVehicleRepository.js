/**
 * Interface (Abstract Base Class) cho Repository quản lý Phương tiện gửi xe (v2.0 - FR-21).
 */
class IVehicleRepository {
  async findMany(_filters) {
    throw new Error('IVehicleRepository.findMany() must be implemented by subclass');
  }

  async findById(_id) {
    throw new Error('IVehicleRepository.findById() must be implemented by subclass');
  }

  async findActiveByLicensePlate(_licensePlate, _excludeId) {
    throw new Error(
      'IVehicleRepository.findActiveByLicensePlate() must be implemented by subclass'
    );
  }

  async create(_data) {
    throw new Error('IVehicleRepository.create() must be implemented by subclass');
  }

  async update(_id, _data) {
    throw new Error('IVehicleRepository.update() must be implemented by subclass');
  }

  async softUnregister(_id, _unregisteredAt) {
    throw new Error('IVehicleRepository.softUnregister() must be implemented by subclass');
  }
}

module.exports = { IVehicleRepository };
