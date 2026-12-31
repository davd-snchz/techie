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
    // It is the only one, so it speaks and there is no other branch.
    await expect(main.getByRole('region')).toContainText('Aurora congress');
    await expect(main.getByRole('region')).toContainText('Starts in 35 days');
    await expect(main.getByRole('listitem')).toHaveCount(0);
  });

  await test.step('on a wide screen, each one opens its details, where a corrected date brings it back', async () => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await link.click();
    await names.click();
    await expect(page).toHaveURL(/\/passed\/opportunities\/[^/]+$/);
    await expect(details.getByText('Closed on 10 Dec')).toBeVisible();
    await details.getByRole('link', { name: 'Edit' }).click();
    const form = page.getByRole('dialog', { name: 'Edit' });
    await form.getByLabel('Closes').fill('2027-03-10');
    await form.getByRole('button', { name: 'Save' }).click();
    await expect(details.getByText('4 days left')).toBeVisible();
    await details.getByRole('link', { name: 'Close' }).click();
    await expect(page).toHaveURL('/passed');
    await expect(list.getByText('Nothing has passed.')).toBeVisible();
    await list.getByRole('link', { name: 'Close' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(main.getByText('Old scholarship').first()).toBeVisible();
    await expect(link).toHaveCount(0);
  });
});

test.describe('with a keyboard, closing the details goes back to the list that they were opened from', () => {
  test.use({ viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false });

  test('what has passed, over the Timeline and over the Galaxy, and the discarded ones', async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto('/opportunities/new');
    await signUp(page, 'wangari@example.com', 'Wangari');
    const details = page.getByRole('dialog', { name: 'Details' });
    const form = page.getByRole('dialog', { name: 'Edit' });
    // Before its scripts arrive a layer is already seen, but it does not listen to the keyboard.
    const listens = () => expect(page.locator('dialog:modal').last()).toBeVisible();
    await expect(page.getByLabel('Title')).toBeVisible();
    const press = async (name: string) => {
      await page.getByLabel('Title').fill(name);
      await page.getByLabel('Closes', { exact: true }).fill('2027-03-01');
      await page.getByRole('dialog').getByRole('button', { name: 'Add', exact: true }).click();
      await expect(details.getByRole('heading', { name })).toBeVisible();
    };
    for (const name of ['First grant', 'Second grant', 'Third grant']) {
      await page.goto('/opportunities/new');
      await press(name);
    }

    for (const under of ['/passed', '/galaxy/passed']) {
      await test.step(under, async () => {
        const list = page.getByRole('dialog', { name: 'What has passed' });
        const second = list.getByRole('link', { name: /^Second/ });
        await page.goto(under);
        await listens();
        await second.focus();
        await page.keyboard.press('Enter');
        await expect(details).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(details).toHaveCount(0);
        await expect(page).toHaveURL(under);
        await expect(second).toBeFocused();

        await page.keyboard.press('Enter');
        await details.getByRole('link', { name: 'Edit' }).press('Enter');
        await form.getByLabel('Title').fill(`Second grant, over ${under}`);
        await form.getByLabel('Title').press('Enter');
        await expect(details.getByRole('heading', { name: `Second grant, over ${under}` })).toBeVisible();
        // The same address opens over the same list.
        const address = page.url();
        await page.keyboard.press('Escape');
        await expect(second).toHaveText(`Second grant, over ${under}`);
        await expect(second).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(page).toHaveURL(under.replace(/\/passed$/, '') || '/');
        await expect(page.getByRole('dialog')).toHaveCount(0);

        await page.goto(address);
        await details.getByRole('link', { name: 'Close' }).click();
        await expect(page).toHaveURL(under);
        await expect(second).toBeVisible();
      });
    }

    await test.step('/settings/discarded', async () => {
      const discarded = page.getByRole('main').getByRole('link', { name: /^(First|Third) grant/ });
      for (const name of ['First grant', 'Third grant']) {
        await page.goto('/passed');
        await page.getByRole('link', { name }).click();
        await details.getByRole('button', { name: 'Discarded' }).click();
        await expect(details.getByRole('status')).toContainText('Discarded.');
      }
      await page.goto('/settings/discarded');
      await expect(discarded).toHaveCount(2);
      const last = discarded.last();
      const name = (await last.textContent())!;
      await last.focus();
      await page.keyboard.press('Enter');
      await expect(details).toBeVisible();
      await listens();
      await details.getByRole('link', { name: 'Edit' }).press('Enter');
      await form.getByLabel('Title').fill(`${name}, later`);
      await form.getByLabel('Title').press('Enter');
      await expect(details.getByRole('heading', { name: `${name}, later` })).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page).toHaveURL('/settings/discarded');
      await expect(last).toHaveText(`${name}, later`);
      await expect(last).toBeFocused();

      // What is no longer there leaves the focus at the title of the list.
      await page.keyboard.press('Enter');
      await details.getByRole('button', { name: 'More' }).click();
      await page.getByRole('button', { name: 'Delete' }).click();
      await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
      await expect(page).toHaveURL('/settings/discarded');
      await expect(discarded).toHaveCount(1);
      await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
    });

    await test.step('from its own address, over the Timeline', async () => {
      await page.goto('/settings/discarded');
      const id = (await page.getByRole('main').getByRole('link', { name: /grant/ }).getAttribute('href'))!.split('/').at(-1)!;
      await page.goto(`/opportunities/${id}`);
      await listens();
      await page.keyboard.press('Escape');
      await expect(page).toHaveURL('/');
    });
  });
});
