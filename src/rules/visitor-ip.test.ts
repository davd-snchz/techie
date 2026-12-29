import { expect, test } from 'vitest';
import { visitorIp } from './visitor-ip';

const proxies = ['172.20.0.3', '10.0.0.0/8', 'fd00::/8'];

test('behind the known proxy, the visitor is the one its header says', () => {
  expect(visitorIp({ from: '172.20.0.3', said: '203.0.113.7', proxies })).toBe('203.0.113.7');
  expect(visitorIp({ from: '::ffff:172.20.0.3', said: ' 2001:db8::7 ', proxies })).toBe('2001:db8::7');
  expect(visitorIp({ from: '10.4.5.6', said: '203.0.113.7', proxies })).toBe('203.0.113.7');
  expect(visitorIp({ from: 'fd00::5', said: '203.0.113.7', proxies })).toBe('203.0.113.7');
});

test('a header from anywhere else is ignored', () => {
  expect(visitorIp({ from: '172.20.0.4', said: '203.0.113.7', proxies })).toBe('172.20.0.4');
  expect(visitorIp({ from: '::ffff:172.20.0.1', said: '203.0.113.7', proxies })).toBe('172.20.0.1');
  expect(visitorIp({ from: '172.20.0.3', said: '203.0.113.7', proxies: [] })).toBe('172.20.0.3');
});

test('of a list, only the address that the proxy itself added counts: the visitor can write the others', () => {
  expect(visitorIp({ from: '172.20.0.3', said: '1.1.1.1, 203.0.113.7', proxies })).toBe('203.0.113.7');
  expect(visitorIp({ from: '172.20.0.3', said: ['1.1.1.1', '203.0.113.7'], proxies })).toBe('203.0.113.7');
});

test('if the proxy says no address, the visitor is the proxy', () => {
  for (const said of [undefined, '', 'unknown', '203.0.113.7,']) {
    expect(visitorIp({ from: '172.20.0.3', said, proxies })).toBe('172.20.0.3');
  }
});
