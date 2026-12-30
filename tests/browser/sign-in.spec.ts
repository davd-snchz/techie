import { expect, test } from '@playwright/test';
import { codeIn, lastEmail } from './mail';

test.describe('a new person who reads Spanish', () => {
  test.use({ locale: 'es-ES', timezoneId: 'Europe/Madrid' });

  test('opens a private address, signs up with a code and lands there', async ({ page, browser }) => {
    const email = 'lucia@example.com';
    await page.goto('/settings?from=a-link');
    await expect(page).toHaveURL('/sign-in?next=%2Fsettings%3Ffrom%3Da-link');

    await page.getByLabel('Correo').fill('lucia');
    await page.getByRole('button', { name: 'Enviar código' }).click();
    await expect(page.getByLabel('Correo')).toHaveAccessibleDescription(/Eso no es un correo/);
    await page.getByLabel('Correo').fill(email);
    await page.getByRole('button', { name: 'Enviar código' }).click();
    await expect(page.getByText('Lo hemos enviado a lucia@example.com')).toBeVisible();
    await expect(page.getByText('Tu sesión seguirá abierta en este dispositivo hasta que pases 30 días sin usar Techie.')).toBeVisible();

    const sent = await lastEmail(email);
    const code = codeIn(sent);
    expect(sent.Subject).toBe(`${code} es tu código de Techie`);
    expect(sent.Text).toContain('Vale durante 10 minutos');

    await page.getByLabel('Código').fill(code === '000000' ? '111111' : '000000');
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect(page.getByLabel('Código')).toHaveAccessibleDescription('Ese código no es correcto. Te quedan 2 intentos.');
    await page.getByLabel('Código').fill(code);
    await page.getByRole('button', { name: 'Continuar' }).click();

    const publicName = page.getByLabel('Nombre público');
    await expect(publicName).toHaveValue('');
    await expect(publicName).toHaveAccessibleDescription('Se verá en tus publicaciones. De 3 a 30 caracteres.');
    await publicName.fill('Lucía R.');
    await page.getByRole('button', { name: 'Crear mi cuenta' }).click();
    await expect(page.getByText('Hay que tener 14 años o más para crear una cuenta.')).toBeVisible();
    await expect(publicName).toHaveValue('Lucía R.');
    await page.getByLabel('Tengo 14 años o más').check();
    await page.getByRole('button', { name: 'Crear mi cuenta' }).click();

    await expect(page).toHaveURL('/settings?from=a-link');
    await expect(page.getByLabel('Nombre público')).toHaveValue('Lucía R.');

    await test.step('and signs in from another browser, in English until Techie knows who it is', async () => {
      const other = await browser.newContext({ locale: 'en-GB' });
      const phone = await other.newPage();
      await phone.goto('/');
      await phone.getByRole('link', { name: 'Sign in' }).click();
      await phone.getByLabel('Email').fill(email);
      await phone.getByRole('button', { name: 'Send code' }).click();
      await expect(phone.getByText('We sent it to lucia@example.com')).toBeVisible();
      await expect(phone.getByText('You stay signed in on this device until you go 30 days without using Techie.')).toBeVisible();
      await phone.getByRole('button', { name: 'Send a new code' }).click();
      await expect(phone.getByText('We sent a new code.')).toBeVisible();

      const again = await lastEmail(email, 3);
      expect(again.Subject).toBe(`${codeIn(again)} is your Techie code`);
      await phone.getByLabel('Code').fill(codeIn(again));
      await phone.getByRole('button', { name: 'Continue' }).click();
      await phone.getByRole('link', { name: 'Ajustes' }).click();
      await expect(phone.getByLabel('Nombre público')).toHaveValue('Lucía R.');
      await other.close();
    });

    await test.step('and signs out', async () => {
      await page.getByRole('button', { name: 'Cerrar sesión' }).click();
      await expect(page.getByRole('link', { name: 'Entrar' })).toBeVisible();
      await page.goto('/settings');
      await expect(page).toHaveURL('/sign-in?next=%2Fsettings');
    });
  });
});

test('signing in never leads out of Techie', async ({ page }) => {
  await page.goto('/sign-in?next=https://evil.example/');
  for (const next of await page.locator('input[name=next]').all()) await expect(next).toHaveValue('/');
  await expect(page.locator('input[name=next]')).toHaveCount(2);
});
