import { expect, test } from 'vitest';
import { emailAddress } from './email';

test('an email is the same with other capitals or spaces around it', () => {
  expect(emailAddress('  Ada@Example.COM ')).toBe('ada@example.com');
});

test.each(['', 'ada', 'ada@', '@example.com', 'ada@example', 'ada@example.com, eve@example.com', 'ada@example.com\nBcc: eve@example.com', 'Ada <ada@example.com>', `${'a'.repeat(250)}@example.com`])(
  '"%s" is not one email address',
  (text) => {
    expect(emailAddress(text)).toBeNull();
  },
);
