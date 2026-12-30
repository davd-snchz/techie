import { cache } from 'react';
import { appDatabase } from '@/database/app';
import { copiesOf, type Copies } from '@/operations/add-post';
import { currentPerson } from '../person';

/** What whoever looks has in their Timeline of each Post. Without an account, nothing. */
export const ownCopies = cache(async (): Promise<Copies> => {
  const person = await currentPerson();
  return person ? copiesOf(appDatabase(), person) : {};
});
