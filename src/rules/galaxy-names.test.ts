import { expect, test } from 'vitest';
import { placeNames, type Box, type Name, type Side } from './galaxy-names';

/** The centre of the screen is 0. */
const screen: Box = { left: -200, top: -200, right: 200, bottom: 200 };
const name = (x: number, y: number): Name => ({ x, y, gap: 10, width: 100, height: 30 });
const around = (x: number, y: number, reach = 5): Box => ({ left: x - reach, top: y - reach, right: x + reach, bottom: y + reach });

function sides(names: Name[], { stars = [], closed = [], before = [] }: { stars?: Box[]; closed?: Box[]; before?: (Side | undefined)[] } = {}) {
  return placeNames(names, { screen, stars, closed, before }).map((placed) => placed?.side ?? null);
}

test('a name goes to the right of its Star, and where it does not fit, to another side', () => {
  expect(placeNames([name(0, 0)], { screen, stars: [], closed: [], before: [] })).toEqual([
    { side: 'right', box: { left: 10, top: -15, right: 110, bottom: 15 } },
  ]);
  expect(sides([name(150, 0)])).toEqual(['left']);
  // Neither side has 100 free.
  expect(sides([name(0, 0)], { stars: [around(60, 0), around(-60, 0)] })).toEqual(['below']);
  expect(sides([name(0, 0)], { stars: [around(60, 0), around(-60, 0), around(0, 25)] })).toEqual(['above']);
});

test('no name is over another one, and the one that comes first chooses', () => {
  expect(sides([name(0, 0), name(120, 10)])).toEqual(['right', 'below']);
});

test('a name that does not fit is left out, and those after it are still written', () => {
  const stars = [around(60, 0), around(-60, 0), around(0, 25), around(0, -25)];
  expect(sides([name(0, -150), name(0, 0), name(0, 150)], { stars })).toEqual(['right', null, 'right']);
});

test('the first one is always written, even over another Star, but not over the Black Hole', () => {
  const stars = [around(60, 0), around(-60, 0), around(0, 25), around(0, -25)];
  expect(sides([name(0, 0)], { stars })).toEqual(['right']);
  expect(sides([name(0, 0)], { stars, closed: [around(60, 0, 40)] })).toEqual(['left']);
});

test('if the first one is out of the screen, its name stays at the edge, on that side', () => {
  const [placed] = placeNames([name(900, 40)], { screen, stars: [], closed: [], before: [] });
  expect(placed?.box).toEqual({ left: 100, top: 25, right: 200, bottom: 55 });
  expect(sides([name(0, 0), name(900, 40)])).toEqual(['right', null]);
});

test('a name keeps its side while it fits there, so that it does not jump', () => {
  expect(sides([name(0, 0)], { before: ['above'] })).toEqual(['above']);
  expect(sides([name(0, -190)], { before: ['above'] })).toEqual(['below']);
});
