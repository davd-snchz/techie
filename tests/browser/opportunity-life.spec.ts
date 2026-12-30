import { expect, test } from '@playwright/test';
import tokens from '../../brand/tokens.json' with { type: 'json' };
import { signUp } from './account';
import { rgb } from './colour';

const red = rgb(tokens.color.edge.$value);

test.use({ locale: 'en-GB', timezoneId: 'Europe/Madrid' });

test('an Opportunity is applied to, discarded, recovered, edited, duplicated and deleted', async ({ page, browser }) => {
  await page.goto('/opportunities/new');
  await signUp(page, 'mary@example.com', 'Mary');
  const details = page.getByRole('dialog', { name: 'Details' });
  const status = details.getByRole('group', { name: 'Status' });
  const said = page.getByRole('status');

  await page.getByLabel('Title').fill('Aurora congress');
  await page.getByLabel('Closes').fill('2027-03-01');
  await page.getByLabel('Starts').fill('2027-04-10');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(details.getByText('Closed on 1 Mar')).toBeVisible();
  const address = page.url();

  await test.step('it asks whether the person applied, and applying brings its Event back, with undo', async () => {
    await expect(details.getByText('Did you apply?')).toBeVisible();
    await details.getByRole('button', { name: 'I applied' }).click();
    await expect(said).toContainText("Applied. We'll keep the event in sight.");
    await expect(details.getByText('Starts in 35 days')).toBeVisible();
    await expect(details.getByText('Did you apply?')).toBeHidden();
    await expect(status.getByRole('button', { name: 'Applied' })).toHaveAttribute('aria-pressed', 'true');

    await said.getByRole('button', { name: 'Undo' }).click();
    await expect(details.getByText('Did you apply?')).toBeVisible();
    await expect(status.getByRole('button', { name: 'Pending' })).toHaveAttribute('aria-pressed', 'true');
  });

  await test.step('what is discarded is in its list, from which it is recovered', async () => {
    await status.getByRole('button', { name: 'Discarded' }).click();
    await expect(said).toContainText('Discarded.');
    await expect(details.getByText('Closed on 1 Mar')).toBeHidden();

    await page.goto('/settings');
    await page.getByRole('link', { name: 'See what is discarded' }).click();
    await page.getByRole('button', { name: 'Recover' }).click();
    await expect(said).toContainText('“Aurora congress” is pending again.');
    await expect(page.getByText('Nothing is discarded.')).toBeVisible();
    await said.getByRole('button', { name: 'Undo' }).click();
    await page.getByRole('link', { name: 'Aurora congress' }).click();
    await expect(page).toHaveURL(/\/settings\/discarded\/opportunities\/[^/]+$/);
    await status.getByRole('button', { name: 'Pending' }).click();
    await expect(details.getByRole('status')).toContainText('Pending again.');
    await details.getByRole('link', { name: 'Close' }).click();
    await expect(page).toHaveURL('/settings/discarded');
    await expect(page.getByText('Nothing is discarded.')).toBeVisible();
    await page.goto(address);
  });

  await test.step('a new closing date brings back what had passed', async () => {
    await details.getByRole('link', { name: 'Edit' }).click();
    const form = page.getByRole('dialog', { name: 'Edit' });
    await expect(form.getByLabel('Title')).toHaveValue('Aurora congress');
    await expect(form.getByLabel('Starts')).toHaveValue('2027-04-10');
    await form.getByLabel('Closes').fill('');
    await form.getByLabel('Starts').fill('');
    await form.getByRole('button', { name: 'Save' }).click();
    await expect(form.getByText('Add when applications close, when the event starts, or both.')).toHaveCount(2);
    await form.getByLabel('Starts').fill('2027-04-10');
    await form.getByLabel('Closes').fill('2027-03-10');
    await form.getByRole('button', { name: 'Save' }).click();
    await expect(page).toHaveURL(address);
    await expect(details.getByText('4 days left')).toHaveCSS('color', red);
    await expect(details.getByText('Did you apply?')).toBeHidden();
  });

  await test.step('its duplicate is another one, saved with the dates of the next round', async () => {
    await status.getByRole('button', { name: 'Applied' }).click();
    await expect(said).toContainText('Applied.');
    await details.getByRole('button', { name: 'More' }).click();
    await page.getByRole('link', { name: 'Duplicate' }).click();
    const form = page.getByRole('dialog', { name: 'Duplicate' });
    await expect(form.getByLabel('Title')).toHaveValue('Aurora congress');
    await form.getByLabel('Closes').fill('2028-03-10');
    await form.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(details.getByText('370 days left')).toBeVisible();
    await expect(page).not.toHaveURL(address);
    await expect(status.getByRole('button', { name: 'Pending' })).toHaveAttribute('aria-pressed', 'true');
  });

  await test.step('nobody else can edit or duplicate it', async () => {
    const other = await browser.newContext({ locale: 'en-GB' });
    const stranger = await other.newPage();
    await stranger.goto(`${address}/edit`);
    await signUp(stranger, 'mallory@example.com', 'Mallory');
    await expect(stranger).toHaveURL(`${address}/edit`);
    for (const path of ['edit', 'duplicate']) {
      expect((await stranger.goto(`${address}/${path}`))?.status()).toBe(404);
      await expect(stranger.getByText('This Opportunity does not exist.')).toBeVisible();
      await expect(stranger.getByRole('textbox')).toHaveCount(0);
    }
    await other.close();
  });

  await test.step('deleting says what goes, asks first and is for good', async () => {
    await page.goto(address);
    await details.getByRole('button', { name: 'More' }).click();
    await page.getByRole('button', { name: 'Delete' }).click();
    const question = page.getByRole('alertdialog', { name: 'Delete “Aurora congress”?' });
    await expect(question).toHaveAccessibleDescription('It is permanent and cannot be undone.');
    await expect(question.getByRole('button', { name: 'Cancel' })).toBeFocused();
    await expect(question.getByRole('button', { name: 'Delete' })).not.toHaveCSS('color', red);
    await page.keyboard.press('Escape');
    await expect(question).toBeHidden();
    await expect(details.getByRole('button', { name: 'More' })).toBeFocused();

    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: 'Delete' }).click();
    await question.getByRole('button', { name: 'Delete' }).click();
    await expect(page).toHaveURL('/');
    await page.goto(address);
    await expect(page.getByText('This Opportunity does not exist.')).toBeVisible();
  });
});
