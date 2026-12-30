import { randomBytes } from 'node:crypto';
import { solveChallenge } from 'altcha-lib';
import { deriveKey } from 'altcha-lib/algorithms/pbkdf2';
import { createAuth, type Auth, type AuthSettings } from '@/auth/auth';
import type { CodeSettings } from '@/auth/code-settings';
import { codeChallenge } from '@/operations/code-challenge';
import { askForNewEmail, changeEmail, type ChangeMail } from '@/operations/change-email';
import { finishGoogle, startGoogle, type Errand } from '@/operations/google-trip';
import { askToProve, enterProof, type Purpose } from '@/operations/proof';
import { askForCode, createAccount, enterCode, personAsking, renewSession, signOut, type CodeMail } from '@/operations/sign-in';
import { visitorIpHeader } from '@/rules/visitor-ip';
import { acceptAtGoogle, googleClient, type GoogleAccount } from '../google';
import { createTestDatabase } from './database';

/** Almost no work, and no limits in the way of a test that is about something else. */
const easy = { perMinute: 1000, perHour: 1000, perDay: 1000, perVisitorHour: 1000, emailsPerDay: 10_000, work: 2 };

type Different = Partial<Pick<AuthSettings, 'ais' | 'readProgram' | 'secret'>>;

export async function createTestAuth(codes: Partial<CodeSettings> = easy, different: Different = {}): Promise<Auth> {
  return authOver(await createTestDatabase(), codes, different);
}

export function authOver(database: Auth['database'], codes: Partial<CodeSettings> = easy, different: Different = {}): Auth {
  const secret = 'only-for-the-tests-and-long-enough';
  return createAuth({ database, secret, publicUrl: 'https://techie.example', codes, google: googleClient, ...different });
}

/** A browser that keeps what Techie gives it, as the pages do with cookies. */
export class Visitor {
  browser = randomBytes(32).toString('base64url');
  readonly received: { email: string; code: string; pass: string }[] = [];
  /** How full the day was, each time that David was told. */
  readonly alerts: number[] = [];
  /** The addresses that were told that they are no longer the one of an account. */
  readonly told: string[] = [];
  mailIsDown = false;
  mailIsBackAfterAWait = false;
  /** How many times something waited to send an email again. */
  waits = 0;
  userAgent = '';
  /** To see that the answer does not take longer when an email leaves. */
  receivedBeforeTheAnswer = 0;
  /** What opening the link of an email leaves in the browser. */
  pass: string | undefined;
  /** What proving who they are leaves in the browser. */
  proof = '';
  private known: string | undefined;
  private held: string | undefined;
  private google: string | undefined;
  private cookies = new Map<string, string>();

  readonly auth: Auth;

  /** Where it connects from. */
  readonly ip: string;

  constructor(auth: Auth, ip = '198.51.100.1') {
    this.auth = auth;
    this.ip = ip;
  }

  async askForCode(email: string, work?: string) {
    const asked = { ...(await this.asking(work)), email };
    return this.withMail((mail) => askForCode(this.auth, asked, mail));
  }

  /** Asks for a code to their own email, to prove who they are. */
  async askToProve(purpose: Purpose) {
    const asked = { ...(await this.asking()), purpose };
    return this.withMail((mail) => askToProve(this.auth, asked, mail));
  }

  async enterProof(purpose: Purpose, code = this.code) {
    const { browser, headers } = this;
    const result = await enterProof(this.auth, { purpose, code, browser, headers, now: new Date() });
    if (result.is === 'proved') this.proof = result.proof;
    return result;
  }

  /** Proves who they are with a code. */
  async prove(purpose: Purpose) {
    await this.askToProve(purpose);
    return this.enterProof(purpose);
  }

  async askForNewEmail(email: string) {
    const asked = { ...(await this.asking()), email, proof: this.proof };
    return this.withMail((mail) => askForNewEmail(this.auth, asked, mail));
  }

  async changeEmail(email: string, code = this.code) {
    const { browser, proof, headers } = this;
    const given = { email, code, proof, browser, headers, now: new Date() };
    const result = await this.withMail((mail) => changeEmail(this.auth, given, mail));
    if (result.is === 'changed') this.keep(result);
    return result;
  }

