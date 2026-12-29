// Better Auth's own Google code, against `fake-google.ts`. This is NOT the real Google.
import assert from 'node:assert/strict';
import { randomInt } from 'node:crypto';
import { after, describe, test } from 'node:test';
import { newEmail, newName, openLab, Visitor } from './visitor.ts';

const lab = openLab();
after(() => lab.database.end());
const rows = async (text: string, ...values: unknown[]) => (await lab.database.query(text, values)).rows;

const person = (email: string, more = {}) => ({
  sub: `1${Array.from({ length: 20 }, () => randomInt(10)).join('')}`,
  email,
  email_verified: true,
  name: 'Name From Google',
  picture: 'https://example.test/picture.png',
  ...more,
});
const gmail = () => newEmail().replace('example.test', 'gmail.com');

/** Presses the button and comes back from the pretend Google. Gives where the browser ends. */
async function google(visitor: Visitor, who: object, query?: string) {
  const { status, body } = await visitor.post('/sign-in/social', {
    provider: 'google',
    callbackURL: '/lab/me',
    errorCallbackURL: `/lab/welcome${query ? `?${query}` : ''}`,
    ...(query && { oauth_query: query }),
  });
  assert.equal(status, 200, JSON.stringify(body));
  const consent = new URL(String(body.url));
  assert.equal(consent.searchParams.get('redirect_uri'), `${lab.url}/api/auth/callback/google`);
  assert.equal(consent.searchParams.get('code_challenge_method'), 'S256');
  consent.searchParams.set('person', JSON.stringify(who));
  const back = (await fetch(consent, { redirect: 'manual' })).headers.get('location')!;
  return visitor.open(back);
}

describe('Google, pretend', { concurrency: true }, () => {
  test('a new person has no account until the later step, and giving up leaves nothing', async () => {
    const visitor = new Visitor(lab);
    const who = person(gmail());
    const { url } = await google(visitor, who);
    assert.equal(url.pathname, '/lab/welcome');
    assert.equal(url.searchParams.get('error'), 'account_needs_details');
    assert.equal(await visitor.session(), null);
    for (const text of [who.email, who.sub]) {
      for (const { name } of await rows(`select table_name as name from information_schema.tables where table_schema = 'public'`)) {
        assert.deepEqual(await rows(`select 1 from "${name}" row where row::text ilike '%' || $1 || '%'`, text), [], name);
      }
    }

    const name = newName();
    assert.equal((await visitor.finish(name)).status, 200);
    assert.equal((await visitor.session())?.user.name, name, 'never the name from Google');

    const elsewhere = new Visitor(lab);
    // Changing the address at Google does not change who they are.
    const again = await google(elsewhere, { ...who, email: gmail() });
    assert.equal(again.url.pathname, '/lab/me');
    const session = await elsewhere.session();
    assert.deepEqual([session?.user.name, session?.user.email], [name, who.email]);
    const [account] = await rows(`select * from account where account_id = $1`, who.sub);
    assert.deepEqual([account.access_token, account.refresh_token, account.id_token], [null, null, null]);
  });

  test('joins an account by itself when Google vouches for the address', async () => {
    const owner = await Visitor.withAccount(lab);
    const name = (await owner.session())?.user.name;
    const visitor = new Visitor(lab);
    const { url } = await google(visitor, person(owner.email, { hd: 'example.test' }));
    assert.equal(url.pathname, '/lab/me');
    assert.equal((await visitor.session())?.user.name, name);
  });

  test('does not join it when Google does not, and asks a new person for a code', async () => {
    const owner = await Visitor.withAccount(lab);
    const known = await google(new Visitor(lab), person(owner.email));
    assert.equal(known.url.searchParams.get('error'), 'account_not_linked');
    const visitor = new Visitor(lab);
    const unknown = await google(visitor, person(newEmail()));
    assert.equal(unknown.url.searchParams.get('error'), 'email_needs_code');
    assert.equal(visitor.cookies.has('techie.pending'), false);
  });
});
