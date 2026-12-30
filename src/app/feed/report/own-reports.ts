import { cache } from 'react';
import { appDatabase } from '@/database/app';
import { reportedBy } from '@/operations/reports';
import { currentPerson } from '../../person';

/** The Posts that whoever looks has reported and cannot report again. Without an account, none. */
export const ownReports = cache(async (): Promise<string[]> => {
  const person = await currentPerson();
  return person ? reportedBy(appDatabase(), person) : [];
});
