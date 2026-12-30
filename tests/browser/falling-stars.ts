import { expect, type Page } from '@playwright/test';

type Watched = { times: number; now: number; stars: number[] };
type WithWatched = typeof globalThis & { watched: Watched };

/** Counts the Stars in each drawing of the canvas, from here on. Nothing else is filled as a shape while none is selected. */
export async function watchStars(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const watched: Watched = { times: 0, now: 0, stars: [] };
    (globalThis as WithWatched).watched = watched;
    const { clearRect, fill } = CanvasRenderingContext2D.prototype;
    // Each drawing starts by clearing the whole canvas.
    CanvasRenderingContext2D.prototype.clearRect = function (...area) {
      watched.times += 1;
      watched.now = 0;
      // Once it is whole.
      queueMicrotask(() => {
        if (watched.stars.at(-1) !== watched.now) watched.stars.push(watched.now);
      });
      return clearRect.apply(this, area);
    };
    CanvasRenderingContext2D.prototype.fill = function (this: CanvasRenderingContext2D, ...what: unknown[]) {
      if (what[0] instanceof Path2D) watched.now += 1;
      return (fill as (...what: unknown[]) => void).apply(this, what);
    };
  });
}

/** How many Stars there have been since the page was loaded, each time that it changed, without what is drawn before there is any. */
export const starsDrawn = (page: Page) => page.evaluate(() => (globalThis as WithWatched).watched.stars.filter((stars, index) => stars > 0 || index > 0));

/** Waits until two looks in a row find nothing drawn in between. */
export async function atRest(page: Page): Promise<void> {
  let before = -1;
  await expect
    .poll(
      async () => {
        const times = await page.evaluate(() => (globalThis as WithWatched).watched.times);
        const rests = times === before;
        before = times;
        return rests;
      },
      { intervals: [400] },
    )
    .toBe(true);
}
