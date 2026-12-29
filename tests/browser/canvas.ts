import type { Page } from '@playwright/test';

/** What a canvas has been asked to draw. */
type Drawn = { times: number; words: string[] };
type WithDrawn = typeof globalThis & { drawn: Drawn };

/** Listens to the canvas of every page from here on, because its words cannot be read from outside. */
export async function listenToCanvas(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const drawn: Drawn = { times: 0, words: [] };
    (globalThis as WithDrawn).drawn = drawn;
    const { clearRect, fillText } = CanvasRenderingContext2D.prototype;
    // Each drawing starts by clearing the whole canvas.
    CanvasRenderingContext2D.prototype.clearRect = function (...area) {
      drawn.times += 1;
      drawn.words = [];
      return clearRect.apply(this, area);
    };
    CanvasRenderingContext2D.prototype.fillText = function (text, ...where) {
      drawn.words.push(text);
      return fillText.call(this, text, ...where);
    };
  });
}

/** The words of the last drawing, in the order they were written. */
export const wordsDrawn = (page: Page) => page.evaluate(() => (globalThis as WithDrawn).drawn.words);

/** How many times it has been drawn. */
export const timesDrawn = (page: Page) => page.evaluate(() => (globalThis as WithDrawn).drawn.times);

/** How many of its pixels have a colour, such as `#F0483A`. */
export const pixelsOf = (page: Page, colour: string) =>
  page.locator('canvas').evaluate((canvas: HTMLCanvasElement, hex) => {
    const [red, green, blue] = [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
    let pixels = 0;
    for (let at = 0; at < data.length; at += 4) if (data[at] === red && data[at + 1] === green && data[at + 2] === blue) pixels += 1;
    return pixels;
  }, colour);
