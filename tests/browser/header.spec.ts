import { expect, test, type Page } from '@playwright/test';
import { startAtTimeline } from './account';
import { visitorAt } from './known-proxy';
import { giveMany } from './many';

const wide = { viewport: { width: 1280, height: 720 } };
const phone = { viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true };

const closing = (title: string, date: string) => ({ title, applicationWindow: { opens: null, closes: { date } }, event: null });
const header = (page: Page) => page.getByRole('banner').first();
const scrolled = (page: Page) => page.evaluate(() => window.scrollY);
const toTheEnd = (page: Page) => page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));

/** After going to the end of the page, the header is whole at the top, over everything else. */
async function staysInSight(page: Page, height: number) {
  await toTheEnd(page);
  await expect.poll(() => scrolled(page)).toBeGreaterThan(height);
  expect(await header(page).boundingBox()).toEqual({ x: 0, y: 0, width: page.viewportSize()!.width, height });
  const covered = await header(page).evaluate((element) => {
    const { width, height } = element.getBoundingClientRect();
    return [0.02, 0.5, 0.98].some((part) => !element.contains(document.elementFromPoint(width * part, height / 2)));
  });
  expect(covered).toBe(false);
}

for (const [name, screen, height, address] of [
  ['wide screen', wide, 60, '198.51.100.81'],
  ['phone', phone, 56, '198.51.100.82'],
] as const) {
  test.describe(`on a ${name}`, () => {
    test.use({ ...screen, locale: 'en-GB', timezoneId: 'Europe/Madrid', ...visitorAt(address) });

    test('the header stays at the top of the landing, and an anchor stops under it', async ({ page }) => {
      await page.goto('/en');
      await staysInSight(page, height);
      await expect(header(page)).toHaveCSS('border-bottom-width', '1px');
      const surface = await page.locator('html').evaluate((html) => getComputedStyle(html).backgroundColor);
      await expect(header(page)).toHaveCSS('background-color', surface);
      await expect(header(page).getByRole('link', { name: 'Sign in' })).toBeInViewport({ ratio: 1 });

      await test.step('also while the example Galaxy goes under it', async () => {
        // What is above everything else in it is this link, while it has the focus.
        const skip = page.getByRole('link', { name: 'Skip the example Galaxy' });
        await skip.focus();
        await skip.evaluate((link) => scrollBy({ top: link.getBoundingClientRect().top - 5, behavior: 'instant' }));
        const middle = (await skip.boundingBox())!;
        expect(middle.y + middle.height).toBeLessThan(height);
        expect(await header(page).evaluate((element, [x, y]) => element.contains(document.elementFromPoint(x, y)), [middle.x + 30, middle.y + 22] as const)).toBe(true);
      });

      await test.step('what the link of the example Galaxy leads to is not hidden', async () => {
        await page.evaluate(() => scrollTo(0, 0));
        await page.getByRole('link', { name: 'Skip the example Galaxy' }).focus();
        await page.keyboard.press('Enter');
        await expect(page).toHaveURL(/#/);
        const top = await page.evaluate(() => document.getElementById(decodeURIComponent(location.hash.slice(1)))!.getBoundingClientRect().top);
        expect(top).toBeGreaterThanOrEqual(height);
      });
    });

    test('for a person it stays over their views and hides nothing that gets the focus, and layers open over it', async ({ page }) => {
      const email = `header-${height}@example.com`;
      await startAtTimeline(page, email, `Header ${height}`);
      await giveMany(email, Array.from({ length: 30 }, (_, index) => closing(`Grant ${index}`, `2027-04-${String(index + 1).padStart(2, '0')}`)));

      await page.goto('/settings');
      await staysInSight(page, height);

      if (name === 'phone') {
        await page.goto('/');
        await staysInSight(page, height);
      }

      await test.step('getting the focus in it moves nothing', async () => {
        await toTheEnd(page);
        const before = await scrolled(page);
        for (const link of await header(page).getByRole('link').filter({ visible: true }).all()) await link.focus();
        await page.waitForTimeout(100);
        expect(await scrolled(page)).toBe(before);
      });

      await test.step('going back with the keyboard from the end', async () => {
        await page.getByRole('main').locator('a, button').filter({ visible: true }).last().focus();
        let seen = 0;
        for (; seen < 60; seen += 1) {
          await page.keyboard.press('Shift+Tab');
          const top = await page.evaluate(() => (document.activeElement!.closest('main') ? document.activeElement!.getBoundingClientRect().top : null));
          if (top === null) break;
          // With room for its outline.
          expect(top).toBeGreaterThan(height + 5);
        }
        expect(seen).toBeGreaterThan(5);
      });

      await test.step('a layer covers it', async () => {
        await toTheEnd(page);
        await page.getByRole('navigation').getByRole('link', { name: 'Add' }).click();
        await expect(page.locator('dialog:modal')).toBeVisible();
        expect(await header(page).evaluate((element) => element.contains(document.elementFromPoint(30, 30)))).toBe(false);
      });
    });

    test('the header of the Galaxy keeps its own height and has no line', async ({ page }) => {
      await startAtTimeline(page, `header-galaxy-${height}@example.com`, `Galaxy ${height}`);
      await page.goto('/galaxy');
      expect((await header(page).boundingBox())!.height).toBe(name === 'phone' ? 63 : 92);
      await expect(header(page)).toHaveCSS('border-bottom-width', '0px');
    });
  });
}
