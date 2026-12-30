import { expect, test } from 'vitest';
import { techieWith } from '../../tests/operations/people';
import { Visitor } from '../../tests/operations/visitor';
import type { Database } from '@/database/client';
import { sentEmail } from '@/database/schema';
import { dismissReports, reportedPosts, setAdministrator, type ReportedPost } from './administrator';
import { publishNew } from './feed';
import { deleteAccount } from './personal-data';
import { reportPost } from './reports';
import { sendReportsSummary, type ReportsSummary } from './reports-summary';
import type { Person } from './sign-in';

const now = new Date('2027-03-06T20:00:00Z');
const hour = 60 * 60 * 1000;
const later = (hours: number) => new Date(now.getTime() + hours * hour);

/** Eve reports a new Post of Ada. */
async function reported(database: Database, ada: Person, eve: Person) {
  const draft = { title: 'Win money', applicationWindow: { opens: null, closes: { date: '2027-03-20' } }, event: null };
  const published = await publishNew(database, ada, draft, now, { postsPerDay: 1000 });
  if (published.is !== 'published') throw new Error(`It was not published: ${published.is}`);
  await reportPost(database, eve, published.id, { reason: 'spam', words: 'It cheated me', seenEdits: 0 }, now, { reportsPerDay: 1000 });
  return published.id;
}

/** Techie with an Administrator, an author and someone who reports, and a mailbox instead of a mail server. */
async function reviewed() {
  const { auth, database, visitors, people: [root, ada, eve] } = await techieWith('Root', 'Ada', 'Eve');
  await setAdministrator(database, 'root@example.com', true);
  const received: ReportsSummary[] = [];
  /** Addresses whose emails do not leave. */
  const broken: string[] = [];
  const send = async (summary: ReportsSummary) => {
    if (broken.includes(summary.email)) throw new Error('The mail server does not answer');
    received.push(summary);
  };
  const run = (moment: Date, codes = auth.codes) => sendReportsSummary({ database, codes }, send, moment);
  return { auth, database, visitors, root, received, broken, run, report: () => reported(database, ada, eve) };
}

test('the Administrator is told how many Posts wait, and nothing else', async () => {
  const { database, root, received, run, report } = await reviewed();
  const id = await report();
  await report();
  // Two Reports of one Post are one thing to look at.
  await reportPost(database, root, id, { reason: 'offensive', words: '', seenEdits: 0 }, now, { reportsPerDay: 1000 });

  expect(await run(now)).toEqual({ waiting: 2, sent: 1, notSent: 0 });
  expect(received).toEqual([{ email: 'root@example.com', language: 'en', waiting: 2 }]);
});

test('with nothing to review nothing is sent, also once what was reported is dismissed or deleted', async () => {
  const { auth, database, visitors: [, ada], root, received, run, report } = await reviewed();
  const nothing = { waiting: 0, sent: 0, notSent: 0 };
  expect(await run(now)).toEqual(nothing);

  await report();
  const [{ post, seenEdits, reports }] = (await reportedPosts(database, root))! as [ReportedPost];
  await dismissReports(database, root, { postId: post.id, seenEdits, reports: reports.map(({ id }) => id) });
  expect(await run(now)).toEqual(nothing);

  await report();
  await deleteAccount(auth, ada.headers, (await ada.person())!.id);
  expect(await run(now)).toEqual(nothing);
  expect(received).toEqual([]);
});

test('it leaves once a day, however often it is asked and by how many at once', async () => {
  const { received, run, report } = await reviewed();
  await report();
  await Promise.all([1, 2, 3, 4].map(() => run(now)));
  expect(received).toHaveLength(1);

  await report();
  expect(await run(later(23.9))).toEqual({ waiting: 2, sent: 0, notSent: 0 });
  expect(received).toHaveLength(1);
  await Promise.all([1, 2, 3, 4].map(() => run(later(24))));
  expect(received.map(({ waiting }) => waiting)).toEqual([1, 2]);
});

test('an email that does not leave is not counted as sent, and the next time it is tried again', async () => {
  const { received, broken, run, report } = await reviewed();
  await report();
  broken.push('root@example.com');
  expect(await run(now)).toEqual({ waiting: 1, sent: 0, notSent: 1 });

  broken.pop();
  expect(await run(later(1))).toEqual({ waiting: 1, sent: 1, notSent: 0 });
  await run(later(24.9));
  expect(received).toHaveLength(1);
});

test('each one with the mark is told in their language, and one email that does not leave stops no other', async () => {
  const { auth, database, received, broken, run, report } = await reviewed();
  const bea = new Visitor(auth);
  await bea.askForCode('bea@example.com');
  await bea.enterCode('bea@example.com', bea.code);
  await bea.createAccount({ publicName: 'Bea', language: 'es' });
  await setAdministrator(database, 'bea@example.com', true);
  await report();

  broken.push('root@example.com');
  expect(await run(now)).toEqual({ waiting: 1, sent: 1, notSent: 1 });
  expect(received).toEqual([{ email: 'bea@example.com', language: 'es', waiting: 1 }]);
  broken.pop();
  expect(await run(later(1))).toEqual({ waiting: 1, sent: 1, notSent: 0 });
  expect(received.map(({ email }) => email)).toEqual(['bea@example.com', 'root@example.com']);

  await setAdministrator(database, 'bea@example.com', false);
  await run(later(48));
  expect(received.map(({ email }) => email)).toEqual(['bea@example.com', 'root@example.com', 'root@example.com']);
});

test('it takes no email that the codes need: it counts as one of the day, and waits when they are running out', async () => {
  const { auth, database, received, run, report } = await reviewed();
  await report();
  const codes = { ...auth.codes, emailsPerDay: 10, onlyAccountsAt: 60, almostOutAt: 80 };
  await database.delete(sentEmail);
  const codesSent = (howMany: number, sentAt: Date) =>
    database.insert(sentEmail).values(Array.from({ length: howMany }, () => ({ kind: 'code' as const, sentAt })));

  await codesSent(5, now);
  expect(await run(now, codes)).toEqual({ waiting: 1, sent: 0, notSent: 1 });
  expect(received).toEqual([]);
  expect(await database.$count(sentEmail)).toBe(5);

  // Another day, with room for one more.
  await codesSent(4, later(24));
  expect(await run(later(24), codes)).toEqual({ waiting: 1, sent: 1, notSent: 0 });
  expect(await database.$count(sentEmail)).toBe(5);
});

test('a clock that was wrong for a moment does not silence it for years', async () => {
  const { received, run, report } = await reviewed();
  await report();
  await run(new Date('2040-01-01T00:00:00Z'));
  await run(now);
  expect(received).toHaveLength(2);
});
