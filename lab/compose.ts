import { spawnSync } from 'node:child_process';
import { createServer } from 'node:net';

/** Runs `docker compose` over the lab, as a project of its own: it cannot touch any other container. */
export function compose(project: string, settings: Record<string, string | undefined>, ...args: string[]) {
  const files = ['-p', project, '-f', 'compose.yaml', '-f', 'compose.lab.yaml'];
  return spawnSync('docker', ['compose', ...files, ...args], { stdio: 'inherit', env: { ...process.env, ...settings } });
}

/** Port 0 asks for any free one. Gives the port, or nothing if it is taken. */
export const freePort = (port = 0) =>
  new Promise<number | undefined>((resolve) => {
    const server = createServer();
    server.once('error', () => resolve(undefined));
    server.listen(port, '127.0.0.1', () => {
      const address = server.address();
      server.close(() => resolve(typeof address === 'object' ? address?.port : undefined));
    });
  });
