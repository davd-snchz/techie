import { expect, test, type Page } from '@playwright/test';
import { knownProxy, startProxy } from './known-proxy';
import { lastEmail } from './mail';

const tooMany = /Too many codes have been asked for/;

async function askForCode(page: Page, address: string, email: string) {
  await page.goto(`${address}/sign-in`);
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send code' }).click();
}

/** Asks for a code for as many different people as one IP can have in an hour. */
async function useUp(page: Page, address: string, name: string) {
  for (let i = 0; i < 20; i++) {
    await askForCode(page, address, `${name}${i}@example.com`);
    await expect(page.getByText(`We sent it to ${name}${i}@example.com`)).toBeVisible();
  }
  await askForCode(page, address, `${name}@example.com`);
  await expect(page.getByLabel('Email')).toHaveAccessibleDescription(tooMany);
}

test('behind the known proxy each visitor has their own limit, and the link of an email opens the way', async ({ page }) => {
  test.slow();
  let visitor = '203.0.113.1';
  const proxy = await startProxy(knownProxy, () => visitor);
  await useUp(page, proxy.url, 'known');

  const { Text } = await lastEmail('known0@example.com');
  const link = new URL(/http\S+/.exec(Text)![0]);
  await page.goto(proxy.url + link.pathname + link.search);
  await expect(page).toHaveURL(`${proxy.url}/sign-in`);
  await askForCode(page, proxy.url, 'known0@example.com');
  await expect(page.getByText('We sent it to known0@example.com')).toBeVisible();

  visitor = '203.0.113.2';
  await askForCode(page, proxy.url, 'known@example.com');
  await expect(page.getByText('We sent it to known@example.com')).toBeVisible();
  proxy.stop();
});

test('from anywhere else, changing the header does not make a new visitor', async ({ page }) => {
  test.slow();
  let times = 0;
  const forger = await startProxy('127.0.0.3', () => `203.0.113.${(times += 1) % 250}`);
  await useUp(page, forger.url, 'forged');
  forger.stop();
});
