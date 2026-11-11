const { PrismaClient } = require('@prisma/client');

/**
 * Singleton pattern for PrismaClient connection pool.
 */
class PrismaService {
  static instance = null;

  static getInstance() {
    if (!PrismaService.instance) {
      PrismaService.instance = new PrismaClient({
        log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
      });
    }
    return PrismaService.instance;
  }

  static async disconnect() {
    if (PrismaService.instance) {
      await PrismaService.instance.$disconnect();
      PrismaService.instance = null;
    }
  }
}

module.exports = {
  PrismaService,
  prisma: PrismaService.getInstance(),
};
