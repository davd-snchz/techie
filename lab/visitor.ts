import { randomInt, randomUUID } from 'node:crypto';
import http, { type IncomingMessage } from 'node:http';
import https from 'node:https';
import { Pool } from 'pg';

export type Lab = { url: string; mail: string; database: Pool };

export function openLab(): Lab {
  const { APP_PORT, MAIL_PORT, DB_PORT } = process.env;
  return {
    // LAB_URL: when a proxy with HTTPS is in front.
    url: process.env.LAB_URL ?? `http://localhost:${APP_PORT}`,
    mail: `http://localhost:${MAIL_PORT}`,
    database: new Pool({ connectionString: `postgres://techie:techie@127.0.0.1:${DB_PORT}/techie`, max: 4 }),
  };
}

/** An address that nobody has used, on a name that cannot receive mail. */
export const newEmail = () => `lab-${randomUUID().slice(0, 13)}@example.test`;
export const newName = () => `Lab ${randomUUID().slice(0, 13)}`;

/** Someone with a browser of their own: cookies, an address on the network, and no JavaScript. */
export class Visitor {
  cookies = new Map<string, string>();
  // Each visitor has an address, or all of them would share one rate limit.
  ip = `198.${18 + randomInt(2)}.${randomInt(256)}.${randomInt(1, 255)}`;
  lab: Lab;

  constructor(lab: Lab) {
    this.lab = lab;
  }

  fetch = async (address: string | URL, init: RequestInit = {}): Promise<Response> => {
    const url = new URL(address, this.lab.url);
    const headers = new Headers(init.headers);
    headers.set('cf-connecting-ip', this.ip);
    if (url.origin === this.lab.url && this.cookies.size) {
      headers.set('cookie', [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; '));
    }
    return this.#keep(await fetch(url, { redirect: 'manual', ...init, headers }));
  };

  /**
   * Goes to a page as a browser does. Node's `fetch` always says `sec-fetch-mode: cors`, and to that
   * Better Auth answers with JSON instead of a redirect.
   */
  async #navigate(url: URL): Promise<Response> {
    const headers = {
      accept: 'text/html,application/xhtml+xml',
      'sec-fetch-mode': 'navigate',
      'cf-connecting-ip': this.ip,
      cookie: [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; '),
    };
    const answer = await new Promise<IncomingMessage>((resolve, reject) => {
      (url.protocol === 'https:' ? https : http).get(url, { headers }, resolve).on('error', reject);
    });
    const parts = await answer.toArray();
    const raw = answer.rawHeaders;
    const pairs = raw.flatMap((name, at) => (at % 2 ? [] : [[name, raw[at + 1]!] as [string, string]]));
    return this.#keep(new Response(Buffer.concat(parts), { status: answer.statusCode, headers: pairs }));
  }

  #keep(response: Response) {
    for (const line of response.headers.getSetCookie()) {
      const [pair = '', ...attributes] = line.split(';');
      const cut = pair.indexOf('=');
      const [name, value] = [pair.slice(0, cut), pair.slice(cut + 1)];
      if (!value || attributes.some((one) => /max-age=0$/i.test(one.trim()))) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
    return response;
  }

  /** Calls Better Auth the way its browser client does. */
  async post(path: string, body: unknown): Promise<{ status: number; body: Record<string, unknown>; headers: Headers }> {
    const response = await this.fetch(`/api/auth${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: this.lab.url },
      body: JSON.stringify(body),
    });
    const text = await response.text();
    return { status: response.status, body: text ? JSON.parse(text) : {}, headers: response.headers };
  }

  /** Follows redirects while they stay in Techie, and gives where it ends. */
  async open(address: string | URL): Promise<{ url: URL; response?: Response }> {
    let url = new URL(address, this.lab.url);
    for (let hop = 0; hop < 10; hop++) {
      if (url.origin !== this.lab.url) return { url };
      const response = await this.#navigate(url);
      const next = response.headers.get('location');
      if (!next) return { url, response };
      url = new URL(next, url);
    }
    throw new Error('Too many redirects');
  }

  async askForCode(email: string): Promise<string> {
    const before = await codes(this.lab, email);
    const { status, body } = await this.post('/email-otp/send-verification-otp', { email, type: 'sign-in' });
    if (status !== 200) throw new Error(`No code: ${status} ${JSON.stringify(body)}`);
    return this.lastCode(email, before.length);
  }

  /** Waits for an email newer than those already there. */
  async lastCode(email: string, already = 0): Promise<string> {
    for (let wait = 0; wait < 50; wait++) {
      const now = await codes(this.lab, email);
      if (now.length > already) return now[0]!;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error('The email did not arrive');
  }

  enterCode = (email: string, otp: string, query?: string) =>
    this.post('/sign-in/email-otp', { email, otp, ...(query && { oauth_query: query }) });

  finish = (publicName: string, query?: string) =>
    this.post('/account/finish', { publicName, fourteenOrOlder: true, ...(query && { oauth_query: query }) });

  session = async () => (await (await this.fetch('/api/auth/get-session')).json()) as null | Session;

  /** A person with an account, signed in. */
  static async withAccount(lab: Lab) {
    const visitor = new Visitor(lab);
    const email = newEmail();
    await visitor.enterCode(email, await visitor.askForCode(email));
    const { status, body } = await visitor.finish(newName());
    if (status !== 200) throw new Error(`No account: ${status} ${JSON.stringify(body)}`);
    return Object.assign(visitor, { email });
  }
}

type Session = { user: { id: string; name: string; email: string }; session: { id: string; token: string } };

/** The codes that arrived at an address, the newest first. */
async function codes(lab: Lab, email: string): Promise<string[]> {
  const answer = await fetch(`${lab.mail}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`);
  const { messages } = (await answer.json()) as { messages: { Subject: string }[] };
  return messages.map(({ Subject }) => Subject.slice(0, 6));
}
