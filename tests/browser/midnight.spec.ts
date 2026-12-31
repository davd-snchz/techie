import { expect, test } from '@playwright/test';
import { startAtTimeline } from './account';
import { visitorAt } from './known-proxy';
import { giveMany } from './many';
import { startWithOwnClock } from './own-clock';

test.use({ locale: 'en-GB', timezoneId: 'Europe/Madrid', viewport: { width: 360, height: 740 }, ...visitorAt('198.51.100.70') });

test('a Timeline left open counts from the new day, at midnight and when the person comes back to it', async ({ page }) => {
  const email = 'wendelin@example.com';
  await startAtTimeline(page, email, 'Wendelin');
  await giveMany(email, [{ title: 'Aurora grant', applicationWindow: { opens: null, closes: { date: '2027-03-12' } }, event: null }]);
  // Half an hour before midnight in Madrid.
  const techie = await startWithOwnClock('2027-03-06T22:30:00Z');
  try {
    await page.clock.install();
    await page.goto(techie.url);
    // Until the page answers, it also has the view of a wide screen, hidden.
    const count = page.getByRole('main').getByRole('region').filter({ visible: true });
    const today = page.getByText(/^Today, /).filter({ visible: true });
    await expect(count).toContainText('6 days left');
    await expect(today).toHaveText('Today, Sat 6 Mar 2027');

    await techie.setClock('2027-03-06T23:00:00Z');
    await page.clock.fastForward('30:00');
    await expect(count).toContainText('5 days left');
    await expect(today).toHaveText('Today, Sun 7 Mar 2027');

    // A computer that sleeps wakes up the next day, and its timers have not counted.
    await techie.setClock('2027-03-08T07:00:00Z');
    await page.clock.setSystemTime(Date.now() + 33 * 60 * 60 * 1000);
    await expect(count).toContainText('5 days left');
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(count).toContainText('4 days left');
  } finally {
    await techie.stop();
  }
});
