import { expect, test } from 'vitest';
import { grow, lengthOf, type Growths } from './grow';

/** What is seen in some seconds, at so many frames a second, while one of them comes out. */
function after(seconds: number, frames: number, begin: Growths<string>, out?: string) {
  const seen = [begin];
  for (let frame = 0; frame < seconds * frames; frame++) seen.push(grow(seen.at(-1)!, out, 1 / frames));
  return seen;
}

const out = (id: string): Growths<string> => new Map([[id, { grown: 1, speed: 0 }]]);
const pathOf = (id: string, seen: Growths<string>[]) => seen.map((growths) => growths.get(id)?.grown ?? 0);

test('its length goes from the one at rest to the one of what speaks', () => {
  expect(lengthOf({ length: 60 }, 0)).toBe(60);
  expect(lengthOf({ length: 60 }, 0.5)).toBe(100);
  expect(lengthOf({ length: 60 }, 1)).toBe(140);
});

test('it comes out with a soft spring, a little beyond its place, and stays there', () => {
  for (const frames of [30, 60, 144]) {
    const path = pathOf('one', after(1, frames, new Map(), 'one'));
    expect(path[0]).toBe(0);
    expect(Math.max(...path)).toBeGreaterThan(1.02);
    expect(Math.max(...path)).toBeLessThan(1.08);
    expect(path.at(-1)).toBe(1);
  }
});

test('the one before goes back while the new one comes out, with no bounce that can be seen', () => {
  const seen = after(1, 60, out('before'), 'new');
  const [before, next] = [pathOf('before', seen), pathOf('new', seen)];
  expect(before[6]).toBeLessThan(0.9);
  expect(before[6]).toBeGreaterThan(0.1);
  expect(next[6]).toBeGreaterThan(0.1);
  expect(Math.min(...before)).toBeGreaterThan(-0.02);
  // At rest, there is nothing to remember of it.
  expect([...seen.at(-1)!.keys()]).toEqual(['new']);
});

test('either way can be interrupted with no jump', () => {
  const comingOut = after(0.1, 60, new Map(), 'one');
  const back = after(0.1, 60, comingOut.at(-1)!);
  const outAgain = after(1, 60, back.at(-1)!, 'one');
  const path = pathOf('one', [...comingOut, ...back.slice(1), ...outAgain.slice(1)]);
  path.slice(1).forEach((grown, index) => expect(Math.abs(grown - path[index]!)).toBeLessThan(0.15));
  expect(path.at(-1)).toBe(1);
});

test('once all have arrived nothing changes any more', () => {
  const still = out('one');
  expect(grow(still, 'one', 1 / 60)).toBe(still);
  const none: Growths<string> = new Map();
  expect(grow(none, undefined, 1 / 60)).toBe(none);
});

test('a page that was stopped for a while does not throw it out of place', () => {
  const grown = grow(new Map(), 'one', 60).get('one')!.grown;
  expect(grown).toBeGreaterThan(0);
  expect(grown).toBeLessThan(1);
});
