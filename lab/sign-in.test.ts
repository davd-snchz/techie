import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { after, describe, test } from 'node:test';
import { newEmail, newName, openLab, Visitor } from './visitor.ts';

const lab = openLab();
after(() => lab.database.end());
const rows = async (text: string, ...values: unknown[]) => (await lab.database.query(text, values)).rows;

/** Every row of every table that holds this text anywhere. */
async function traces(text: string) {
  const found: string[] = [];
  for (const { name } of await rows(`select table_name as name from information_schema.tables where table_schema = 'public'`)) {
    const [{ count }] = await rows(`select count(*)::int from "${name}" row where row::text ilike '%' || $1 || '%'`, text);
    if (count) found.push(`${name}: ${count}`);
  }
  return found;
}
const identifier = (email: string) => createHash('sha256').update(`sign-in-otp-${email}`).digest('base64url');
const codeRows = (email: string) =>
  rows(`select value, extract(epoch from expires_at - created_at)::float as life from verification where identifier = $1`, identifier(email));

describe('Sign-in', { concurrency: true }, () => {
  test('a code gives no account and no session until the Public Name and the age', async () => {
    const visitor = new Visitor(lab);
    const email = newEmail();
    const held = await visitor.enterCode(email, await visitor.askForCode(email));
    assert.equal(held.status, 403);
    assert.equal(held.body.code, 'account_needs_details');
    assert.equal(await visitor.session(), null);
    assert.match(await (await visitor.fetch('/lab/welcome')).text(), /does not exist yet/);

    assert.equal((await visitor.post('/account/finish', { publicName: newName() })).status, 400, 'without the age');
    assert.equal((await visitor.post('/account/finish', { publicName: 'ab', fourteenOrOlder: true })).status, 400);
    assert.deepEqual(await traces(email), []);

    const name = newName();
    assert.equal((await visitor.finish(name)).status, 200);
    const session = await visitor.session();
    assert.equal(session?.user.name, name);
    assert.equal(session?.user.email, email);
  });

  test('giving up after a code leaves nothing behind', async () => {
    const visitor = new Visitor(lab);
    const email = newEmail();
    await visitor.enterCode(email, await visitor.askForCode(email));
    assert.deepEqual(await traces(email), []);
    assert.deepEqual(await codeRows(email), []);
  });

  test('giving up before entering the code leaves only the hash of the address', async () => {
    const visitor = new Visitor(lab);
    const email = newEmail();
    await visitor.askForCode(email);
    assert.deepEqual(await traces(email), []);
    assert.equal((await codeRows(email)).length, 1);
  });

  test('with an account, the code alone is enough', async () => {
    const person = await Visitor.withAccount(lab);
    const elsewhere = new Visitor(lab);
    assert.equal((await elsewhere.enterCode(person.email, await elsewhere.askForCode(person.email))).status, 200);
    assert.equal((await elsewhere.session())?.user.email, person.email);
  });

  test('the Public Name is unique whatever its case', async () => {
    const [one, two] = [new Visitor(lab), new Visitor(lab)];
    const name = newName();
    for (const visitor of [one, two]) {
      const email = newEmail();
      await visitor.enterCode(email, await visitor.askForCode(email));
    }
    assert.equal((await one.finish(name)).status, 200);
    const taken = await two.finish(name.toUpperCase());
    assert.equal(taken.status, 409);
    assert.equal((await two.finish(newName())).status, 200, 'and can choose another');
  });

  test('codes are stored hashed with the secret, and last 10 minutes', async () => {
    const visitor = new Visitor(lab);
    const email = newEmail();
    const code = await visitor.askForCode(email);
    const [row] = await codeRows(email);
    assert.ok(Math.abs(row.life - 600) < 1, `it lasts ${row.life} s`);
    assert.match(row.value, /^[0-9a-f]{64}:0$/);
    assert.doesNotMatch(row.value, new RegExp(code));
    assert.notEqual(row.value.slice(0, 64), createHash('sha256').update(code).digest('hex'), 'not a plain hash');

    await rows(`update verification set expires_at = now() at time zone 'utc' - interval '1 second' where identifier = $1`, identifier(email));
    const late = await visitor.enterCode(email, code);
    assert.equal(late.status, 400);
    assert.equal(late.body.code, 'OTP_EXPIRED');
  });

  test('three wrong attempts end a code', async () => {
    const visitor = new Visitor(lab);
    const email = newEmail();
    const code = await visitor.askForCode(email);
    const wrong = code === '000000' ? '111111' : '000000';
    const attempts = [];
    for (const attempt of [wrong, wrong, wrong]) attempts.push((await visitor.enterCode(email, attempt)).body.code);
    assert.deepEqual(attempts, ['INVALID_OTP', 'INVALID_OTP', 'INVALID_OTP']);
    // Another address, or the limit per visitor would answer first.
    const elsewhere = new Visitor(lab);
    assert.equal((await elsewhere.enterCode(email, code)).body.code, 'TOO_MANY_ATTEMPTS');
    assert.deepEqual(await codeRows(email), []);
  });

  test('a code works once, and a new one cancels the previous', async () => {
    const visitor = new Visitor(lab);
    const email = newEmail();
    const first = await visitor.askForCode(email);
    let second = await visitor.askForCode(email);
    if (second === first) second = await visitor.askForCode(email);
    assert.equal((await codeRows(email)).length, 1);
    assert.equal((await visitor.enterCode(email, first)).body.code, 'INVALID_OTP');
    assert.equal((await visitor.enterCode(email, second)).body.code, 'account_needs_details');
    assert.equal((await visitor.enterCode(email, second)).body.code, 'INVALID_OTP');
  });

  test('a session lasts 30 days from last use', async () => {
    const person = await Visitor.withAccount(lab);
    const { session } = (await person.session())!;
    const left = async () =>
      (await rows(`select extract(epoch from expires_at - now() at time zone 'utc')::float / 86400 as days from session where id = $1`, session.id))[0]?.days;
    const age = (days: number) =>
      rows(`update session set expires_at = expires_at - make_interval(days => $2) where id = $1`, session.id, days);

    assert.ok(Math.abs((await left()) - 30) < 0.01);
    await age(29);
    const used = await person.fetch('/api/auth/get-session');
    assert.ok(Math.abs((await left()) - 30) < 0.01, 'using it on day 29 gives 30 more');
    assert.match(used.headers.getSetCookie().join(), /session_token=[^,]*Max-Age=2592000/i);
    await age(31);
    assert.equal(await person.session(), null);
  });

  test('a page renews the session and the cookie together', async () => {
    const person = await Visitor.withAccount(lab);
    const { session } = (await person.session())!;
    await rows(`update session set expires_at = expires_at - interval '5 days' where id = $1`, session.id);
    const page = await person.fetch('/lab/me');
    assert.equal(page.status, 200);
    const [{ days }] = await rows(`select extract(epoch from expires_at - now() at time zone 'utc')::float / 86400 as days from session where id = $1`, session.id);
    const cookie = /session_token=/.test(page.headers.getSetCookie().join());
    assert.deepEqual({ renewed: days > 29, cookie }, { renewed: true, cookie: true });
  });

  test('visitors have separate limits, and X-Forwarded-For cannot dodge them', async () => {
    const visitor = new Visitor(lab);
    const send = (extra: HeadersInit = {}) =>
      visitor.fetch('/api/auth/email-otp/send-verification-otp', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: lab.url, ...extra },
        body: JSON.stringify({ email: newEmail(), type: 'sign-in' }),
      });
    for (let sent = 0; sent < 3; sent++) assert.equal((await send()).status, 200);
    assert.equal((await send()).status, 429);
    assert.equal((await send({ 'x-forwarded-for': '203.0.113.9' })).status, 429);
    assert.ok(await new Visitor(lab).askForCode(newEmail()));
  });
});
