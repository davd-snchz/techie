import { expect, test } from '@playwright/test';
import { startAtTimeline } from './account';
import { add } from './add';
import { atRest, listenToCanvas, pixelsOf, stopTheTurn, wordsDrawn } from './canvas';
import { rgb } from './colour';
import { visitorAt } from './known-proxy';

// The colours are written here and not taken from the tokens, so that changing one is noticed.
test.use({ locale: 'en-GB', timezoneId: 'Europe/Madrid', viewport: { width: 1280, height: 800 }, ...visitorAt('198.51.100.79') });

test('the day is white with grey fields, and the night keeps its colours', async ({ page }) => {
  await startAtTimeline(page, 'albers@example.com', 'Albers');
  await page.goto('/settings');
  const html = page.locator('html');
  const field = page.getByLabel('Public Name');

  await expect(html).toHaveCSS('background-color', rgb('#FFFFFF'));
  await expect(html).toHaveCSS('color', rgb('#0B0B0C'));
  await expect(field).toHaveCSS('background-color', rgb('#EFEFEF'));
  await expect(field).toHaveCSS('border-color', rgb('#5F5F5F'));

  await page.getByRole('button', { name: 'Night', exact: true }).click();
  await expect(html).toHaveCSS('background-color', rgb('#0B0B0C'));
  await expect(html).toHaveCSS('color', rgb('#F3F2EE'));
  await expect(field).toHaveCSS('background-color', rgb('#18181A'));
  await page.mouse.move(0, 0);
  await expect(field).toHaveCSS('border-color', rgb('#A5A39C'));
});

test('the Timeline has one heavy block, which is the one that speaks, and with Night chosen for all it is still apart', async ({ page }) => {
  await startAtTimeline(page, 'malevich@example.com', 'Malevich');
  await add(page, 'Hack the North', { Closes: '2027-03-10' });
  const header = page.getByRole('banner').first();
  const block = page.getByRole('main').getByRole('region', { name: 'Hack the North' });
  const footer = page.getByRole('contentinfo');
  const [ink, white] = [rgb('#0B0B0C'), rgb('#FFFFFF')];
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // It is still where it pressed "Add", which can be over the block, and then it is lighter.
  await page.mouse.move(0, 0);
  await expect(block).toHaveCSS('background-color', ink);
  await expect(footer).toHaveCSS('background-color', white);
  await expect(footer).toHaveCSS('border-top-width', '1px');

  await page.goto('/feed');
  await expect(footer).toHaveCSS('background-color', ink);

  await page.goto('/settings');
  await page.getByRole('button', { name: 'Night', exact: true }).click();
  await expect(page.locator('html')).toHaveCSS('background-color', ink);
  await page.goto('/');
  await expect(header).toHaveCSS('background-color', ink);
  await expect(header).toHaveCSS('border-bottom-color', rgb('#38383B'));
  await expect(block).toHaveCSS('background-color', rgb('#18181A'));
  await expect(block.getByText('4 days left')).toHaveCSS('color', rgb('#F0483A'));
  await block.getByRole('link', { name: 'Hack the North' }).hover();
  await expect(block).toHaveCSS('background-color', rgb('#1E1E20'));
  await expect(footer).toHaveCSS('background-color', ink);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.mouse.move(0, 0);
  await expect(block).toHaveCSS('background-color', rgb('#18181A'));
  expect(await block.boundingBox()).toMatchObject({ x: 0, y: 56, width: 390 });
});

test('the Galaxy is drawn with the same colours as always, also what steps back from the selected Star', async ({ page }) => {
  await listenToCanvas(page);
  await page.goto('/en');
  const galaxy = page.getByRole('main').getByRole('region', { name: /^The same dates/ });
  await galaxy.scrollIntoViewIfNeeded();
  await galaxy.evaluate((section) => section.scrollIntoView({ block: 'end' }));
  await expect.poll(async () => (await wordsDrawn(page)).length).toBeGreaterThan(0);
  await expect(galaxy).toHaveCSS('background-color', rgb('#0B0B0C'));
  await stopTheTurn(page);
  await atRest(page);
  expect(await pixelsOf(page, '#F3F2EE')).toBeGreaterThan(20);
  expect(await pixelsOf(page, '#38383B')).toBeGreaterThan(20);

  expect(await pixelsOf(page, '#F0483A')).toBeGreaterThan(20);

  // The first one is red, and steps back while the second one is selected.
  const second = galaxy.getByRole('list', { name: 'Opportunities' }).getByRole('button').nth(1);
  await second.press('Enter');
  await expect(second).toHaveAttribute('aria-pressed', 'true');
  await atRest(page);
  expect(await pixelsOf(page, '#5F5E5D')).toBeGreaterThan(20);
  expect(await pixelsOf(page, '#A9352C')).toBeGreaterThan(20);
  expect(await pixelsOf(page, '#F0483A')).toBe(0);
});
