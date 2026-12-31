import { expect, test } from 'vitest';
import { nearer, wheelLeads, wheelTurn } from './wheel';

const wheel = { deltaX: 0, deltaY: 0, deltaMode: 0, ctrlKey: false, shiftKey: false };
const longAgo = Infinity;

test('turning the wheel down moves the line towards the future, and up towards today', () => {
  expect(wheelTurn({ ...wheel, deltaY: 100 }, 1000)).toBe(100);
  expect(wheelTurn({ ...wheel, deltaY: -100 }, 1000)).toBe(-100);
});

test('a wheel that counts in lines or in whole screens moves it too', () => {
  expect(wheelTurn({ ...wheel, deltaY: 3, deltaMode: 1 }, 1000)).toBe(96);
  expect(wheelTurn({ ...wheel, deltaY: -1, deltaMode: 2 }, 1000)).toBe(-1000);
});

test('a gesture that is already sideways and the zoom of the browser are not for it', () => {
  expect(wheelTurn({ ...wheel, deltaX: 30, deltaY: 10 }, 1000)).toBeNull();
  expect(wheelTurn({ ...wheel, deltaX: -30, deltaY: 10 }, 1000)).toBeNull();
  expect(wheelTurn({ ...wheel, deltaY: 100, shiftKey: true }, 1000)).toBeNull();
  expect(wheelTurn({ ...wheel, deltaY: 100, ctrlKey: true }, 1000)).toBeNull();
  // A finger is never quite straight.
  expect(wheelTurn({ ...wheel, deltaX: 3, deltaY: 40 }, 1000)).toBe(40);
});

test('the wheel takes the line as far as it turns, and never past its ends', () => {
  expect(wheelLeads({ at: 200, end: 900, by: 100, quiet: longAgo })).toBe(300);
  expect(wheelLeads({ at: 850, end: 900, by: 100, quiet: longAgo })).toBe(900);
  expect(wheelLeads({ at: 50, end: 900, by: -100, quiet: longAgo })).toBe(0);
  // However softly it is turned.
  expect(wheelLeads({ at: 200, end: 900, by: 0.4, quiet: longAgo })).toBe(200.4);
});

test('at an end the page goes on, and the other way the line does', () => {
  expect(wheelLeads({ at: 900, end: 900, by: 100, quiet: longAgo })).toBeNull();
  expect(wheelLeads({ at: 0, end: 900, by: -100, quiet: longAgo })).toBeNull();
  expect(wheelLeads({ at: 900, end: 900, by: -100, quiet: longAgo })).toBe(800);
  expect(wheelLeads({ at: 0, end: 900, by: 100, quiet: longAgo })).toBe(100);
  // Browsers round where the line is.
  expect(wheelLeads({ at: 899.4, end: 900, by: 100, quiet: longAgo })).toBeNull();
});

test('a line that fits whole always lets the page go', () => {
  expect(wheelLeads({ at: 0, end: 0, by: 100, quiet: longAgo })).toBeNull();
  expect(wheelLeads({ at: 0, end: 0, by: -100, quiet: longAgo })).toBeNull();
});

test('the push that reaches an end stays there, and a new one, a quarter of a second later, moves the page', () => {
  expect(wheelLeads({ at: 900, end: 900, by: 100, quiet: 16 })).toBe(900);
  expect(wheelLeads({ at: 0, end: 900, by: -100, quiet: 249 })).toBe(0);
  expect(wheelLeads({ at: 900, end: 900, by: 100, quiet: 250 })).toBeNull();
});

test('the line gets there softly, slower as it arrives, and as fast on any screen', () => {
  const after = (seconds: number, frames: number) => {
    let at = 0;
    for (let frame = 0; frame < Math.round(seconds * frames); frame++) at = nearer(at, 300, 1 / frames);
    return at;
  };
  expect(after(0.1, 60)).toBeGreaterThan(150);
  expect(after(0.1, 60)).toBeLessThan(290);
  expect(after(0.1, 30)).toBeCloseTo(after(0.1, 120));
  expect(after(0.6, 60)).toBe(300);
});
