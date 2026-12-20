/**
 * Interface (Abstract Base Class) cho Repository quản lý Tạm trú/Tạm vắng & Xuất CQCN.
 */
class ITemporaryResidenceRepository {
  async findMany(_filters) {
    throw new Error('ITemporaryResidenceRepository.findMany() must be implemented by subclass');
  }

  async findById(_id) {
    throw new Error('ITemporaryResidenceRepository.findById() must be implemented by subclass');
  }

  async findActiveByResidentId(_residentId) {
    throw new Error(
      'ITemporaryResidenceRepository.findActiveByResidentId() must be implemented by subclass'
    );
  }

  async createWithResidentSync(_payload) {
    throw new Error(
      'ITemporaryResidenceRepository.createWithResidentSync() must be implemented by subclass'
    );
  }

  async updateWithResidentSync(_id, _data, _residentSync) {
    throw new Error(
      'ITemporaryResidenceRepository.updateWithResidentSync() must be implemented by subclass'
    );
  }

  async findAuthorityExportData(_filters) {
    throw new Error(
      'ITemporaryResidenceRepository.findAuthorityExportData() must be implemented by subclass'
    );
  }
}

module.exports = { ITemporaryResidenceRepository };
