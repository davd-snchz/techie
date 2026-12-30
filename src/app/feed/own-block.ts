import { cache } from 'react';
import { appDatabase } from '@/database/app';
import { isBlocked } from '@/operations/block';
import { currentPerson } from '../person';

/** Whether whoever looks is blocked, not to offer what they cannot do. The operations are what forbids it. */
export const amBlocked = cache(async (): Promise<boolean> => {
  const person = await currentPerson();
  return !!person && isBlocked(appDatabase(), person);
});
