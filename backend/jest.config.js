/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.test.js'],
  // Integration Test cần PostgreSQL, chạy riêng bằng npm run test:it
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/tests/integration/'],
  clearMocks: true,
  collectCoverageFrom: ['src/**/*.js', '!src/server.js'],
  coverageDirectory: 'coverage',
};
