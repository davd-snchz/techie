// `npm run lab:check`: a lab of its own, on free ports and with a pretend Google, tried by scripts and removed.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { compose, freePort } from './compose.ts';

const project = `techie-lab-check-${process.pid}`;
const [app, mail, database, google] = [await freePort(), await freePort(), await freePort(), await freePort()].map(String);
const settings = {
  APP_PORT: app,
  MAIL_PORT: mail,
  DB_PORT: database,
  FAKE_GOOGLE_PORT: google,
  PUBLIC_URL: `http://localhost:${app}`,
  AUTH_SECRET: randomBytes(32).toString('base64url'),
  GOOGLE_CLIENT_ID: 'pretend-client',
  GOOGLE_CLIENT_SECRET: 'pretend-secret',
  FAKE_GOOGLE_URL: `http://localhost:${google}`,
  FAKE_GOOGLE_INTERNAL_URL: 'http://fake-google:4000',
};

let status = compose(project, settings, '--profile', 'fake', 'up', '--build', '--detach', '--wait').status;
if (status === 0) {
  const tests = ['lab/sign-in.test.ts', 'lab/google.test.ts', 'lab/mcp.test.ts', 'lab/claude-code.test.ts'];
  status = spawnSync(process.execPath, ['--test', '--test-reporter=spec', ...tests], {
    stdio: 'inherit',
    env: { ...process.env, ...settings },
  }).status;
}
compose(project, settings, '--profile', 'fake', 'down', '--volumes', '--rmi', 'local');
process.exit(status ?? 1);
