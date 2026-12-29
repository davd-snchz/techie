import { describe, expect, test } from 'vitest';
import { hasDateBetween, saysAll } from './search';

describe('looking for words', () => {
  const written = ['Beca de Investigación', null, 'Para estudiar en Málaga'];

  test.each(['', 'beca', 'BECA malaga', 'investigacion', 'málaga  beca'])('“%s” is in it', (words) => {
    expect(saysAll(written, words)).toBe(true);
  });

  test('all the words have to be there', () => {
    expect(saysAll(written, 'beca madrid')).toBe(false);
    // Not across two fields.
    expect(saysAll(['one', 'two'], 'onetwo')).toBe(false);
  });
});

describe('looking between two days', () => {
  const now = new Date('2027-03-06T20:00:00Z');
  const both = {
    applicationWindow: { opens: { date: '2027-03-10' }, closes: { date: '2027-03-20' } },
    event: { starts: { date: '2027-04-01' }, ends: { date: '2027-04-10' } },
  };
  const between = (from?: string, to?: string) => hasDateBetween(both, { from, to }, now, 'Europe/Madrid');

  test('any date counts, and both days are included', () => {
    expect(between('2027-03-20', '2027-03-20')).toBe(true);
    expect(between('2027-03-11', '2027-03-19')).toBe(false);
    expect(between('2027-04-11')).toBe(false);
    expect(between(undefined, '2027-03-09')).toBe(false);
    expect(between(undefined, '2027-03-10')).toBe(true);
    expect(between()).toBe(true);
  });

  test('an Event counts on every day it lasts', () => {
    expect(between('2027-04-05', '2027-04-06')).toBe(true);
  });
});
