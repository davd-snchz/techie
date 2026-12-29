import { expect, test, type Page } from '@playwright/test';
import { knownProxy, startProxy } from './known-proxy';
import { lastEmail } from './mail';

const wait = /You asked for a code less than a minute ago/;

async function askForCode(page: Page, address: string, email: string) {
  await page.goto(`${address}/sign-in`);
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send code' }).click();
}

/** Asks for an address as many codes as it can have in a minute from one IP, and one more. */
async function useUp(page: Page, address: string, email: string) {
  for (let i = 0; i < 10; i++) {
    await askForCode(page, address, email);
    await expect(page.getByText(`We sent it to ${email}`)).toBeVisible();
  }
  await askForCode(page, address, email);
  await expect(page.getByLabel('Email')).toHaveAccessibleDescription(wait);
}

test('behind the known proxy each visitor has their own limit, and the link of an email opens the way', async ({ page }) => {
  test.slow();
  const email = 'known@example.com';
  let visitor = '203.0.113.1';
  const proxy = await startProxy(knownProxy, () => visitor);
  await useUp(page, proxy.url, email);

  visitor = '203.0.113.2';
  await askForCode(page, proxy.url, email);
  await expect(page.getByText(`We sent it to ${email}`)).toBeVisible();

  visitor = '203.0.113.1';
  const { Text } = await lastEmail(email, 11);
  const link = new URL(/http\S+/.exec(Text)![0]);
  await page.goto(proxy.url + link.pathname + link.search);
  await expect(page).toHaveURL(`${proxy.url}/sign-in`);
  await askForCode(page, proxy.url, email);
  await expect(page.getByText(`We sent it to ${email}`)).toBeVisible();
  proxy.stop();
});

test('from anywhere else, changing the header does not make a new visitor', async ({ page }) => {
  test.slow();
  let times = 0;
  const forger = await startProxy('127.0.0.3', () => `203.0.113.${(times += 1) % 250}`);
  await useUp(page, forger.url, 'forged@example.com');
  forger.stop();
});
