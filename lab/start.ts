// `npm run lab` starts the lab and `npm run lab:stop` removes it with its data. See LAB.md.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { compose, freePort } from './compose.ts';

const project = 'techie-lab';
const file = '.env.lab';
if (!existsSync(file)) {
  const secret = randomBytes(32).toString('base64url');
  const example = readFileSync('.env.lab.example', 'utf8');
  writeFileSync(file, example.replace(/^AUTH_SECRET=$/m, `AUTH_SECRET=${secret}`), { mode: 0o600 });
}

const settings = parseEnv(readFileSync(file, 'utf8'));
const url = (settings.PUBLIC_URL || `http://localhost:${settings.APP_PORT}`).replace(/\/+$/, '');
settings.PUBLIC_URL = url;

if (process.argv[2] === 'stop') process.exit(compose(project, settings, 'down', '--volumes').status ?? 1);

const running = spawnSync('docker', ['compose', '-p', project, 'ps', '-q'], { encoding: 'utf8' }).stdout.trim();
for (const name of running ? [] : ['APP_PORT', 'MAIL_PORT', 'DB_PORT']) {
  if (await freePort(Number(settings[name]))) continue;
  console.error(`Port ${settings[name]} is taken. Change ${name} in ${file}.`);
  process.exit(1);
}

const { status } = compose(project, settings, 'up', '--build', '--detach', '--wait');
if (status === 0) {
  console.log(`
Lab:                  http://localhost:${settings.APP_PORT}/lab/sign-in
Public address:       ${url}
Emails:               http://localhost:${settings.MAIL_PORT}
Address for the AI:   ${url}/mcp
Google redirect URI:  ${url}/api/auth/callback/google
Google button:        ${settings.GOOGLE_CLIENT_ID ? 'on' : 'off, GOOGLE_CLIENT_ID is empty'}
Stop and forget it:   npm run lab:stop`);
}
process.exit(status ?? 1);
