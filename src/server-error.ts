import { writeFileSync } from 'node:fs';
import { isQueryFailed } from '@/database/query-failed';

/**
 * Leaves an empty file in `SIGNS_FOLDER`, for `alerts` in `production/`, which looks only at how old it is. What
 * failed stays in the logs, so nothing of it can leave the computer.
 */
export function noteServerError(): void {
  const folder = process.env.SIGNS_FOLDER;
  if (!folder) return;
  try {
    writeFileSync(`${folder}/error`, '');
  } catch (error) {
    console.error('The alerts cannot be told of an error:', (error as NodeJS.ErrnoException).code);
  }
}

/**
 * For what nobody expects and does not reach Next.js: a line in the logs, and the sign. Only the message of a query is
 * known to have nothing of anyone. Any other may repeat what someone wrote, so it says which error it is and where.
 */
export function reportServerError(what: string, error?: unknown): void {
  console.error(error === undefined ? what : `${what}: ${described(error)}`);
  noteServerError();
}

function described(error: unknown): string {
  if (isQueryFailed(error)) return error.message.replace(/\s+/g, ' ');
  if (!(error instanceof Error)) return 'something that is not an error';
  const { code } = error as NodeJS.ErrnoException;
  const place = error.stack?.split('\n').find((line) => /^\s+at /.test(line));
  const line = [error.name, typeof code === 'string' && code, place?.trim()].filter(Boolean).join(' ');
  return error.cause ? `${line}, because of ${described(error.cause)}` : line;
}
