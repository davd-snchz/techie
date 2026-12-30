import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { testNow } from './now';
import { startWithOwnClock } from './own-clock';

test('a page that fails leaves a sign for the alerts, with nothing of what failed', async () => {
  const signs = await mkdtemp(join(tmpdir(), 'techie-signs-'));
  // The privacy page cannot be written without a name.
  const techie = await startWithOwnClock(testNow, { SIGNS_FOLDER: signs, CONTROLLER_NAME: '' });
  try {
    expect((await fetch(`${techie.url}/nothing-here`)).status).toBe(404);
    expect(await readdir(signs)).toEqual([]);

    expect((await fetch(`${techie.url}/privacy`)).status).toBe(500);
    expect(await readdir(signs)).toEqual(['error']);
    expect(await readFile(join(signs, 'error'), 'utf8')).toBe('');
  } finally {
    await techie.stop();
    await rm(signs, { recursive: true });
  }
});

test('an email that cannot leave leaves a sign too', async ({ page }) => {
  const signs = await mkdtemp(join(tmpdir(), 'techie-signs-'));
  // Nobody listens at the SMTP server that it is given. The other tests have used up the emails and codes of a usual day.
  const techie = await startWithOwnClock(testNow, { SIGNS_FOLDER: signs, EMAILS_PER_DAY: '1000', CODES_PER_VISITOR_HOUR: '1000' });
  try {
    await page.goto(`${techie.url}/sign-in`);
    await page.getByLabel('Email').fill('no-mail@example.com');
    await page.getByRole('button', { name: 'Send code' }).click();
    await expect.poll(() => readdir(signs)).toEqual(['error']);
  } finally {
    await techie.stop();
    await rm(signs, { recursive: true });
  }
});
