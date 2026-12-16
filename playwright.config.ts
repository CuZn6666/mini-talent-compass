import { defineConfig } from '@playwright/test';

const api = 'http://127.0.0.1:4010';
const web = 'http://127.0.0.1:5175';

export default defineConfig({
  testDir: './test',
  testMatch: '**/*.spec.ts',
  workers: 1,
  use: {
    baseURL: web,
    browserName: 'chromium',
    channel: process.env.PLAYWRIGHT_CHROME_CHANNEL,
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'npm run dev:api -- --in-memory --port 4010',
      url: api + '/odata/v4/talent/Students/$count',
      reuseExistingServer: false,
    },
    {
      command: 'npm run dev:web -- --host 127.0.0.1 --port 5175 --strictPort --bypass-lock',
      env: { CAP_URL: api },
      url: web,
      reuseExistingServer: false,
    },
  ],
});
