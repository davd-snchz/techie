import { expect, test } from 'vitest';
import { publicName } from './public-name';

test.each([
  ['Ada', 'Ada'],
  ['  Ada   Lovelace ', 'Ada Lovelace'],
  ['José', 'José'],
  ['a'.repeat(30), 'a'.repeat(30)],
  // 30 characters for a person, and 60 for the computer.
  ['🚀'.repeat(30), '🚀'.repeat(30)],
])('"%s" can be a Public Name', (written, name) => {
  expect(publicName(written)).toBe(name);
});

test.each(['', 'ab', '  ab  ', 'a'.repeat(31)])('"%s" does not have from 3 to 30 characters', (written) => {
  expect(publicName(written)).toBeNull();
});

test('characters that nobody can see do not make a different Public Name', () => {
  expect(publicName('A\u200Bd\u202Ea')).toBe('Ada');
  expect(publicName('\u3164\u3164\u3164')).toBeNull();
});

test('an accent is the same letter whichever way the keyboard writes it', () => {
  expect(publicName('Jose\u0301')).toBe('Jos\u00E9');
});
