import { createServer } from 'node:net';
import { defineConfig, devices } from '@playwright/test';

// Free ports each time, so several worktrees can run at once. The workers inherit them.
const port = (process.env.BROWSER_TEST_PORT ??= String(await freePort()));
const mailPort = (process.env.MAIL_TEST_PORT ??= String(await freePort()));
const postgresPort = (process.env.POSTGRES_TEST_PORT ??= String(await freePort()));
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: 'tests/browser',
  globalSetup: './tests/browser/first-visit.ts',
  testMatch: '**/*.spec.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: { baseURL, trace: 'retain-on-failure' },
  // No test reaches the real Google, not even by mistake: `pretendGoogle` answers before the network.
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: {
          args: ['--host-resolver-rules=MAP *.google.com ~NOTFOUND'],
          // Chromium orders the parts of a date field by the language of the computer, not by `locale`. Here, day first.
          env: { ...process.env, LANGUAGE: 'en_GB' },
        },
      },
    },
  ],
  webServer: {
    command: 'node tests/browser/serve.ts',
    url: `${baseURL}/health`,
    env: { PORT: port, MAIL_TEST_PORT: mailPort, POSTGRES_TEST_PORT: postgresPort },
    timeout: 60_000,
    stdout: 'pipe',
    gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
  },
});

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer().once('error', reject);
    server.listen(0, () => {
      const address = server.address();
      server.close(() => (address && typeof address === 'object' ? resolve(address.port) : reject(new Error('No port'))));
    });
  });
}
