import { expect, test } from '@playwright/test';
import type { GoogleAccount } from '../google';
import { signUp } from './account';
import { pretendGoogle } from './google-page';
import { visitorAt } from './known-proxy';
import { codeIn, lastEmail } from './mail';

test.use({ locale: 'en-GB', timezoneId: 'Europe/Madrid', ...visitorAt('198.51.100.31') });

const lovelace: GoogleAccount = {
  sub: '200000000000000000001',
  email: 'lovelace@gmail.com',
  email_verified: true,
  name: 'Augusta Ada King',
  picture: 'https://lh3.googleusercontent.example/lovelace',
};

test('a person changes their email, and every other device is signed out', async ({ page, browser }) => {
  const [old, next] = ['ada.ways@example.com', 'countess.ways@example.com'];
  await page.goto('/sign-in?next=/settings');
  await signUp(page, old, 'Ada Ways');
  const devices = page.getByRole('listitem').filter({ hasText: 'Chrome on' });
  await expect(devices).toHaveCount(1);

  const other = await browser.newContext({ locale: 'en-GB', timezoneId: 'Europe/Madrid' });
  const phone = await other.newPage();
  const signInOnPhone = async (email: string, codes: number) => {
    await phone.goto('/sign-in?next=/settings');
    await phone.getByLabel('Email').fill(email);
    await phone.getByRole('button', { name: 'Send code' }).click();
    await phone.getByLabel('Code').fill(codeIn(await lastEmail(email, codes)));
    await phone.getByRole('button', { name: 'Continue', exact: true }).click();
    await expect(phone).toHaveURL('/settings');
  };

  await test.step('one device is signed out from the other', async () => {
    await signInOnPhone(old, 2);
    await page.reload();
    await expect(devices).toHaveCount(2);
    await page.getByRole('button', { name: /^Sign out Chrome on/ }).click();
    await expect(devices).toHaveCount(1);
    await phone.reload();
    await expect(phone).toHaveURL('/sign-in?next=%2Fsettings');
    await signInOnPhone(old, 3);
  });

  await page.getByRole('link', { name: 'Change email' }).click();
  await page.getByRole('button', { name: 'Send code' }).click();
  await expect(page).toHaveURL('/settings/email/code');
  const toProve = await lastEmail(old, 4);
  expect(toProve.Subject).toContain('to change your Techie email');
  await page.getByLabel('Code').fill(codeIn(toProve) === '000000' ? '111111' : '000000');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByLabel('Code')).toHaveAccessibleDescription(/You have 2 tries left/);
  await page.getByLabel('Code').fill(codeIn(toProve));
  await page.getByRole('button', { name: 'Continue', exact: true }).click();

  await expect(page).toHaveURL('/settings/email');
  await page.getByLabel('New email').fill(old);
  await page.getByRole('button', { name: 'Send code' }).click();
  await expect(page.getByLabel('New email')).toHaveAccessibleDescription(/That is already your email/);
  await page.getByLabel('New email').fill(next);
  await page.getByRole('button', { name: 'Send code' }).click();
  await expect(page).toHaveURL('/settings/email/new');
  await page.getByLabel('Code').fill(codeIn(await lastEmail(next)));
  await page.getByRole('button', { name: 'Continue', exact: true }).click();

  await expect(page).toHaveURL('/settings?done=email');
  await expect(page.getByRole('status').filter({ hasText: 'Changed.' })).toBeVisible();
  await expect(page.getByText(next)).toBeVisible();
  const told = await lastEmail(old, 5);
  expect(told.Subject).toBe('The email of your Techie account has changed');
  expect(told.Text).not.toContain(next);
  expect(told.Text).toMatch(/Your Connected AIs stay connected.*\s+http:\/\/localhost:\d+\/settings\/connected-ais\s/);
  await phone.reload();
  await expect(phone).toHaveURL('/sign-in?next=%2Fsettings');
  await other.close();
});

test('a person links a Google account of another address, and it opens their account', async ({ page }) => {
  const email = 'grace.ways@example.com';
  await pretendGoogle(page, lovelace);
  await page.goto('/sign-in?next=/settings');
  await signUp(page, email, 'Grace Ways');

  await expect(page.getByText('link a second way in')).toBeVisible();
  await page.getByRole('link', { name: 'Link a Google account' }).click();
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeHidden();
  await page.getByRole('button', { name: 'Send code' }).click();
  await page.getByLabel('Code').fill(codeIn(await lastEmail(email, 2)));
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page).toHaveURL('/settings/google');

  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await page.getByRole('link', { name: 'Cancel' }).click();
  await expect(page).toHaveURL('/settings/google');
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await page.getByRole('link', { name: 'Accept' }).click();
  await expect(page).toHaveURL('/settings?done=google');
  await expect(page.getByRole('status').filter({ hasText: 'Linked.' })).toBeVisible();
  await expect(page.getByText('you can still get in with Google, but only with an account that is not this same one')).toBeVisible();

  await test.step('and now it proves who they are, without a code', async () => {
    await page.getByRole('link', { name: 'Change email' }).click();
    await page.getByRole('button', { name: 'Continue with Google' }).click();
    await page.getByRole('link', { name: 'Accept' }).click();
    await expect(page).toHaveURL('/settings/email');
    await expect(page.getByLabel('New email')).toBeVisible();
  });

  await page.goto('/settings');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible();
  await page.goto('/sign-in?next=/settings');
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await page.getByRole('link', { name: 'Accept' }).click();
  await expect(page.getByLabel('Public Name')).toHaveValue('Grace Ways');
});

test('no page of the ways in is seen without a session', async ({ page }) => {
  for (const path of ['/settings/email', '/settings/email/code', '/settings/email/new', '/settings/google', '/settings/google/code']) {
    await page.goto(path);
    await expect(page).toHaveURL(`/sign-in?next=${encodeURIComponent(path)}`);
  }
});
