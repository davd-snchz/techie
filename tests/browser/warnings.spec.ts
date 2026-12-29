import { expect, test } from '@playwright/test';
import { signUp } from './account';

test.use({ locale: 'en-GB', timezoneId: 'Europe/Madrid' });

test('what looks odd is said next to its field, can be fixed, and never prevents saving', async ({ page, context }) => {
  await page.goto('/opportunities/new');
  await signUp(page, 'dorothy@example.com', 'Dorothy');
  const form = page.getByRole('dialog', { name: 'Add an Opportunity' });
  const details = page.getByRole('dialog', { name: 'Details' });
  const title = form.getByLabel('Title');
  const [opens, closes, starts] = ['Opens', 'Closes', 'Starts'].map((name) => form.getByLabel(name, { exact: true })) as [typeof title, typeof title, typeof title];
  const add = form.getByRole('button', { name: 'Add', exact: true });

  await test.step('a date that has passed moves to the next year, with the one that begins its part', async () => {
    await closes.fill('2026-04-20');
    await expect(closes).toHaveAccessibleDescription('This date has already passed.');
    await expect(form.getByRole('status').filter({ hasText: 'This date has already passed.' })).toBeVisible();
    await form.getByRole('button', { name: 'Move it to 2027' }).click();
    await expect(closes).toHaveValue('2027-04-20');
    await expect(closes).toBeFocused();
    await expect(form.getByText('This date has already passed.')).toHaveCount(0);
    await expect(form.getByRole('button', { name: 'Tuesday 20 April 2027, applications close' })).toBeVisible();

    await closes.fill('2026-04-20');
    await opens.fill('2026-04-01');
    await form.getByRole('button', { name: 'Move both dates to the next year' }).click();
    await expect(opens).toHaveValue('2027-04-01');
    await expect(closes).toHaveValue('2027-04-20');
  });

  await test.step('its time and its zone stay', async () => {
    await form.getByRole('button', { name: 'Add time (Closes)' }).click();
    const time = form.getByRole('group', { name: 'Closes: time' });
    await time.getByLabel('Time', { exact: true }).fill('14:00');
    await time.getByLabel('Time zone').selectOption('America/New_York');
    await closes.fill('2026-04-20');
    await form.getByRole('button', { name: 'Move it to 2027' }).click();
    await expect(closes).toHaveValue('2027-04-20');
    await expect(time.getByLabel('Time', { exact: true })).toHaveValue('14:00');
    await expect(time.getByLabel('Time zone')).toHaveValue('America/New_York');
    await form.getByRole('button', { name: 'Remove time (Closes)' }).click();
  });

  await test.step('the others are said too, and it is saved with them', async () => {
    await starts.fill('2027-04-10');
    await expect(closes).toHaveAccessibleDescription('It closes after the event starts. That can be right, but check both dates.');
    await starts.fill('2029-04-10');
    await expect(closes).toHaveAccessibleDescription('');
    await expect(starts).toHaveAccessibleDescription('It is more than a year and a half away. Is 2029 the right year?');

    await title.fill('Aurora congress');
    await closes.fill('2027-03-01');
    await opens.fill('');
    await form.getByText('More details').click();
    await form.getByLabel('Link').fill('https://example.com/aurora');
    await add.click();
    await expect(details.getByText('Closed on 1 Mar')).toBeVisible();
  });
  const address = page.url();

  await test.step('a possible duplicate leads to the other one without losing what is written', async () => {
    await details.getByRole('button', { name: 'Discarded' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Discarded.' })).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByRole('navigation').getByRole('link', { name: 'Add' }).click();
    await title.fill('aurora congress');
    await starts.fill('2029-04-10');
    await expect(title).toHaveAccessibleDescription('You already have one with this title and one of these dates, and it is discarded.');

    await form.getByText('More details').click();
    await form.getByLabel('Link').fill('http://www.example.com/aurora/');
    await expect(form.getByLabel('Link')).toHaveAccessibleDescription(
      'You already have one with this link, and it is discarded: “Aurora congress”.',
    );
    await expect(title).toHaveAccessibleDescription('');
    const [other] = await Promise.all([context.waitForEvent('page'), form.getByRole('link', { name: 'See it, in another tab' }).click()]);
    await expect(other).toHaveURL(address);
    await expect(other.getByRole('heading', { name: 'Aurora congress' })).toBeVisible();
    await other.close();

    await expect(title).toHaveValue('aurora congress');
    await add.click();
    await expect(details.getByRole('heading', { name: 'aurora congress' })).toBeVisible();
  });

  await test.step('"Duplicate" also says any other that is not its original', async () => {
    await details.getByRole('button', { name: 'More' }).click();
    await page.getByRole('link', { name: 'Duplicate' }).click();
    const copy = page.getByRole('dialog', { name: 'Duplicate' });
    await expect(copy.getByLabel('Link')).toHaveAccessibleDescription(/discarded: “Aurora congress”/);
  });
});

test('"Duplicate" does not take its original for a possible duplicate, and says that its dates have passed', async ({ page }) => {
  await page.goto('/opportunities/new');
  await signUp(page, 'katherine@example.com', 'Katherine');
  await page.getByLabel('Title').fill('Aurora scholarship');
  await page.getByLabel('Closes').fill('2027-03-01');
  await page.getByText('More details').click();
  await page.getByLabel('Link').fill('https://example.com/aurora');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Details' })).toBeVisible();

  await page.goto(`${page.url()}/duplicate`);
  const copy = page.getByRole('dialog', { name: 'Duplicate' });
  await expect(copy.getByLabel('Link')).toHaveValue('https://example.com/aurora');
  await expect(copy.getByText('You already have one')).toHaveCount(0);
  await copy.getByRole('button', { name: 'Move it to 2028' }).click();
  await copy.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Details' }).getByText('361 days left')).toBeVisible();
});
