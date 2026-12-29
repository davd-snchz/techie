import type { Page } from '@playwright/test';
import { codeIn, lastEmail } from './mail';

/** Goes from the sign-in page to where it leads, with a new account. The page is in English. */
export async function signUp(page: Page, email: string, publicName: string): Promise<void> {
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send code' }).click();
  await page.getByLabel('Code').fill(codeIn(await lastEmail(email)));
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByLabel('Public Name').fill(publicName);
  await page.getByLabel('I am 14 or older').check();
  await page.getByRole('button', { name: 'Create my account' }).click();
}
