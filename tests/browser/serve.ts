import { spawn } from 'node:child_process';
import { startPostgres } from '../postgres.ts';
import { testNow } from './now.ts';

/** Serves the built app over a Postgres of its own, with its clock stopped at `testNow`. */
const postgres = await startPostgres();
const app = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--hostname', 'localhost'], {
  stdio: 'inherit',
  env: { ...process.env, DATABASE_URL: postgres.url, TECHIE_NOW: testNow },
});

process.once('SIGTERM', () => app.kill('SIGTERM'));
app.once('exit', async (code) => {
  await postgres.stop();
  process.exit(code ?? 0);
});
