/**
 * E2E BlueMoon: 4 luồng liên phân hệ trong mục 3.4 tests/TEST_PLAN.md.
 * Mặc định tự chạy backend (cổng 4000, CSDL bluemoon_test) và frontend Vite (cổng 5173).
 * Đặt E2E_BASE_URL để chạy trên bản deploy, khi đó không khởi động server cục bộ.
 */
const path = require('node:path');
const { defineConfig, devices } = require('@playwright/test');
const { BACKEND_DIR, loadTestEnv } = require('./support/env.cjs');

const deployedUrl = process.env.E2E_BASE_URL;
const baseURL = deployedUrl || 'http://localhost:5173';

function localServers() {
  const env = loadTestEnv();
  return [
    {
      command: 'node src/server.js',
      cwd: BACKEND_DIR,
      url: 'http://localhost:4000/api/health',
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        ...env,
        NODE_ENV: 'development',
        PORT: '4000',
        FRONTEND_URL: 'http://localhost:5173',
        // E2E gọi nhiều API trong vài phút, nới giới hạn chung để không bị 429 giữa luồng.
        RATE_LIMIT_MAX: '5000',
      },
    },
    {
      command: 'npm run dev -- --port 5173 --strictPort',
      cwd: path.resolve(BACKEND_DIR, '../frontend'),
      url: 'http://localhost:5173',
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ];
}

module.exports = defineConfig({
  testDir: './specs',
  outputDir: './test-results',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 10_000 },
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['json', { outputFile: 'playwright-report/results.json' }],
  ],
  use: {
    baseURL,
    locale: 'vi-VN',
    timezoneId: 'Asia/Ho_Chi_Minh',
    viewport: { width: 1440, height: 900 },
    acceptDownloads: true,
    screenshot: 'on',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: deployedUrl ? undefined : localServers(),
});
