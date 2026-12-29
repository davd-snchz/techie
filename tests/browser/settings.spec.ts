import { expect, test, type Page } from '@playwright/test';
import { codeIn, lastEmail } from './mail';

test.use({ locale: 'en-GB', timezoneId: 'Europe/Madrid' });

async function signIn(page: Page, email: string, { newName, codes = 1 }: { newName?: string; codes?: number }) {
  await page.goto('/sign-in?next=/settings');
  await page.locator('input[name=email]').fill(email);
  await page.getByRole('button', { name: /^(Send code|Enviar código)$/ }).click();
  await expect(page).toHaveURL(/\/sign-in\/code/);
  await page.locator('input[name=code]').fill(codeIn(await lastEmail(email, codes)));
  await page.locator('form button').first().click();
  if (newName) {
    await page.getByLabel('Public Name').fill(newName);
    await page.getByLabel('I am 14 or older').check();
    await page.getByRole('button', { name: 'Create my account' }).click();
  }
  await expect(page).toHaveURL('/settings');
}

test('a person changes how Techie calls them, speaks, looks and counts time, on every device', async ({ page, browser }) => {
  const email = 'noor@example.com';
  await signIn(page, email, { newName: 'Noor' });

  await expect(page.getByText('Nobody can recover an account by hand')).toBeVisible();

  const name = page.getByLabel('Public Name');
  await expect(name).toHaveValue('Noor');
  await name.fill('No');
  await page.getByRole('button', { name: 'Save name' }).click();
  await expect(name).toHaveAccessibleDescription(/It needs from 3 to 30 characters/);
  await expect(name).toHaveValue('No');
  await name.fill('  Noor   B. ');
  await page.getByRole('button', { name: 'Save name' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
  await expect(name).toHaveValue('Noor B.');

  const html = page.locator('html');
  await expect(page.getByRole('button', { name: 'By view' })).toHaveAttribute('aria-pressed', 'true');
  await expect(html).toHaveAttribute('data-surface', 'day');
  await page.getByRole('button', { name: 'Night', exact: true }).click();
  await expect(html).toHaveAttribute('data-surface', 'night');

  // The clock is at Saturday 20:00 in UTC, which in Auckland is already Sunday.
  const zone = page.getByRole('combobox', { name: 'Time zone' });
  await expect(zone).toHaveValue('Europe/Madrid');
  await zone.selectOption({ label: 'Auckland' });
  await page.getByRole('button', { name: 'Save time zone' }).click();
  // The device is still in Madrid.
  const offer = page.getByRole('complementary', { name: 'Time zone' });
  await expect(offer).toBeVisible();
  await expect(zone).toHaveValue('Pacific/Auckland');
  await offer.getByRole('button', { name: 'Keep Auckland time' }).click();
  await expect(offer).toBeHidden();

  await page.getByRole('button', { name: 'Español' }).click();
  await expect(html).toHaveAttribute('lang', 'es');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ajustes');

  await test.step('another device, in English and in Madrid, finds it all', async () => {
    const other = await browser.newContext({ locale: 'en-GB', timezoneId: 'Europe/Madrid' });
    const phone = await other.newPage();
    await signIn(phone, email, { codes: 2 });
    await expect(phone.locator('html')).toHaveAttribute('lang', 'es');
    await expect(phone.locator('html')).toHaveAttribute('data-surface', 'night');
    await expect(phone.getByLabel('Nombre público')).toHaveValue('Noor B.');
    await expect(phone.getByRole('combobox', { name: 'Zona horaria' })).toHaveValue('Pacific/Auckland');

    await phone.goto('/');
    await expect(phone.getByText('Hoy, dom 7 mar 2027')).toBeVisible();
    await expect(phone.getByRole('complementary')).toBeHidden();
    await test.step('and the language at the foot changes the account too', async () => {
      await phone.getByRole('button', { name: 'English' }).click();
      await expect(phone.locator('html')).toHaveAttribute('lang', 'en');
      await page.reload();
      await expect(html).toHaveAttribute('lang', 'en');
    });
    await other.close();
  });
});

test('a device in another zone is offered it, and nothing changes until the person says so', async ({ page, browser }) => {
  const email = 'kai@example.com';
  await signIn(page, email, { newName: 'Kai' });
  await expect(page.getByRole('combobox', { name: 'Time zone' })).toBeVisible();
  await expect(page.getByRole('complementary')).toBeHidden();

  const travelling = await browser.newContext({ locale: 'en-GB', timezoneId: 'Pacific/Auckland' });
  const phone = await travelling.newPage();
  await signIn(phone, email, { codes: 2 });
  const offer = phone.getByRole('complementary', { name: 'Time zone' });
  await expect(offer).toContainText('Your dates are on Madrid time. This device is on Auckland time.');
  await phone.goto('/');
  await expect(phone.getByText('Today, Sat 6 Mar 2027')).toBeVisible();

  await offer.getByRole('button', { name: 'Use Auckland time' }).click();
  await expect(phone.getByText('Today, Sun 7 Mar 2027')).toBeVisible();
  await expect(offer).toBeHidden();
  await travelling.close();
});

test('the button of a form that is being sent says so, and the others only rest', async ({ page }) => {
  await signIn(page, 'wu@example.com', { newName: 'Chien-Shiung' });
  let answer = () => {};
  const waits = new Promise<void>((resolve) => (answer = resolve));
  await page.route('/settings', async (route) => {
    if (route.request().method() === 'POST') await waits;
    await route.continue();
  });

  const save = page.getByRole('button', { name: 'Save name' });
  await save.click();
  await expect(save).toHaveAttribute('aria-busy', 'true');
  await expect(save).toBeDisabled();
  await expect(page.locator('[aria-busy=true]')).toHaveCount(1);
  answer();
  await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
  await expect(save).toBeEnabled();
  await expect(page.locator('[aria-busy=true]')).toHaveCount(0);
});
