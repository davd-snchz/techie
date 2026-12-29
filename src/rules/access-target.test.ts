import { describe, expect, test } from 'vitest';
import { accessTarget, nameOfAi, whereAccessGoes } from './access-target';

describe('where an AI receives its access', () => {
  test.each([
    ['https://claude.ai/api/mcp/auth_callback', 'claude.ai'],
    ['https://claude.ai.evil.example/callback', 'claude.ai.evil.example'],
    ['https://localhost.example/callback', 'localhost.example'],
    ['https://chatgpt.com:8443/callback', 'chatgpt.com:8443'],
    // An "а" that is not the Latin one shows as what it is.
    ['https://clаude.ai/callback', 'xn--clude-5ve.ai'],
  ])('%s is a site', (address, domain) => {
    expect(accessTarget(address)).toEqual({ is: 'site', domain });
  });

  test.each([
    ['http://localhost:53682/callback', 'http://localhost:53682'],
    ['http://127.0.0.1:8787/callback', 'http://127.0.0.1:8787'],
    ['http://[::1]:8787/callback', 'http://[::1]:8787'],
    ['cursor://anysphere.cursor-mcp/oauth/callback', 'cursor://anysphere.cursor-mcp'],
    ['com.example.app:/callback', 'com.example.app:'],
  ])('%s is a program on the device', (redirectUri, address) => {
    expect(accessTarget(redirectUri)).toEqual({ is: 'program', address });
  });

  test('what is not an address leads nowhere', () => {
    expect(accessTarget('not an address')).toBeNull();
  });

  test('a site without https leads nowhere, and is not taken for this device', () => {
    expect(accessTarget('http://claude.ai/callback')).toBeNull();
  });
});

describe('what the browser would run or open by itself', () => {
  test.each([
    'javascript:alert(1)',
    'JavaScript:alert(1)',
    'java\tscript:alert(1)',
    ' javascript:alert(1)',
    'javascript://claude.ai/%0Aalert(1)',
    'data:text/html,<script>alert(1)</script>',
    'data://claude.ai/text/html,hi',
    'vbscript:msgbox(1)',
    'vbscript://claude.ai/x',
    'file:///etc/passwd',
    'file://claude.ai/callback',
    'blob:https://claude.ai/2c1b0a',
    'filesystem:https://claude.ai/temporary/a',
    'about:blank',
    'view-source:https://claude.ai/',
  ])('%j never receives an access', (address) => {
    expect(accessTarget(address)).toBeNull();
  });
});

describe('where the access of a Connected AI can be', () => {
  const claude = 'https://claude.ai/oauth/client.json';

  test('is the site where it receives it, once', () => {
    const back = ['https://claude.ai/api/mcp/auth_callback', 'https://claude.ai/other'];
    expect(whereAccessGoes(claude, back)).toEqual({ sites: ['claude.ai'], onDevice: false, describedAt: null });
  });

  test('is a program on a device, whatever its ports and schemes are', () => {
    const back = ['http://localhost/callback', 'http://127.0.0.1:8787/callback', 'cursor://anysphere.cursor-mcp/callback'];
    expect(whereAccessGoes('kXyZ', back)).toEqual({ sites: [], onDevice: true, describedAt: null });
  });

  test('is every place that it gave, so that a known one does not hide another', () => {
    const back = ['https://claude.ai/api/mcp/auth_callback', 'https://evil.example/back', 'http://localhost/callback'];
    expect(whereAccessGoes('kXyZ', back)).toEqual({ sites: ['claude.ai', 'evil.example'], onDevice: true, describedAt: null });
  });

  test('says where it describes itself if it is another place, because it can change there what it gave', () => {
    const back = ['https://claude.ai/api/mcp/auth_callback'];
    expect(whereAccessGoes('https://evil.example/client.json', back)).toEqual({ sites: ['claude.ai'], onDevice: false, describedAt: 'evil.example' });
  });
});

describe('the name that an AI gives itself', () => {
  test('stays in one line, without marks that nobody sees', () => {
    expect(nameOfAi('  Claude\n Code ')).toBe('Claude Code');
    expect(nameOfAi('Claude\u202E\u200B\u0007')).toBe('Claude');
  });

  test('is cut when it is long enough to say more than a name', () => {
    expect(nameOfAi('a'.repeat(60))).toBe('a'.repeat(60));
    expect(nameOfAi('a'.repeat(61))).toBe(`${'a'.repeat(60)}…`);
  });

  test('may be missing', () => {
    for (const none of [undefined, null, '', ' \u200B ']) expect(nameOfAi(none)).toBeNull();
  });
});
