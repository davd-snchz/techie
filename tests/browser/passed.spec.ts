import { expect, test, type Page } from '@playwright/test';
import { signUp } from './account';
import { visitorAt } from './known-proxy';

test.use({ locale: 'en-GB', timezoneId: 'Europe/Madrid', viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true, ...visitorAt('198.51.100.40') });

/** Adds an Opportunity, and leaves its details open. */
async function add(page: Page, title: string, dates: Partial<Record<'Closes' | 'Starts', string>>) {
  await page.goto('/opportunities/new');
  await page.getByLabel('Title').fill(title);
  for (const [field, day] of Object.entries(dates)) await page.getByLabel(field, { exact: true }).fill(day);
  await page.getByRole('dialog').getByRole('button', { name: 'Add', exact: true }).tap();
  await expect(page.getByRole('dialog', { name: 'Details' }).getByRole('heading', { name: title })).toBeVisible();
}

test('a person opens what has passed from the Timeline and brings some of it back', async ({ page }) => {
  await page.goto('/passed');
  await signUp(page, 'radia@example.com', 'Radia');

  const list = page.getByRole('dialog', { name: 'What has passed' });
  const details = page.getByRole('dialog', { name: 'Details' });
  const main = page.getByRole('main');
  const link = main.getByRole('link', { name: 'What has passed' });
  const names = list.getByRole('listitem').getByRole('link');

  await test.step('with nothing in it, the list says so and nothing leads to it', async () => {
    await expect(page).toHaveURL('/passed');
    await expect(list.getByText('Nothing has passed.')).toBeVisible();
    await list.getByRole('link', { name: 'Close' }).tap();
    await expect(page).toHaveURL('/');
    await expect(main.getByText('Nothing here yet.')).toBeVisible();
    await expect(link).toHaveCount(0);
  });

  await add(page, 'Aurora congress', { Closes: '2027-03-01', Starts: '2027-04-10' });
  await add(page, 'Old scholarship', { Closes: '2026-12-10' });
  await add(page, 'Unwanted fair', { Closes: '2027-03-02', Starts: '2027-04-20' });
  await details.getByRole('button', { name: 'Discarded' }).tap();
  await expect(page.getByRole('status')).toContainText('Discarded.');
  await details.getByRole('link', { name: 'Close' }).tap();

  await test.step('a Timeline with nothing ahead leads to the list, without what was discarded', async () => {
    await expect(main.getByText('Nothing ahead.')).toBeVisible();
    await link.tap();
    await expect(page).toHaveURL('/passed');
    await expect(names).toHaveText(['Aurora congress', 'Old scholarship']);
    await expect(list.getByRole('listitem').first()).toContainText('Closed on 1 Mar');
    await expect(list.getByRole('listitem').last()).toContainText('Thu 10 Dec 2026');
    // Only where it brings something back.
    await expect(list.getByRole('button', { name: /I applied/ })).toHaveCount(1);
  });

  await test.step('saying that they applied takes it back to the Timeline, with undo', async () => {
    const applied = list.getByRole('button', { name: 'I applied Aurora congress' });
    await applied.tap();
    await expect(names).toHaveText(['Old scholarship']);
    await expect(list.getByRole('status')).toContainText("Applied. We'll keep the event in sight.");
    await list.getByRole('button', { name: 'Undo' }).tap();
    await expect(names).toHaveText(['Aurora congress', 'Old scholarship']);
    await expect(list.getByRole('status')).toBeEmpty();
    await applied.tap();
    await expect(names).toHaveText(['Old scholarship']);

    await list.getByRole('link', { name: 'Close' }).tap();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(main.getByRole('listitem')).toHaveCount(1);
    await expect(main.getByRole('listitem')).toContainText('Aurora congress');
    await expect(main.getByRole('listitem')).toContainText('Starts in 35 days');
  });

  await test.step('on a wide screen, each one opens its details, where a corrected date brings it back', async () => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await link.click();
    await names.click();
    await expect(details.getByText('Closed on 10 Dec')).toBeVisible();
    await details.getByRole('link', { name: 'Edit' }).click();
    const form = page.getByRole('dialog', { name: 'Edit' });
    await form.getByLabel('Closes').fill('2027-03-10');
    await form.getByRole('button', { name: 'Save' }).click();
    await expect(details.getByText('4 days left')).toBeVisible();
    await details.getByRole('link', { name: 'Close' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(main.getByText('Old scholarship').first()).toBeVisible();
    await expect(link).toHaveCount(0);
  });
});
