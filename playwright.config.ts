import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:5199',
    trace: 'retain-on-failure',
    testIdAttribute: 'data-test',
  },
  webServer: [
    {
      // 每次运行都重新生成确定性的 E2E 数据，不依赖本地开发数据
      command: 'node scripts/e2e-prepare.mjs && node backend/dist/index.js',
      url: 'http://localhost:8787/api/health',
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        PORT: '8787',
        DATA_FILE: './.e2e-data/tasks.json',
        SEED_SIZE: '0',
        SEED: '777',
        DEV_FAIL_RATE: '0',
      },
    },
    {
      command: 'npm run dev -w @devtask/frontend -- --port 5199 --strictPort',
      url: 'http://localhost:5199',
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
})
