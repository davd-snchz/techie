import { expect, test } from '@playwright/test';
import tokens from '../../brand/tokens.json' with { type: 'json' };
import { signUp } from './account';
import { rgb } from './colour';

const red = rgb(tokens.color.edge.$value);

test.describe('a person who reads English', () => {
  test.use({ locale: 'en-GB', timezoneId: 'Europe/Madrid' });

  test('saves an Opportunity with a title and one date, and opens it', async ({ page, browser }) => {
    await page.goto('/opportunities/new');
    await signUp(page, 'grace@example.com', 'Grace');
    await expect(page).toHaveURL('/opportunities/new');

    const layer = page.getByRole('dialog', { name: 'Add an Opportunity' });
    const title = layer.getByLabel('Title');
    const closes = layer.getByLabel('Closes');
    const add = layer.getByRole('button', { name: 'Add' });

    await expect(title).toBeFocused();
    await test.step('what prevents saving is said next to its field and above the button', async () => {
      await add.click();
      await expect(title).toBeFocused();
      await expect(title).toHaveAccessibleDescription('Give it a title.');
      await expect(layer.getByText('Give it a title.')).toHaveCount(2);
      await expect(layer.getByText('Add when applications close, when the event starts, or both.')).toHaveCount(2);

      await title.fill('Aurora scholarship');
      await layer.getByLabel('Opens').fill('2027-03-12');
      await closes.pressSequentially('1003');
      await add.click();
      await expect(closes).toBeFocused();
      await expect(closes).toHaveAccessibleDescription('This date is not complete, or does not exist.');
      await closes.pressSequentially('10032027');
      await expect(closes).toHaveValue('2027-03-10');
      await expect(closes).toHaveAccessibleDescription('It closes before it opens. Check both dates.');
      await layer.getByLabel('Opens').fill('');
      await expect(closes).not.toHaveAttribute('aria-invalid', 'true');
    });

    await test.step('if it cannot be saved, what was written is still there', async () => {
      await page.route('**/opportunities/new', (route) => (route.request().method() === 'POST' ? route.abort() : route.continue()));
      await add.click();
      await expect(layer.getByText("That didn't save. Your text is still here, try again.")).toBeVisible();
      await expect(title).toHaveValue('Aurora scholarship');
      await expect(closes).toHaveValue('2027-03-10');
      await page.unroute('**/opportunities/new');
    });

    await add.click();
    await expect(page).toHaveURL(/\/opportunities\/[0-9a-f-]{36}$/);
    const details = page.getByRole('dialog', { name: 'Details' });
    await expect(details.getByRole('heading', { name: 'Aurora scholarship' })).toBeVisible();
    await expect(details.getByText('4 days left')).toHaveCSS('color', red);
    await expect(details.getByText('Wed 10 Mar 2027')).toHaveCSS('color', red);

    await test.step('nobody else can open it', async () => {
      const other = await browser.newContext({ locale: 'en-GB' });
      const stranger = await other.newPage();
      await stranger.goto(page.url());
      await signUp(stranger, 'eve@example.com', 'Eve');
      await expect(stranger).toHaveURL(page.url());
      await expect(stranger.getByText('This Opportunity does not exist.')).toBeVisible();
      await expect(stranger.getByText('Aurora scholarship')).toHaveCount(0);
      expect((await stranger.reload())?.status()).toBe(404);
      await other.close();
    });

    await test.step('and Escape goes back to the view under it', async () => {
      await page.keyboard.press('Escape');
      await expect(page).toHaveURL('/');
      await expect(page.getByRole('dialog')).toHaveCount(0);
    });

    await test.step('an Event is never red, and every date is there', async () => {
      await page.getByRole('link', { name: 'Add' }).click();
      await expect(title).toBeFocused();
      await title.fill('Hack the North');
      await closes.fill('2027-04-02');
      await layer.getByLabel('Opens').fill('2027-03-07');
      await layer.getByLabel('Starts').fill('2027-04-10');
      await layer.getByLabel('Ends').fill('2027-04-12');
      await add.click();
      await expect(details.getByText('Opens tomorrow')).not.toHaveCSS('color', red);
      await expect(details.getByRole('definition')).toHaveText(['Sun 7 Mar 2027', 'Fri 2 Apr 2027', 'Sat 10 Apr 2027', 'Mon 12 Apr 2027']);
    });
  });
});
