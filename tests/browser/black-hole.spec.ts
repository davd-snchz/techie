import { expect, test, type Page } from '@playwright/test';
import { signUp } from './account';
import { visitorAt } from './known-proxy';
import { giveMany } from './many';

test.use({ locale: 'en-GB', timezoneId: 'Europe/Madrid', viewport: { width: 1280, height: 800 }, ...visitorAt('198.51.100.54') });

const closing = (title: string, closes: string, starts?: string) => ({
  title,
  applicationWindow: { opens: null, closes: { date: closes } },
  event: starts ? { starts: { date: starts }, ends: null } : null,
});

/** Leaves the page at the Timeline of a new account. */
async function start(page: Page, email: string, publicName: string) {
  await page.goto('/sign-in');
  await signUp(page, email, publicName);
  await expect(page.getByRole('heading', { name: 'Timeline', level: 1 })).toBeAttached();
}

test('adding, and what has passed, open over the Galaxy and lead back to it', async ({ page }) => {
  await start(page, 'chandra@example.com', 'Chandra');
  const list = page.getByRole('dialog', { name: 'What has passed' });
  const details = page.getByRole('dialog', { name: 'Details' });
  const galaxy = page.getByRole('heading', { name: 'Galaxy', level: 1, includeHidden: true });
  await page.goto('/galaxy');

  await test.step('from the message of an empty one', async () => {
    await page.getByRole('main').getByRole('link', { name: 'Add' }).click();
    await expect(page).toHaveURL('/galaxy/opportunities/new');
    await expect(galaxy).toBeAttached();
    await page.getByRole('dialog').getByRole('link', { name: 'Close' }).click();
    await expect(page).toHaveURL('/galaxy');
  });

  await test.step('from the navigation, and what is added opens over it too', async () => {
    await page.getByRole('navigation').getByRole('link', { name: 'Add' }).click();
    await expect(page).toHaveURL('/galaxy/opportunities/new');
    await page.getByLabel('Title').fill('Aurora grant');
    await page.getByLabel('Closes', { exact: true }).fill('2027-03-08');
    await page.getByRole('dialog').getByRole('button', { name: 'Add', exact: true }).click();
    await expect(details.getByRole('heading', { name: 'Aurora grant' })).toBeVisible();
    await expect(page).toHaveURL(/\/galaxy\/opportunities\//);
    await details.getByRole('link', { name: 'Close' }).click();
    await expect(page).toHaveURL('/galaxy');
  });

  await test.step('the list and the details that it opens', async () => {
    await giveMany('chandra@example.com', [closing('Old grant', '2027-03-01')]);
    await page.goto('/galaxy/passed');
    await expect(galaxy).toBeAttached();
    await list.getByRole('link', { name: 'Old grant' }).click();
    await expect(page).toHaveURL(/\/galaxy\/opportunities\//);
    await expect(details.getByText('Closed on 1 Mar')).toBeVisible();
    await page.goBack();
    await list.getByRole('link', { name: 'Close' }).click();
    await expect(page).toHaveURL('/galaxy');
  });

  await test.step('from the Timeline they stay over the Timeline', async () => {
    await page.goto('/');
    await page.getByRole('navigation').getByRole('link', { name: 'Add' }).click();
    await expect(page).toHaveURL('/opportunities/new');
    await page.goto('/passed');
    await list.getByRole('link', { name: 'Close' }).click();
    await expect(page).toHaveURL('/');
  });
});
