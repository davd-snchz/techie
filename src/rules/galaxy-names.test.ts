import { expect, test } from 'vitest';
import { placeNames, type Box, type Name, type Side } from './galaxy-names';

/** The centre of the screen is 0. */
const screen: Box = { left: -200, top: -200, right: 200, bottom: 200 };
const name = (x: number, y: number): Name => ({ x, y, gap: 10, width: 100, height: 30 });
const around = (x: number, y: number, reach = 5): Box => ({ left: x - reach, top: y - reach, right: x + reach, bottom: y + reach });

function sides(names: Name[], { stars = [], lines = [], closed = [], before = [] }: { stars?: Box[]; lines?: Box[]; closed?: Box[]; before?: (Side | undefined)[] } = {}) {
  return placeNames(names, { screen, stars, lines, closed, before }).map((placed) => placed?.side ?? null);
}

test('a name goes to the right of its Star, and where it does not fit, to another side', () => {
  expect(placeNames([name(0, 0)], { screen, stars: [], closed: [], before: [] })).toEqual([
    { side: 'right', box: { left: 10, top: -15, right: 110, bottom: 15 } },
  ]);
  expect(sides([name(150, 0)])).toEqual(['left']);
  // Neither side has 100 free.
  expect(sides([name(0, 0)], { stars: [around(60, 0), around(-60, 0)] })).toEqual(['below']);
  expect(sides([name(0, 0)], { stars: [around(60, 0), around(-60, 0), around(0, 25)] })).toEqual(['above']);
  // The corners are the last resort.
  expect(sides([name(0, 0)], { stars: [around(60, 0), around(-60, 0), around(0, 25), around(0, -25)] })).toEqual(['below-right']);
});

/** On every side, and on every corner. */
const walls = [around(60, 0), around(-60, 0), around(0, 25), around(0, -25), around(70, 25), around(70, -25), around(-70, 25), around(-70, -25)];

test('no name is over another one, and the one that comes first chooses', () => {
  expect(sides([name(0, 0), name(120, 10)])).toEqual(['right', 'below']);
});

test('a name that does not fit is left out, and those after it are still written', () => {
  expect(sides([name(0, -150), name(0, 0), name(0, 150)], { stars: walls })).toEqual(['right', null, 'right']);
});

test('the first one is always written, even over another Star, but not over the Black Hole', () => {
  expect(sides([name(0, 0)], { stars: walls })).toEqual(['right']);
  expect(sides([name(0, 0)], { stars: walls, closed: [around(60, 0, 40)] })).toEqual(['left']);
});

test('if it has to be over others, it is over as few as it can', () => {
  const stars = [...walls, ...walls.filter(({ left }) => left > -60)];
  expect(sides([name(0, 0)], { stars })).toEqual(['left']);
});

test('if the first one is out of the screen, its name stays at the edge, on that side', () => {
  const [placed] = placeNames([name(900, 40)], { screen, stars: [], closed: [], before: [] });
  expect(placed?.box).toEqual({ left: 100, top: 25, right: 200, bottom: 55 });
  expect(sides([name(0, 0), name(900, 40)])).toEqual(['right', null]);
});

test('no name is over a line, but the first one is over it before it is over a Star', () => {
  const line = [around(60, 0), around(60, 2), around(60, 4)];
  expect(sides([name(0, 0)], { lines: line })).toEqual(['left']);
  expect(sides([name(0, 0)], { lines: line, stars: walls.slice(1) })).toEqual(['right']);
  expect(sides([name(0, -150), name(0, 0)], { lines: line, stars: walls.slice(1) })).toEqual(['right', null]);
});

test('at the edge it is not over its own Star either', () => {
  // On both sides it goes out of the screen, and above and below there are others.
  const [placed] = placeNames([name(110, 0)], { screen: { ...screen, left: 20 }, stars: walls.map((wall) => ({ ...wall, left: 20, right: 200 })), closed: [], before: [] });
  expect(placed!.box.bottom <= -5 || placed!.box.top >= 5 || placed!.box.right <= 105 || placed!.box.left >= 115).toBe(true);
});

test('at the edge it also goes around the buttons', () => {
  const buttons = { left: 150, top: 100, right: 200, bottom: 200 };
  const [placed] = placeNames([name(900, 900)], { screen, stars: [], closed: [buttons], before: [] });
  expect(placed?.box).toEqual({ left: 50, top: 170, right: 150, bottom: 200 });
});

test('a name keeps its side while it fits there, so that it does not jump', () => {
  expect(sides([name(0, 0)], { before: ['above'] })).toEqual(['above']);
  expect(sides([name(0, -190)], { before: ['above'] })).toEqual(['below']);
});
