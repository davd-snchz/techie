import { expect, test } from 'vitest';
import { returnPath } from './return-path';

test.each(['/', '/settings', '/settings?tab=devices&open=1', '/opportunities/42'])('signing in goes back to %s', (path) => {
  expect(returnPath(path)).toBe(path);
});

test.each([
  null,
  '',
  'settings',
  'https://evil.example/',
  '//evil.example',
  '/\\evil.example',
  '/\t/evil.example',
  '/.//evil.example',
  'javascript:alert(1)',
  '/sign-in',
  '/sign-in/code?next=/settings',
])('signing in never goes to "%s"', (path) => {
  expect(returnPath(path)).toBe('/');
});