  private async asking(work?: string) {
    const { browser, known, pass, headers } = this;
    return { browser, known, pass, headers, work: work ?? (await this.work()), now: new Date() };
  }

  /** Runs something that sends emails, and then what was left for after the answer. */
  private async withMail<Result>(run: (mail: CodeMail & ChangeMail) => Promise<Result>): Promise<Result> {
    const already = this.received.length;
    const after: (() => Promise<void>)[] = [];
    const leaves = (arrives: () => void) => {
      if (this.mailIsDown) throw new Error('The mail server does not answer');
      arrives();
    };
    try {
      return await run({
        sendCode: async (email, { code, pass }) => leaves(() => this.received.push({ email, code, pass })),
        almostOut: async (percentage) => leaves(() => this.alerts.push(percentage)),
        emailChanged: async ({ email }) => leaves(() => this.told.push(email)),
        afterAnswering: (then) => void after.push(then),
        wait: async () => {
          this.waits++;
          if (this.mailIsBackAfterAWait) this.mailIsDown = false;
        },
      });
    } finally {
      this.receivedBeforeTheAnswer = this.received.length - already;
      for (const then of after) await then().catch(() => {});
    }
  }

  /** What a browser does before asking for a code. */
  async work(): Promise<string> {
    const challenge = await codeChallenge(this.auth, new Date());
    return JSON.stringify({ challenge, solution: await solveChallenge({ challenge, deriveKey }) });
  }

  /** The last code that arrived. */
  get code(): string {
    const last = this.received.at(-1);
    if (!last) throw new Error('No code has arrived');
    return last.code;
  }

  async enterCode(email: string, code: string, auth = this.auth) {
    const { browser, google, headers } = this;
    const result = await enterCode(auth, { email, code, browser, google, headers, now: new Date() });
    if (result.is === 'signed-in') this.keep(result);
    if (result.is === 'new') this.held = result.held;
    return result;
  }

  /** Presses a button of Google. Gives the address of Google where it leads. */
  async pressGoogle(next = '/', errand?: Errand): Promise<string> {
    const { address, cookies } = await startGoogle(this.auth, { next, errand, headers: this.headers });
    this.keepCookies(cookies);
    return address;
  }

  /** Comes back from Google, at the address where it sends the browser. */
  async comeBack(address: string) {
    const answer = Object.fromEntries(new URL(address).searchParams);
    const { browser, proof, headers } = this;
    const result = await finishGoogle(this.auth, { answer, browser, proof, headers, now: new Date() });
    this.keepCookies(result.cookies);
    if (result.is === 'signed-in') this.keep(result);
    if (result.is === 'new') this.held = result.held;
    if (result.is === 'not-vouched') this.google = result.google;
    if (result.is === 'proved') this.proof = result.proof;
    return result;
  }

  /** Presses the button, accepts at Google and comes back. */
  async useGoogle(account: GoogleAccount, { next, errand }: { next?: string; errand?: Errand } = {}) {
    return this.comeBack(acceptAtGoogle(await this.pressGoogle(next, errand), account));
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
    const cookies = await renewSession(this.auth, this.headers, new Date());
    this.keepCookies(cookies);
    return cookies;
  }

  async signOut() {
    this.keepCookies(await signOut(this.auth, this.headers));
  }

  /** The headers that this browser sends, with the cookies that have not expired. */
  get headers(): Headers {
    return new Headers({
      [visitorIpHeader]: this.ip,
      'user-agent': this.userAgent,
      cookie: [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; '),
    });
  }

  /** The browser of a thief who has a copy of the session. */
  copy(): Visitor {
    const copy = new Visitor(this.auth);
    copy.cookies = new Map(this.cookies);
    return copy;
  }

  /** The browser of a thief who has a copy of all that Techie keeps in this one, but cannot read the emails. */
  copyOfEverything(): Visitor {
    const copy = this.copy();
    copy.browser = this.browser;
    copy.known = this.known;
    copy.pass = this.pass;
    copy.proof = this.proof;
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
