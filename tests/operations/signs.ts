import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inspect } from 'node:util';
import { onTestFinished, vi } from 'vitest';

/** What the alerts would see during this test, and what the logs would say. */
export function watchFailures() {
  const folder = mkdtempSync(join(tmpdir(), 'techie-signs-'));
  vi.stubEnv('SIGNS_FOLDER', folder);
  const said = vi.spyOn(console, 'error').mockImplementation(() => {});
  onTestFinished(() => {
    vi.unstubAllEnvs();
    said.mockRestore();
    rmSync(folder, { recursive: true });
  });
  return {
    signs: () => readdirSync(folder),
    logs: () => said.mock.calls.map((line) => line.map((part) => (typeof part === 'string' ? part : inspect(part, { depth: Infinity, showHidden: true }))).join(' ')),
  };
}
