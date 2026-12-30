import { writeFile } from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';
import { now } from '@/clock';
import { appDatabase } from '@/database/app';
import type { Database } from '@/database/client';
import { forgetUnusedConnections } from '@/operations/disconnect';
import { forgetDeletedPosts } from '@/operations/feed';
import { forgetExpired } from '@/operations/forget-expired';
import { forgetReports } from '@/operations/reports';
import { startDay } from '@/operations/running-days';
import { noteServerError } from '@/server-error';
import { reportsSummary } from './reports-summary';
import { unusedAccounts } from './unused-accounts';

/** What Techie does by itself once a day. Each one is given the moment and says in a line what it has done, without naming anyone. */
const daily: Record<string, (database: Database, now: Date) => Promise<string>> = {
  'unused accounts': unusedAccounts,
  'unused connections': async (database, now) => {
    const { connections, programs } = await forgetUnusedConnections(database, now);
    return `${connections} connections of AIs and ${programs} programs deleted`;
  },
  'deleted Posts': async (database, now) => `${await forgetDeletedPosts(database, now)} forgotten`,
  'Reports of deleted Posts': async (database, now) => `${await forgetReports(database, now)} forgotten`,
  'summary of Reports': reportsSummary,
  'expired codes and sessions': async (database, now) => `${(await forgetExpired(database, now)).sessions} sessions deleted`,
};

const minute = 60 * 1000;
const hour = 60 * minute;
/** Written each time that the database answers. `production/compose.yaml` looks at how old it is. */
const alive = '/tmp/alive';

const stop = new AbortController();
// The job that is being done finishes: Docker gives it a minute.
for (const signal of ['SIGTERM', 'SIGINT'] as const) process.once(signal, () => stop.abort());

const database = appDatabase();
console.log('The jobs are ready.');
while (!stop.signal.aborted) {
  let next = hour;
  try {
    await look(now());
  } catch (error) {
    console.error('The jobs have not been done:', error);
    noteServerError();
    next = minute;
  }
  await wait(next, undefined, { signal: stop.signal }).catch(() => {});
}
await database.$client.end();

/** It looks every hour because the computer is not always on, and `startDay` says whether there is anything to do. */
async function look(moment: Date): Promise<void> {
  const starts = await startDay(database, moment);
  await writeFile(alive, '');
  if (!starts) return;

  for (const [name, run] of Object.entries(daily)) {
    if (stop.signal.aborted) return;
    // One that fails takes nothing from the others.
    try {
      console.log(`${name}: ${await run(database, moment)}`);
    } catch (error) {
      console.error(`${name}: failed`, error);
      noteServerError();
    }
  }
}
