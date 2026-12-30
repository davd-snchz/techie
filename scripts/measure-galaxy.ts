// Builds Techie with the page that measures the Galaxy, and serves it to the phones of the same network: see README.md.
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { networkInterfaces } from 'node:os';

const port = process.env.PORT ?? '3230';
const env = {
  ...process.env,
  TECHIE_MEASURE: 'yes',
  PORT: port,
  PUBLIC_URL: `http://localhost:${port}`,
  AUTH_SECRET: randomBytes(32).toString('hex'),
  // Nobody has a session here, so nothing is ever asked of it.
  DATABASE_URL: 'postgres://nobody@127.0.0.1:1/none',
};

const built = spawnSync('npx', ['next', 'build'], { stdio: 'inherit', env });
if (built.status !== 0) process.exit(built.status ?? 1);

const served = spawn(process.execPath, ['src/server.ts', '--hostname', '0.0.0.0'], { stdio: 'inherit', env });
served.once('exit', (code) => process.exit(code ?? 0));
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => served.kill(signal));

// Those of Docker and the like are only for this computer.
const isOfTheNetwork = (name: string) => /^(wl|en|eth)/.test(name);
const addresses = Object.entries(networkInterfaces()).flatMap(([name, all]) => (isOfTheNetwork(name) ? all!.filter(({ family }) => family === 'IPv4') : []));
console.log('Open it on the phone, on the same Wi-Fi:');
for (const { address } of addresses) console.log(`  http://${address}:${port}/measure`);
