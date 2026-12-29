import { expect, test, type Page } from '@playwright/test';
import tokens from '../../brand/tokens.json' with { type: 'json' };
import { signUp } from './account';
import { listenToCanvas } from './canvas';
import { rgb } from './colour';
import { visitorAt } from './known-proxy';
import { giveMany } from './many';

const panelByNight = rgb(tokens.color['panel-on-ink'].$value);

test.use({ locale: 'en-GB', timezoneId: 'Europe/Madrid', viewport: { width: 1280, height: 800 }, ...visitorAt('198.51.100.52') });

const day = (date: string) => ({ date });

const opportunities = [
  {
    title: 'Hack the North',
    category: 'hackathon' as const,
    place: 'Vigo',
    applicationWindow: { opens: null, closes: day('2027-03-10') },
    event: { starts: day('2027-04-10'), ends: day('2027-04-12') },
  },
  { title: 'Night of science', applicationWindow: null, event: { starts: day('2027-03-12'), ends: null } },
  { title: 'Aurora grant', category: 'scholarship' as const, applicationWindow: { opens: null, closes: day('2027-03-08') }, event: null },
];

/** Leaves the page at the Galaxy of a new account that has them. */
async function start(page: Page, email: string, publicName: string) {
  await listenToCanvas(page);
  await page.goto('/sign-in');
  await signUp(page, email, publicName);
  await expect(page.getByRole('heading', { name: 'Timeline', level: 1 })).toBeAttached();
  await giveMany(email, opportunities);
  await page.goto('/galaxy');
  await expect(page.getByRole('heading', { name: 'Galaxy', level: 1 })).toBeAttached();
}

test('the details open over the Galaxy, and what is done there stays over it', async ({ page }) => {
  await start(page, 'vera@example.com', 'Vera');
  const details = page.getByRole('dialog', { name: 'Details' });
  const galaxy = page.getByRole('heading', { name: 'Galaxy', level: 1, includeHidden: true });

  // Its address over the Timeline, and the same one over the Galaxy.
  await page.goto('/');
  await page.getByRole('link', { name: 'Aurora grant' }).first().click();
  await expect(details).toBeVisible();
  const own = new URL(page.url()).pathname;
  await expect(page.getByRole('heading', { name: 'Timeline', level: 1, includeHidden: true })).toBeAttached();

  await test.step('from its address, it is night like the Galaxy', async () => {
    await page.goto(`/galaxy${own}`);
    await expect(details.getByRole('heading', { name: 'Aurora grant' })).toBeVisible();
    await expect(galaxy).toBeAttached();
    await expect(details).toHaveCSS('background-color', panelByNight);
  });

  await test.step('editing and duplicating lead back to it', async () => {
    await details.getByRole('link', { name: 'Edit' }).click();
    await expect(page).toHaveURL(`/galaxy${own}/edit`);
    await page.getByLabel('Title').fill('Aurora bursary');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page).toHaveURL(`/galaxy${own}`);
    await expect(details.getByRole('heading', { name: 'Aurora bursary' })).toBeVisible();

    await details.getByRole('button', { name: 'More' }).click();
    await page.getByRole('link', { name: 'Duplicate' }).click();
    await expect(page).toHaveURL(`/galaxy${own}/duplicate`);
    await page.getByLabel('Title').fill('Aurora copy');
    await page.getByRole('dialog').getByRole('button', { name: 'Add', exact: true }).click();
    await expect(details.getByRole('heading', { name: 'Aurora copy' })).toBeVisible();
    await expect(page).toHaveURL(/\/galaxy\/opportunities\//);
  });

  await test.step('deleting it leads to the Galaxy, and then its address says that it does not exist', async () => {
    const copy = page.url();
    await details.getByRole('button', { name: 'More' }).click();
    await page.getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
    await expect(page).toHaveURL('/galaxy');
    await expect(page.getByRole('main').getByRole('listitem').filter({ hasText: 'Aurora' })).toHaveText([/^Aurora bursary/]);

    await page.goto(copy);
    await expect(details.getByText('This Opportunity does not exist')).toBeVisible();
    await details.getByRole('link', { name: 'Close' }).click();
    await expect(page).toHaveURL('/galaxy');
  });
});
