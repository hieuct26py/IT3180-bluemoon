const { prisma, PrismaService } = require('../../../src/lib/prisma');
const { clearAllTables } = require('../../../prisma/resetSeed');
const { seedDatabase } = require('../../../prisma/seed');

/**
 * Xóa sạch 15 bảng rồi nạp lại seed v2.0, dùng trong beforeAll/beforeEach của từng file test.
 * Tắt log của seed để kết quả test dễ đọc.
 */
async function resetDatabase() {
  const originalLog = console.log;
  console.log = () => {};
  try {
    await clearAllTables(prisma);
    await seedDatabase(prisma);
  } finally {
    console.log = originalLog;
  }
}

async function disconnectDatabase() {
  await PrismaService.disconnect();
}

module.exports = { prisma, resetDatabase, disconnectDatabase };
