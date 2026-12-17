/**
 * Interface (Abstract Base Class) cho Repository quản lý tài khoản BQT (User).
 * Tách biệt tầng nghiệp vụ khỏi Prisma ORM để dễ kiểm thử và bảo trì.
 */
class IUserRepository {
  async findById(_id, _options) {
    throw new Error('IUserRepository.findById() must be implemented by subclass');
  }

  async findByUsername(_username) {
    throw new Error('IUserRepository.findByUsername() must be implemented by subclass');
  }

  async findByEmail(_email) {
    throw new Error('IUserRepository.findByEmail() must be implemented by subclass');
  }

  async findMany(_filters) {
    throw new Error('IUserRepository.findMany() must be implemented by subclass');
  }

  async create(_data) {
    throw new Error('IUserRepository.create() must be implemented by subclass');
  }

  async update(_id, _data) {
    throw new Error('IUserRepository.update() must be implemented by subclass');
  }

  async updatePasswordAndRevokeTokens(_userId, _passwordHash, _passwordChangedAt) {
    throw new Error(
      'IUserRepository.updatePasswordAndRevokeTokens() must be implemented by subclass'
    );
  }

  async updateStatusAndRevokeTokens(_userId, _status) {
    throw new Error(
      'IUserRepository.updateStatusAndRevokeTokens() must be implemented by subclass'
    );
  }
}

module.exports = { IUserRepository };
