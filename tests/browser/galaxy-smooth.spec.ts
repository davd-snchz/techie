import { expect, test, type Page } from '@playwright/test';
import tokens from '../../brand/tokens.json' with { type: 'json' };
import { startAtTimeline } from './account';
import { listenToCanvas, pixelsOf, shapesDrawn, timesDrawn, wordsDrawn } from './canvas';
import { visitorAt } from './known-proxy';
import { giveMany } from './many';

const density = 2;
test.use({ locale: 'en-GB', timezoneId: 'Europe/Madrid', viewport: { width: 1280, height: 800 }, deviceScaleFactor: density, ...visitorAt('198.51.100.56') });

type WithFrames = typeof globalThis & { frameTakes: number };

/** From here on, every frame says that it took as long as it is told, however fast the computer is. */
async function chooseFrames(page: Page, milliseconds: number) {
  await page.addInitScript((first) => {
    const page = globalThis as WithFrames;
    page.frameTakes = first;
    const ask = page.requestAnimationFrame.bind(page);
    let [real, said] = [0, 0];
    page.requestAnimationFrame = (then) =>
      ask((time) => {
        // All the ones of a frame are told the same.
        if (time !== real) [real, said] = [time, said + page.frameTakes];
        then(said);
      });
  }, milliseconds);
}
const framesTake = (page: Page, milliseconds: number) => page.evaluate((now) => void ((globalThis as WithFrames).frameTakes = now), milliseconds);

const pixelsAcross = (page: Page) => page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => canvas.width);
/** Lets so many drawings go by. */
async function drawings(page: Page, many: number) {
  const before = await timesDrawn(page);
  await expect.poll(() => timesDrawn(page), { timeout: 30_000 }).toBeGreaterThan(before + many);
}
const isTurning = async (page: Page) => {
  const before = await timesDrawn(page);
  await page.waitForTimeout(400);
  return (await timesDrawn(page)) > before;
};

test('when it cannot keep up it drops sharpness and last the turn, never the Stars, the names or the red', async ({ page }) => {
  test.slow();
  await listenToCanvas(page);
  await chooseFrames(page, 1000 / 60);
  await startAtTimeline(page, 'vera.slow@example.com', 'Vera Slow');
  const closing = (title: string, date: string) => ({ title, category: 'scholarship' as const, applicationWindow: { opens: null, closes: { date } }, event: null });
  await giveMany('vera.slow@example.com', [closing('Aurora grant', '2027-03-09'), closing('Comet course', '2027-03-13')]);
  await page.goto('/galaxy');
  await expect.poll(async () => (await shapesDrawn(page)).length).toBe(2);

  await test.step('smooth, it is as sharp as the screen', async () => {
    await drawings(page, 250);
    expect(await pixelsAcross(page)).toBe(1280 * density);
  });

  await test.step('at 30 frames a second it is less sharp, and still turns', async () => {
    await framesTake(page, 1000 / 30);
    await expect.poll(() => pixelsAcross(page), { timeout: 30_000 }).toBe(1280 * 1.5);
    await drawings(page, 200);
    expect(await isTurning(page)).toBe(true);
  });

  await test.step('under 28 it no longer turns, with everything that matters in its place', async () => {
    await framesTake(page, 1000 / 20);
    await expect.poll(() => isTurning(page), { timeout: 30_000 }).toBe(false);
    expect(await shapesDrawn(page)).toHaveLength(2);
    expect(await wordsDrawn(page)).toEqual(expect.arrayContaining(['Aurora grant', 'Comet course']));
    expect(await pixelsOf(page, tokens.color['edge-on-ink'].$value)).toBeGreaterThan(20);
  });

  await test.step('it does not say so, a hand still turns it, and asking for the turn tries it again', async () => {
    await framesTake(page, 1000 / 60);
    const before = await shapesDrawn(page);
    await page.mouse.move(100, 600);
    await page.mouse.down();
    await page.mouse.move(300, 600, { steps: 5 });
    await page.mouse.up();
    await expect.poll(() => shapesDrawn(page)).not.toEqual(before);
    await expect.poll(() => isTurning(page)).toBe(false);
    await page.getByRole('button', { name: 'Stop the turn' }).click();
    await page.getByRole('button', { name: 'Turn again' }).click();
    await drawings(page, 100);
    expect(await isTurning(page)).toBe(true);
    expect(await pixelsAcross(page)).toBe(1280 * 1.5);
  });
});

test('the page that measures it is not in what production serves', async ({ page }) => {
  expect((await page.goto('/measure'))!.status()).toBe(404);
});
