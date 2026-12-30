import type { Page } from '@playwright/test';
import { codeIn, lastEmail } from './mail';

/** Goes from the sign-in page to where it leads, with a new account. The page is in English. */
export async function signUp(page: Page, email: string, publicName: string): Promise<void> {
  await signIn(page, email);
  await page.getByLabel('Public Name').fill(publicName);
  await page.getByLabel('I am 14 or older').check();
  await page.getByRole('button', { name: 'Create my account' }).click();
}

/** The same with an account that already exists. `count` is how many codes have been sent to it, with this one. */
export async function signIn(page: Page, email: string, count = 1): Promise<void> {
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send code' }).click();
  await page.getByLabel('Code').fill(codeIn(await lastEmail(email, count)));
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
}
