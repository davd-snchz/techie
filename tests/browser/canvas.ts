import { expect, type Page } from '@playwright/test';

/** What a canvas has been asked to draw. Every place is from its corner, because the page may move under what is still. */
type Drawn = { times: number; words: string[]; places: { x: number; y: number }[]; shapes: { x: number; y: number }[]; rounds: { x: number; y: number; radius: number }[] };
type WithDrawn = typeof globalThis & { drawn: Drawn };

/** Listens to the canvas of every page from here on, because its words cannot be read from outside. */
export async function listenToCanvas(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const drawn: Drawn = { times: 0, words: [], places: [], shapes: [], rounds: [] };
    (globalThis as WithDrawn).drawn = drawn;
    const { arc, clearRect, fill, fillText } = CanvasRenderingContext2D.prototype;
    // Each drawing starts by clearing the whole canvas.
    CanvasRenderingContext2D.prototype.clearRect = function (...area) {
      drawn.times += 1;
      drawn.words = [];
      drawn.places = [];
      drawn.shapes = [];
      drawn.rounds = [];
      return clearRect.apply(this, area);
    };
    const inCanvas = (context: CanvasRenderingContext2D, at: { x: number; y: number }) => {
      const { x, y } = context.getTransform().transformPoint(at);
      const density = context.canvas.width / context.canvas.getBoundingClientRect().width;
      return { x: x / density, y: y / density };
    };
    // A Star is drawn around its middle.
    CanvasRenderingContext2D.prototype.fill = function (this: CanvasRenderingContext2D, ...what: unknown[]) {
      if (what[0] instanceof Path2D) drawn.shapes.push(inCanvas(this, { x: 0, y: 0 }));
      return (fill as (...what: unknown[]) => void).apply(this, what);
    };
    CanvasRenderingContext2D.prototype.arc = function (x, y, radius, ...angles) {
      drawn.rounds.push({ ...inCanvas(this, { x, y }), radius });
      return arc.call(this, x, y, radius, ...angles);
    };
    CanvasRenderingContext2D.prototype.fillText = function (text, ...where) {
      drawn.words.push(text);
      drawn.places.push(inCanvas(this, { x: where[0], y: where[1] }));
      return fillText.call(this, text, ...where);
    };
  });
}

/** The words of the last drawing, in the order they were written. */
export const wordsDrawn = (page: Page) => page.evaluate(() => (globalThis as WithDrawn).drawn.words);

/** From the corner of the canvas to the page, where it is now. */
async function onPage<Place extends { x: number; y: number }>(page: Page, places: Place[]): Promise<Place[]> {
  const { left, top } = await page.locator('canvas').evaluate((canvas) => {
    const { left, top } = canvas.getBoundingClientRect();
    return { left, top };
  });
  return places.map((place) => ({ ...place, x: left + place.x, y: top + place.y }));
}

/** Where some words of the last drawing begin, on the page. */
export async function placeOf(page: Page, words: string): Promise<{ x: number; y: number }> {
  const place = await page.evaluate((wanted) => {
    const { words, places } = (globalThis as WithDrawn).drawn;
    return places[words.indexOf(wanted)];
  }, words);
  if (!place) throw new Error(`“${words}” is not drawn`);
  return (await onPage(page, [place]))[0]!;
}

/** Where the shapes of the last drawing are, on the page: the Stars, and while one is pulled, also the mark in its place. */
export const shapesDrawn = async (page: Page) => onPage(page, await page.evaluate(() => (globalThis as WithDrawn).drawn.shapes));

const roundsDrawn = async (page: Page) => onPage(page, await page.evaluate(() => (globalThis as WithDrawn).drawn.rounds));

/** The Black Hole, on the page. */
export const holeDrawn = async (page: Page) => (await roundsDrawn(page))[0]!;

/** The ring around what has the keyboard, on the page, if it is drawn. The first round thing is always the Black Hole. */
export const ringDrawn = async (page: Page) => (await roundsDrawn(page))[1] ?? null;

/** How many times it has been drawn. */
export const timesDrawn = (page: Page) => page.evaluate(() => (globalThis as WithDrawn).drawn.times);

/** Stops the turn, for what is easier to see when it is still. The browser remembers it. */
export const stopTheTurn = (page: Page) => page.getByRole('button', { name: 'Stop the turn' }).click();

/** Waits until two looks in a row find nothing drawn in between. */
export async function atRest(page: Page): Promise<void> {
  let before = -1;
  await expect
    .poll(async () => {
      const times = await timesDrawn(page);
      const rests = times === before;
      before = times;
      return rests;
    }, { intervals: [300] })
    .toBe(true);
}

/** How many of its pixels have a colour, such as `#F0483A`. */
export const pixelsOf = (page: Page, colour: string) =>
  page.locator('canvas').evaluate((canvas: HTMLCanvasElement, hex) => {
    const [red, green, blue] = [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
    let pixels = 0;
    for (let at = 0; at < data.length; at += 4) if (data[at] === red && data[at + 1] === green && data[at + 2] === blue) pixels += 1;
    return pixels;
  }, colour);
