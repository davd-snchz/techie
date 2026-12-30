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
    const add = layer.getByRole('button', { name: 'Add', exact: true });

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
      await page.getByRole('navigation').getByRole('link', { name: 'Add' }).click();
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
  test('adds a time in another zone, and sees when it is for them', async ({ page }) => {
    await page.goto('/opportunities/new');
    await signUp(page, 'annie@example.com', 'Annie');

    const layer = page.getByRole('dialog', { name: 'Add an Opportunity' });
    const closing = layer.getByRole('group', { name: 'Closes: time' });
    const time = closing.getByLabel('Time', { exact: true });
    const zone = closing.getByLabel('Time zone');
    const add = layer.getByRole('button', { name: 'Add', exact: true });

    await layer.getByLabel('Title').fill('Aurora scholarship');
    await layer.getByLabel('Closes').fill('2027-03-06');
    await test.step('the time is there only when asked for, and its zone with it', async () => {
      await expect(layer.getByLabel('Time zone')).toHaveCount(0);
      await layer.getByRole('button', { name: 'Add time (Closes)' }).click();
      await expect(time).toBeFocused();
      await expect(zone).toHaveValue('Europe/Madrid');
    });

    await test.step('a time that was asked for is written or removed', async () => {
      await add.click();
      await expect(time).toBeFocused();
      await expect(time).toHaveAccessibleDescription('This time is not complete. Finish it, or remove it.');
      const remove = layer.getByRole('button', { name: 'Remove time (Closes)' });
      await remove.click();
      await expect(layer.getByText('This time is not complete. Finish it, or remove it.')).toHaveCount(0);
      const again = layer.getByRole('button', { name: 'Add time (Closes)' });
      await expect(again).toBeFocused();
      await again.click();
    });

    await time.fill('23:59');
    await zone.selectOption({ label: 'Anywhere on Earth (AoE)' });
    await expect(closing.getByText('For you: Sun 7 Mar 2027, 12:59')).toBeVisible();

    await test.step('the calendar of the form marks the day that is pressed, which is that of the source', async () => {
      await layer.getByRole('button', { name: 'Monday 8 March 2027' }).click();
      await expect(layer.getByRole('button', { name: 'Monday 8 March 2027, applications close' })).toBeVisible();
      await expect(closing.getByText('For you: Tue 9 Mar 2027, 12:59')).toBeVisible();
      await layer.getByRole('button', { name: 'Saturday 6 March 2027' }).click();
      await expect(closing.getByText('For you: Sun 7 Mar 2027, 12:59')).toBeVisible();
    });

    await test.step('if it cannot be saved, the time and its zone are still there', async () => {
      await page.route('**/opportunities/new', (route) => (route.request().method() === 'POST' ? route.abort() : route.continue()));
      await add.click();
      await expect(layer.getByText("That didn't save. Your text is still here, try again.")).toBeVisible();
      await expect(time).toHaveValue('23:59');
      await expect(zone).toHaveValue('Etc/GMT+12');
      await page.unroute('**/opportunities/new');
    });

    await add.click();
    const details = page.getByRole('dialog', { name: 'Details' });
    await expect(details.getByText('Closes tomorrow')).toBeVisible();
    await expect(details.getByRole('definition')).toHaveText(['Sun 7 Mar 2027, 12:59 6 Mar, 23:59 anywhere on Earth']);
    // The one of the details marks the day it is for the person.
    await expect(details.getByRole('cell', { name: '7 applications close' })).toBeVisible();

    await test.step('editing it keeps the time and its zone', async () => {
      await details.getByRole('link', { name: 'Edit' }).click();
      const form = page.getByRole('dialog', { name: 'Edit' });
      await expect(form.getByLabel('Time', { exact: true })).toHaveValue('23:59');
      await expect(form.getByLabel('Time zone')).toHaveValue('Etc/GMT+12');
      await form.getByLabel('Title').fill('Aurora grant');
      await form.getByRole('button', { name: 'Save' }).click();
      await expect(details.getByRole('heading', { name: 'Aurora grant' })).toBeVisible();
      await expect(details.getByRole('definition')).toHaveText(['Sun 7 Mar 2027, 12:59 6 Mar, 23:59 anywhere on Earth']);
    });

    await test.step('and in another zone it is another hour of the same moment', async () => {
      const address = page.url();
      await page.goto('/settings');
      await page.getByRole('combobox', { name: 'Time zone' }).selectOption({ label: 'Tokyo' });
      await page.getByRole('button', { name: 'Save time zone' }).click();
      await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
      await page.goto(address);
      await expect(details.getByText('Closes today, 20:59')).toHaveCSS('color', red);
      await expect(details.getByRole('definition')).toHaveText(['Sun 7 Mar 2027, 20:59 6 Mar, 23:59 anywhere on Earth']);
    });
  });

  test('picks the dates on the calendar and adds everything else', async ({ page }) => {
    await page.goto('/opportunities/new');
    await signUp(page, 'joan@example.com', 'Joan');
    const layer = page.getByRole('dialog', { name: 'Add an Opportunity' });
    const calendar = layer.getByRole('group', { name: 'Calendar' });
    const month = (name: string) => calendar.getByRole('grid', { name });
    const day = (name: string) => calendar.getByRole('button', { name });

    await test.step('two months are in sight, from this one, and Closes is the date to pick', async () => {
      await expect(month('March 2027')).toBeVisible();
      await expect(month('April 2027')).toBeVisible();
      await expect(calendar.getByText('Pick the day it closes')).toBeVisible();
      await expect(day('Saturday 6 March 2027')).toHaveAttribute('aria-current', 'date');
    });

    await test.step('a day is picked with the mouse, and pressing it again leaves the date empty', async () => {
      await day('Saturday 20 March 2027').click();
      await expect(layer.getByLabel('Closes')).toHaveValue('2027-03-20');
      await expect(day('Saturday 20 March 2027, applications close')).toBeVisible();
      await expect(day('Friday 19 March 2027, open for applications')).toBeVisible();
      await day('Saturday 20 March 2027').click();
      await expect(layer.getByLabel('Closes')).toHaveValue('');
      await day('Saturday 20 March 2027').click();
    });

    await test.step('a day is picked with the keyboard, which goes on to other months', async () => {
      await calendar.getByRole('button', { name: 'Starts' }).press('Enter');
      await day('Thursday 1 April 2027').focus();
      await page.keyboard.press('PageDown');
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('End');
      await expect(day('Sunday 9 May 2027')).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(layer.getByLabel('Starts')).toHaveValue('2027-05-09');
      await expect(calendar.getByText('Pick the day the event ends')).toBeVisible();
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('Space');
      await expect(layer.getByLabel('Ends')).toHaveValue('2027-05-10');
    });

    await test.step('a date that is typed is brought to sight', async () => {
      await layer.getByLabel('Opens').fill('2027-02-15');
      await expect(day('Monday 15 February 2027, applications open')).toBeVisible();
    });

    await test.step('the other fields are folded, and a wrong link opens them', async () => {
      const link = layer.getByLabel('Link');
      await layer.getByLabel('Title').fill('Aurora scholarship');
      await expect(link).toBeHidden();
      await layer.getByText('More details').click();
      await link.fill('javascript:alert(1)');
      await layer.getByLabel('Conference or talk').check();
      await layer.getByLabel('In person').check();
      await layer.getByLabel('Place').fill('Sala Verdi, Madrid');
      await layer.getByLabel('Description').fill('Bring:\n<b>a laptop</b> https://example.org');
      await layer.getByText('More details').click();
      await layer.getByRole('button', { name: 'Add', exact: true }).click();
      await expect(link).toBeFocused();
      await expect(link).toHaveAccessibleDescription('The link has to be a whole web address, such as https://example.com.');
      await link.fill('https://www.example.com/aurora?year=2027');
    });

    await test.step('if it cannot be saved, nothing that was chosen is lost', async () => {
      await page.route('**/opportunities/new', (route) => (route.request().method() === 'POST' ? route.abort() : route.continue()));
      await layer.getByRole('button', { name: 'Add', exact: true }).click();
      await expect(layer.getByText("That didn't save. Your text is still here, try again.")).toBeVisible();
      await expect(layer.getByLabel('Conference or talk')).toBeChecked();
      await expect(layer.getByLabel('Description')).toHaveValue('Bring:\n<b>a laptop</b> https://example.org');
      await expect(layer.getByLabel('Ends')).toHaveValue('2027-05-10');
      await page.unroute('**/opportunities/new');
    });

    await layer.getByRole('button', { name: 'Add', exact: true }).click();
    const details = page.getByRole('dialog', { name: 'Details' });
    await expect(details.getByRole('link', { name: 'www.example.com' })).toHaveAttribute('href', 'https://www.example.com/aurora?year=2027');
    await expect(details.getByRole('definition').filter({ hasText: /^(Conference or talk|In person|Sala Verdi, Madrid)$/ })).toHaveCount(3);
    await expect(details.getByText('<b>a laptop</b> https://example.org')).toBeVisible();
    await expect(details.getByRole('table', { name: 'March 2027' }).getByRole('cell', { name: '20 applications close' })).toBeVisible();

    await test.step('editing opens with everything in sight, and saving loses nothing', async () => {
      await details.getByRole('link', { name: 'Edit' }).click();
      const form = page.getByRole('dialog', { name: 'Edit' });
      await expect(form.getByRole('grid', { name: 'March 2027' })).toBeVisible();
      await expect(form.getByRole('button', { name: 'Saturday 20 March 2027, applications close' })).toBeVisible();
      await expect(form.getByLabel('Conference or talk')).toBeChecked();
      await form.getByLabel('Place').fill('Sala Grande, Madrid');
      await form.getByRole('button', { name: 'Save' }).click();
      await expect(details.getByText('Sala Grande, Madrid')).toBeVisible();
      await expect(details.getByRole('link', { name: 'www.example.com' })).toBeVisible();
      await expect(details.getByRole('definition').filter({ hasText: /^(Conference or talk|In person)$/ })).toHaveCount(2);
      await expect(details.getByText('<b>a laptop</b> https://example.org')).toBeVisible();
    });

    await test.step('on a phone there is one month, that of the Next Date', async () => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.reload();
      await expect(details.getByRole('table')).toHaveCount(1);
      await expect(details.getByRole('table', { name: 'March 2027' })).toBeVisible();
    });
  });
});
