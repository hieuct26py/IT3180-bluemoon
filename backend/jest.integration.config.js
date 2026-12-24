/**
 * Cấu hình Jest cho Integration Test, chạy với PostgreSQL thật (bluemoon_test).
 * Chạy: npm run test:it (đọc biến môi trường từ backend/.env.test).
 */
/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/tests/integration'],
  testMatch: ['**/*.test.js'],
  globalSetup: '<rootDir>/tests/integration/setup/globalSetup.js',
  setupFiles: ['<rootDir>/tests/integration/setup/setupEnv.js'],
  testTimeout: 30000,
  clearMocks: true,
};
