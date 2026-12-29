import { expect, test, type Page } from '@playwright/test';
import tokens from '../../brand/tokens.json' with { type: 'json' };
import { signUp } from './account';
import { rgb } from './colour';

const red = rgb(tokens.color.edge.$value);

test.use({ locale: 'en-GB', timezoneId: 'Europe/Madrid', viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });

/** Adds an Opportunity from the bar and goes back to the Timeline. */
async function add(page: Page, title: string, dates: Partial<Record<'Opens' | 'Closes' | 'Starts' | 'Ends', string>>, facts?: { closesAt: string; link: string; category: string; place: string }) {
  await page.getByRole('navigation').getByRole('link', { name: 'Add' }).click();
  await page.getByLabel('Title').fill(title);
  for (const [field, day] of Object.entries(dates)) await page.getByLabel(field, { exact: true }).fill(day);
  if (facts) {
    await page.getByRole('button', { name: 'Add time (Closes)' }).click();
    await page.getByLabel('Time', { exact: true }).fill(facts.closesAt);
    await page.getByText('More details').click();
    await page.getByLabel('Link').fill(facts.link);
    await page.getByLabel(facts.category).check();
    await page.getByLabel('Place').fill(facts.place);
  }
  await page.getByRole('dialog').getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Details' })).toBeVisible();
  await page.getByRole('link', { name: 'Close' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

test('a person on a phone sees what is next, opens a branch and filters', async ({ page }) => {
  await page.goto('/sign-in');
  await signUp(page, 'hedy@example.com', 'Hedy');
  const main = page.getByRole('main');
  const branch = (words: string) => main.getByRole('button', { name: words });

  await test.step('an empty Timeline says so and offers to add, and the navigation has only what exists', async () => {
    await expect(main.getByText('Nothing here yet.')).toBeVisible();
    await expect(main.getByRole('link')).toHaveText(['Add', 'Connect your AI']);
    const bar = page.getByRole('navigation');
    await expect(bar.getByRole('link')).toHaveText(['Timeline', 'Galaxy', 'Add', 'Settings']);
    await expect(bar.getByRole('link', { name: 'Timeline' })).toHaveAttribute('aria-current', 'page');
  });

  await add(page, 'Summer school', { Closes: '2027-05-10' }, { closesAt: '17:00', link: 'https://www.example.com/summer', category: 'Course', place: 'Turin' });
  await add(page, 'Hack the North', { Closes: '2027-03-10', Starts: '2027-04-10', Ends: '2027-04-12' });

  await test.step('what is saved is there at once, the one with the least time left first', async () => {
    await expect(main.getByText('Nothing here yet.')).toBeHidden();
    await expect(main.getByRole('listitem').first()).toContainText('4 days left');
    await expect(main.getByText('4 days left')).toHaveCSS('color', red);
    await expect(main.getByRole('heading', { level: 2 })).toHaveText(['This week', 'April', 'May']);
    await expect(main.getByText('Nothing for 4 weeks')).toHaveCount(2);
    await expect(main.getByRole('link', { name: 'See details' })).toHaveCount(1);
    await expect(main.getByText('Turin')).toHaveCount(0);
  });

  await test.step('touching a branch opens it in place, and its details open over the Timeline', async () => {
    const summer = branch('Summer school');
    await expect(summer).toContainText('65 days left');
    await expect(summer).toContainText('Mon 10 May 2027, 17:00');
    await expect(summer).toHaveAttribute('aria-expanded', 'false');
    await summer.tap();
    await expect(summer).toHaveAttribute('aria-expanded', 'true');

    // The other dates of the one that is touched are underlined, wherever they are.
    const hack = branch('Hack the North').first().getByText('Hack the North');
    await expect(hack).not.toHaveCSS('text-decoration-line', 'underline');
    await main.getByText('4 days left').tap();
    await expect(hack).toHaveCSS('text-decoration-line', 'underline');
    await expect(summer).toHaveAttribute('aria-expanded', 'false');
    await summer.tap();

    const opened = main.getByRole('listitem').filter({ hasText: 'Summer school' });
    await expect(opened.getByText('Course')).toBeVisible();
    await expect(opened.getByText('Turin')).toBeVisible();
    await expect(opened.getByRole('link', { name: 'Open website' })).toHaveAttribute('href', 'https://www.example.com/summer');
    const seeDetails = opened.getByRole('link', { name: 'See details' });
    const details = page.getByRole('dialog', { name: 'Details' });
    const close = details.getByRole('link', { name: 'Close' });

    // While the branch is still opening, Playwright scrolls the page to look for the button, which a finger does not.
    await page.evaluate(() => Promise.all(document.getAnimations().map(({ finished }) => finished)));
    await seeDetails.scrollIntoViewIfNeeded();
    const before = await page.evaluate(() => window.scrollY);
    expect(before).toBeGreaterThan(0);
    await seeDetails.tap();
    await expect(details.getByRole('heading', { name: 'Summer school' })).toBeVisible();
    await close.tap();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(await page.evaluate(() => window.scrollY)).toBe(before);

    // Applying takes a heading and an empty stretch away, so from here the page is shorter.
    await seeDetails.tap();
    await details.getByRole('button', { name: 'Applied' }).tap();
    await expect(page.getByRole('status')).toContainText('Applied.');
    await close.tap();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(main.getByRole('heading', { level: 2 })).toHaveText(['This week', 'April', 'No rush']);
    await expect(summer).toContainText('Applied');
  });

  await test.step('the filter offers all, pending or applied', async () => {
    const show = page.getByRole('group', { name: 'Show' });
    await expect(show.getByRole('button')).toHaveText(['All', 'Pending', 'Applied']);
    await show.getByRole('button', { name: 'Applied' }).tap();
    await expect(main.getByText('Hack the North')).toHaveCount(0);
    await expect(main.getByRole('listitem').first()).toContainText('Summer school');
    await expect(main.getByRole('listitem').first()).toContainText('Mon 10 May 2027, 17:00');
    await show.getByRole('button', { name: 'Pending' }).tap();
    await expect(main.getByText('Hack the North')).toHaveCount(3);
    await expect(main.getByText('Summer school')).toHaveCount(0);
  });
});
