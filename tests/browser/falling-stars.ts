import type { Page } from '@playwright/test';
import { listenToCanvas } from './canvas';

type WithStars = typeof globalThis & { starsNow: number; starsDrawn: number[] };

/** Listens to the canvas, and counts the Stars in each drawing from here on. While none is selected or pulled, only they are filled as shapes. */
export async function watchStars(page: Page): Promise<void> {
  await listenToCanvas(page);
  await page.addInitScript(() => {
    const watched = globalThis as WithStars;
    watched.starsNow = 0;
    watched.starsDrawn = [];
    const { clearRect, fill } = CanvasRenderingContext2D.prototype;
    // Each drawing starts by clearing the whole canvas.
    CanvasRenderingContext2D.prototype.clearRect = function (...area) {
      watched.starsNow = 0;
      // Once it is whole.
      queueMicrotask(() => {
        if (watched.starsDrawn.at(-1) !== watched.starsNow) watched.starsDrawn.push(watched.starsNow);
      });
      return clearRect.apply(this, area);
    };
    CanvasRenderingContext2D.prototype.fill = function (this: CanvasRenderingContext2D, ...what: unknown[]) {
      if (what[0] instanceof Path2D) watched.starsNow += 1;
      return (fill as (...what: unknown[]) => void).apply(this, what);
    };
  });
}

/** How many Stars there have been since the page was loaded, each time that it changed, without what is drawn before there is any. */
export const starsDrawn = (page: Page) => page.evaluate(() => (globalThis as WithStars).starsDrawn.filter((stars, index) => stars > 0 || index > 0));
