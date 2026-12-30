import { inspect } from 'node:util';
import { expect, test } from 'vitest';
import { reportServerError } from '@/server-error';
import { watchFailures } from '../../tests/operations/signs';
import { createTestAuth, Visitor } from '../../tests/operations/visitor';

const email = 'ada@example.com';

/** All that a log would write of what something throws. */
const logOf = async (failing: Promise<unknown>) =>
  inspect(
    await failing.then(
      () => expect.unreachable('It did not fail'),
      (error: unknown) => error,
    ),
    { depth: Infinity, showHidden: true },
  );

test('what an unexpected failure of the database leaves in the logs says what failed, and never whose data it was', async () => {
  const auth = await createTestAuth();
  const ada = new Visitor(auth);
  await ada.askForCode(email);
  await ada.enterCode(email, ada.code);

  // Postgres itself repeats the whole row in the detail of this one.
  await auth.database.$client.query(`alter table "user" add constraint nobody check (public_name = 'Nobody')`);
  const refused = await logOf(ada.createAccount());
  expect(refused).toContain('23514');
  expect(refused).toContain('nobody');
  expect(refused).toContain('insert into "user"');
  expect(refused).not.toContain(email);

  await auth.database.$client.query('drop table verification');
  const missing = await logOf(ada.askForCode(email));
  expect(missing).toContain('42P01');
  expect(missing).not.toContain(email);
  expect(missing).not.toContain(ada.code);
});

test('what fails apart from the database is said in one line, without its message, which may repeat what someone wrote', () => {
  const { signs, logs } = watchFailures();
  const read = () => JSON.parse(`${email} wrote this`) as unknown;
  try {
    read();
  } catch (error) {
    reportServerError('A test failed', new TypeError(`Not for ${email}`, { cause: error }));
  }
  expect(signs()).toEqual(['error']);
  expect(logs()).toEqual([expect.stringMatching(/^A test failed: TypeError at .*logs\.test\.ts.*, because of SyntaxError at .*$/)]);
  expect(logs()[0]).not.toMatch(/ada|wrote/);
});
