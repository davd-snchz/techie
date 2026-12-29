// The real Claude Code of this computer, with an empty configuration of its own: it does not touch
// yours, and it asks nothing of a model. A real browser does what the person would do.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { chromium } from '@playwright/test';
import { newEmail, newName, openLab, Visitor } from './visitor.ts';

const lab = openLab();
const home = mkdtempSync(path.join(tmpdir(), 'techie-lab-claude-'));
after(async () => {
  await lab.database.end();
  rmSync(home, { recursive: true, force: true });
});

const own = Object.entries(process.env).filter(([name]) => !/^(CLAUDE|ANTHROPIC)/.test(name));
const env = { ...Object.fromEntries(own), CLAUDE_CONFIG_DIR: home } as unknown as NodeJS.ProcessEnv;
const claude = (...args: string[]) => spawnSync('claude', ['mcp', ...args], { cwd: home, env, encoding: 'utf8' }).stdout;
const missing = spawnSync('claude', ['--version']).status !== 0 && 'there is no `claude` here';

test('the real Claude Code connects, and the person makes the account on the way', { skip: missing, timeout: 120_000 }, async () => {
  claude('add', '--transport', 'http', '--scope', 'user', 'techie-lab', `${lab.url}/mcp`);
  assert.match(claude('list'), /techie-lab.*Needs authentication/);

  // It only signs in from a terminal, so `script` gives it one, wide enough not to cut the address.
  const login = spawn('script', ['-qefc', 'stty cols 4000; claude mcp login --no-browser techie-lab', '/dev/null'], { cwd: home, env });
  let screen = '';
  login.stdout.on('data', (part) => (screen += part));
  const ended = new Promise((resolve) => login.once('exit', resolve));
  const seen = async (what: RegExp) => {
    for (let wait = 0; wait < 300; wait++) {
      const found = what.exec(screen);
      if (found) return found[0];
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error(`Claude Code never said ${what}: ${screen}`);
  };
  const address = await seen(/https?:\/\/localhost:\d+\/api\/auth\/oauth2\/authorize\?[^\s\x1b\x07]+/);
  assert.match(address, /claude-code-client-metadata/, 'it uses its Client ID Metadata Document');

  const browser = await chromium.launch();
  try {
    const visitor = new Visitor(lab);
    const page = await browser.newPage({ ignoreHTTPSErrors: true, extraHTTPHeaders: { 'cf-connecting-ip': visitor.ip } });
    const [email, name] = [newEmail(), newName()];
    await page.goto(address);
    await page.getByLabel('Email').fill(email);
    await page.getByRole('button', { name: 'Send me a code' }).click();
    await page.getByLabel('Code sent to').fill(await visitor.lastCode(email));
    await page.getByRole('button', { name: 'Enter' }).click();
    await page.getByLabel('Public Name').fill(name);
    await page.getByLabel('I am 14 or older').check();
    await page.getByRole('button', { name: 'Create my account' }).click();
    await page.getByText('It calls itself Claude Code').waitFor();
    const gone = page.waitForRequest(/\/callback\?/);
    await page.getByRole('button', { name: 'Accept' }).click();
    const back = (await gone).url();
    await new Promise((resolve) => setTimeout(resolve, 1500));
    if (login.exitCode === null) login.stdin.write(`${back}\r`);
    await ended;

    assert.match(claude('list'), /techie-lab.*Connected/);
    const [{ count }] = (
      await lab.database.query(
        `select count(*)::int from oauth_consent join "user" on "user".id = user_id where email = $1 and client_id like '%claude-code%'`,
        [email],
      )
    ).rows;
    assert.equal(count, 1);

    await page.goto(`${lab.url}/lab/me`);
    await page.getByRole('button', { name: 'Disconnect' }).click();
    await page.getByRole('button', { name: 'Disconnect' }).waitFor({ state: 'detached' });
    assert.doesNotMatch(claude('list'), /techie-lab.*Connected/);
    assert.ok(readFileSync(path.join(home, '.claude.json'), 'utf8').includes('techie-lab'));
  } finally {
    await browser.close();
    login.kill();
  }
});
