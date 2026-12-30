import { fork } from 'node:child_process';
import { createServer } from 'node:net';
import { testDatabaseUrl } from './database';

/**
 * The same Techie, over the same data and for the same sessions, with a clock of its own that the test can move. The
 * one that all the tests share is stopped. `settings` are variables that it has and the shared one does not.
 */
export async function startWithOwnClock(now: string, settings: Record<string, string> = {}) {
  const port = await freePort();
  const url = `http://localhost:${port}`;
  const app = fork('src/server.ts', ['--hostname', '127.0.0.1'], {
    execArgv: ['--import', './tests/browser/own-clock-inside.ts'],
    env: {
      ...process.env,
      PORT: String(port),
      TECHIE_NOW: now,
      DATABASE_URL: testDatabaseUrl(),
      AUTH_SECRET: 'only-for-the-browser-tests-and-long-enough',
      PUBLIC_URL: url,
      // It sends none.
      SMTP_URL: 'smtp://localhost:9',
      MAIL_FROM: 'Techie <techie@example.com>',
      ALERT_EMAIL: 'david@example.com',
      CONTROLLER_NAME: 'David',
      CONTACT_EMAIL: 'privacy@example.com',
      ...settings,
    },
  });
  const stop = () =>
    new Promise<void>((resolve) => {
      if (app.exitCode !== null) return resolve();
      app.once('exit', () => resolve());
      app.kill('SIGTERM');
    });
  const isReady = async () => (await fetch(`${url}/health`).catch(() => null))?.ok;
  for (let tries = 0; !(await isReady()); tries++) {
    if (tries > 100 || app.exitCode !== null) {
      await stop();
      throw new Error('Techie with its own clock does not start');
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  return {
    url,
    setClock: (moment: string) => new Promise<void>((resolve) => {
      app.once('message', () => resolve());
      app.send(moment);
    }),
    stop,
  };
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer().once('error', reject);
    server.listen(0, () => {
      const address = server.address();
      server.close(() => (address && typeof address === 'object' ? resolve(address.port) : reject(new Error('No port'))));
    });
  });
}
