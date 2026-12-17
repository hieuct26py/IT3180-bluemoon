/**
 * Interface (Abstract Base Class) cho Repository quản lý RefreshToken (Dual-Token SHA-256).
 */
class IRefreshTokenRepository {
  async create(_data) {
    throw new Error('IRefreshTokenRepository.create() must be implemented by subclass');
  }

  async findByTokenHash(_tokenHash) {
    throw new Error('IRefreshTokenRepository.findByTokenHash() must be implemented by subclass');
  }

  async revokeById(_id) {
    throw new Error('IRefreshTokenRepository.revokeById() must be implemented by subclass');
  }

  async revokeByTokenHash(_tokenHash) {
    throw new Error('IRefreshTokenRepository.revokeByTokenHash() must be implemented by subclass');
  }

  async revokeAllByUserId(_userId) {
    throw new Error('IRefreshTokenRepository.revokeAllByUserId() must be implemented by subclass');
  }

  async rotateToken(_params) {
    throw new Error('IRefreshTokenRepository.rotateToken() must be implemented by subclass');
  }

  async deleteExpired(_beforeDate) {
    throw new Error('IRefreshTokenRepository.deleteExpired() must be implemented by subclass');
  }
}

module.exports = { IRefreshTokenRepository };
