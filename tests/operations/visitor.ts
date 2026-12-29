import { randomBytes } from 'node:crypto';
import { createAuth, type Auth } from '@/auth/auth';
import { askForCode, createAccount, enterCode, personAsking, renewSession, signOut } from '@/operations/sign-in';
import { createTestDatabase } from './database';

export async function createTestAuth(): Promise<Auth> {
  return authOver(await createTestDatabase());
}

export function authOver(database: Auth['database']): Auth {
  return createAuth({ database, secret: 'only-for-the-tests-and-long-enough', publicUrl: 'https://techie.example' });
}

/** A browser that keeps what Techie gives it, as the pages do with cookies. */
export class Visitor {
  readonly browser = randomBytes(32).toString('base64url');
  readonly received: { email: string; code: string }[] = [];
  private known: string | undefined;
  private held: string | undefined;
  private cookies = new Map<string, string>();

  readonly auth: Auth;

  constructor(auth: Auth) {
    this.auth = auth;
  }

  askForCode(email: string) {
    const send = async (address: string, code: string) => void this.received.push({ email: address, code });
    return askForCode(this.auth, { email, browser: this.browser, known: this.known, now: new Date() }, send);
  }

  /** The last code that arrived. */
  get code(): string {
    const last = this.received.at(-1);
    if (!last) throw new Error('No code has arrived');
    return last.code;
  }

  async enterCode(email: string, code: string, auth = this.auth) {
    const result = await enterCode(auth, { email, code, browser: this.browser, headers: this.headers, now: new Date() });
    if (result.is === 'signed-in') this.keep(result);
    if (result.is === 'new') this.held = result.held;
    return result;
  }

  async createAccount(details: Partial<Parameters<typeof createAccount>[1]> = {}) {
    const result = await createAccount(this.auth, {
      held: this.held,
      browser: this.browser,
      publicName: 'Ada',
      fourteenOrOlder: true,
      language: 'en',
      timeZone: 'Europe/Madrid',
      headers: this.headers,
      now: new Date(),
      ...details,
    });
    if (result.is === 'signed-in') this.keep(result);
    return result;
  }

  /** Goes all the way, with or without an account. */
  async signIn(email: string, publicName = 'Ada') {
    await this.askForCode(email);
    const { is } = await this.enterCode(email, this.code);
    if (is === 'new') await this.createAccount({ publicName });
  }

  person() {
    return personAsking(this.auth, this.headers);
  }

  /** Opens a page: the session is renewed and the browser keeps its cookie. */
  async visit() {
    const cookies = await renewSession(this.auth, this.headers);
    this.keepCookies(cookies);
    return cookies;
  }

  async signOut() {
    this.keepCookies(await signOut(this.auth, this.headers));
  }

  /** The headers that this browser sends, with the cookies that have not expired. */
  get headers(): Headers {
    return new Headers({ cookie: [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; ') });
  }

  /** The browser of a thief who has a copy of the cookies. */
  copy(): Visitor {
    const copy = new Visitor(this.auth);
    copy.cookies = new Map(this.cookies);
    return copy;
  }

  private keep({ cookies, known }: { cookies: string[]; known: string }) {
    this.keepCookies(cookies);
    this.known = known;
  }

  private keepCookies(cookies: string[]) {
    for (const cookie of cookies) {
      const [, name, value] = /^([^=]+)=([^;]*)/.exec(cookie) ?? [];
      if (!name) continue;
      if (/max-age=0/i.test(cookie)) this.cookies.delete(name);
      else this.cookies.set(name, value ?? '');
    }
  }
}
