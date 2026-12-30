import { expect, test } from 'vitest';
import { atFirst, droppedBy, keepUp, startAgain, turnAgain, type Pace } from './galaxy-smooth';

/** So many seconds of frames at a rate. */
const seconds = (long: number, rate: number): number[] => Array.from({ length: Math.round(long * rate) }, () => 1000 / rate);
const after = (frames: readonly number[], from: Pace = atFirst): Pace => frames.reduce(keepUp, from);
/** How many things are dropped after each frame, only when it changes. */
const steps = (frames: readonly number[]): string[] => {
  let pace = atFirst;
  const seen: string[] = [];
  for (const frame of frames) {
    pace = keepUp(pace, frame);
    const now = droppedBy(pace).join(', ');
    if (now !== (seen.at(-1) ?? '')) seen.push(now);
  }
  return seen;
};

test('smooth, it drops nothing, on any screen', () => {
  for (const rate of [48, 50, 60, 90, 120]) expect(droppedBy(after(seconds(60, rate)))).toEqual([]);
});

test('too slow, it drops sharpness, then the collisions and last the turn, one at a time', () => {
  expect(steps(seconds(60, 20))).toEqual(['sharpness', 'sharpness, collisions', 'sharpness, collisions, turn']);
});

test('each thing has its time to help before the next one goes', () => {
  const sharpness = after(seconds(3.2, 20));
  expect(droppedBy(sharpness)).toEqual(['sharpness']);
  expect(droppedBy(after(seconds(60, 60), sharpness))).toEqual(['sharpness']);
});

test('the turn is only dropped below 28 frames a second, because a browser may limit a page to 30', () => {
  expect(droppedBy(after(seconds(120, 30)))).toEqual(['sharpness', 'collisions']);
  expect(droppedBy(after(seconds(120, 29)))).toEqual(['sharpness', 'collisions']);
  expect(droppedBy(after(seconds(120, 27)))).toEqual(['sharpness', 'collisions', 'turn']);
});

test('a slow frame now and then drops nothing', () => {
  const now = [...seconds(1, 60), 400];
  expect(droppedBy(after(Array.from({ length: 30 }, () => now).flat()))).toEqual([]);
});

test('one frame in two that comes late is not smooth', () => {
  expect(droppedBy(after(Array.from({ length: 600 }, (_, index) => (index % 2 ? 1000 / 60 : 2000 / 60))))).toContain('sharpness');
});

test('the first second is for loading, however slow', () => {
  expect(droppedBy(after([...Array.from({ length: 4 }, () => 240), ...seconds(30, 60)]))).toEqual([]);
});

test('after a hidden tab, or a page that is still loading, it starts to look again and keeps what it had dropped', () => {
  let pace = startAgain(after(seconds(3.2, 20)));
  for (let time = 0; time < 20; time++) pace = startAgain(after(seconds(2, 20), pace));
  expect(droppedBy(pace)).toEqual(['sharpness']);
});

test('a frame of more than a second is a pause that nobody told it about', () => {
  expect(droppedBy(after(Array.from({ length: 20 }, () => [...seconds(1.9, 20), 5000]).flat()))).toEqual([]);
});

test('what is dropped does not come back by itself, so nothing flickers', () => {
  const all = after(seconds(60, 20));
  expect(droppedBy(after([...seconds(60, 60), ...seconds(60, 20), ...seconds(60, 60)], all))).toEqual(['sharpness', 'collisions', 'turn']);
});

test('whoever asks for the turn has it again, and it is dropped again only if it is still too slow', () => {
  const asked = turnAgain(after(seconds(60, 20)));
  expect(droppedBy(asked)).toEqual(['sharpness', 'collisions']);
  expect(droppedBy(after(seconds(60, 40), asked))).toEqual(['sharpness', 'collisions']);
  expect(droppedBy(after(seconds(60, 20), asked))).toEqual(['sharpness', 'collisions', 'turn']);
  expect(droppedBy(turnAgain(after(seconds(3.2, 20))))).toEqual(['sharpness']);
});
