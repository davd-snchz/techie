import { expect, test } from 'vitest';
import { firstOptions, optionsFrom, written } from './galaxy-options';

test('the first time all the Opportunities are seen, with lines, and it turns once every 2 minutes', () => {
  expect(firstOptions).toEqual({ amount: 'all', minutes: '2', lines: 'with', turn: 'on' });
});

test('what was written is read again, and anything else is as the first time', () => {
  for (const options of [
    firstOptions,
    { amount: '8', minutes: '10', lines: 'without', turn: 'on' },
    { amount: '30', minutes: '4', lines: 'with', turn: 'off' },
  ] as const) {
    expect(optionsFrom(written(options))).toEqual(options);
  }
  for (const strange of [undefined, '', 'all', '9.2.with.on', 'all.3.with.on', 'all.2.with.on.on', 'all.2.on.with', '%%%', '{"turn":"off"}']) {
    expect(optionsFrom(strange)).toEqual(firstOptions);
  }
});
