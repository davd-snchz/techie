import { expect, test } from 'vitest';
import { googleVouchesFor } from './google';

test('Google vouches for the addresses it gives: Gmail and Workspace', () => {
  expect(googleVouchesFor({ email: 'ada@gmail.com', verified: true })).toBe(true);
  expect(googleVouchesFor({ email: 'Ada@Gmail.com', verified: true })).toBe(true);
  expect(googleVouchesFor({ email: 'ada@school.example', verified: true, workspace: 'school.example' })).toBe(true);
});

test('Google does not vouch for any other address, even if it was verified once', () => {
  expect(googleVouchesFor({ email: 'ada@example.com', verified: true })).toBe(false);
  expect(googleVouchesFor({ email: 'ada@example.com', verified: true, workspace: '' })).toBe(false);
  expect(googleVouchesFor({ email: 'ada@notgmail.com', verified: true })).toBe(false);
  expect(googleVouchesFor({ email: 'ada@gmail.com.example', verified: true })).toBe(false);
});

test('Google never vouches for an address that it has not verified', () => {
  expect(googleVouchesFor({ email: 'ada@school.example', verified: false, workspace: 'school.example' })).toBe(false);
  expect(googleVouchesFor({ email: 'ada@gmail.com', verified: false })).toBe(false);
});
