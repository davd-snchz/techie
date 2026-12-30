import { expect, test } from 'vitest';
import { chosenOnes, firstOptions, optionsFrom, written, type TimelineOptions } from './timeline-options';

const some = (howMany: number) =>
  Array.from({ length: howMany }, (_, index) => ({ opportunity: { name: index, status: index % 2 ? ('applied' as const) : ('pending' as const) } }));
const names = (options: TimelineOptions, howMany = 100) => chosenOnes(some(howMany), options).map(({ opportunity }) => opportunity.name);

test('at the beginning all the Opportunities are seen', () => {
  expect(names(firstOptions)).toHaveLength(100);
});

test('the next 30 or 8 are the first ones of those that the filter leaves', () => {
  expect(names({ filter: 'all', amount: '30' })).toEqual(Array.from({ length: 30 }, (_, index) => index));
  expect(names({ filter: 'all', amount: '8' })).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  expect(names({ filter: 'applied', amount: '8' })).toEqual([1, 3, 5, 7, 9, 11, 13, 15]);
  expect(names({ filter: 'pending', amount: '8' }, 5)).toEqual([0, 2, 4]);
});

test('what was written is read again, and anything else is as at the beginning', () => {
  for (const options of [firstOptions, { filter: 'applied', amount: '8' }, { filter: 'pending', amount: 'all' }] as const) {
    expect(optionsFrom(written(options))).toEqual(options);
  }
  for (const strange of [undefined, '', 'applied', 'applied.9', 'discarded.8', 'all.all.all', '%%%', '{"filter":"applied"}']) {
    expect(optionsFrom(strange)).toEqual(firstOptions);
  }
});
