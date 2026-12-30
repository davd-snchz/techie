import { writeFileSync } from 'node:fs';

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
