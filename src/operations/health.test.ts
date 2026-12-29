import { expect, test } from 'vitest';
import { openDatabase } from '@/database/client';
import { createTestDatabase } from '../../tests/operations/database';
import { isHealthy } from './health';

test('Techie is healthy while its database answers', async () => {
  const database = await createTestDatabase();

  expect(await isHealthy(database)).toBe(true);
});

test('Techie is not healthy when its database cannot be reached', async () => {
  const nobodyListens = openDatabase('postgres://techie:techie@127.0.0.1:1/techie');

  expect(await isHealthy(nobodyListens)).toBe(false);
});
