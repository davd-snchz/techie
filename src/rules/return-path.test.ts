import { expect, test } from 'vitest';
import { returnPath, takeTicket, withTicket } from './return-path';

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

test('the ticket of an Upvote travels with the address and is not part of it', () => {
  const search = '/feed?order=most-voted&text=caf%C3%A9';
  for (const place of ['/feed', '/feed/42', search]) {
    const next = withTicket(place, 'a.1.b-_');
    expect(returnPath(next)).toBe(next);
    expect(takeTicket(next)).toEqual({ place, ticket: 'a.1.b-_' });
    expect(takeTicket(place)).toEqual({ place, ticket: null });
  }
  expect(takeTicket('/connect?scope=a%20b')).toEqual({ place: '/connect?scope=a%20b', ticket: null });
  // Pressing again in the address of another time leaves only the last one.
  expect(takeTicket(withTicket(withTicket(search, 'first'), 'second'))).toEqual({ place: search, ticket: 'second' });
  expect(takeTicket('https://evil.example/?ticket=a')).toEqual({ place: '/', ticket: null });
});
