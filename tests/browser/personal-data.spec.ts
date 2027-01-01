import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { signUp } from './account';
import { testNow } from './now';
import { startWithOwnClock } from './own-clock';

test.use({ locale: 'en-GB', timezoneId: 'Europe/Madrid' });

for (const { locale, title, controller, mailbox, basis, settings, unused } of [
  { locale: 'en-GB', title: 'Privacy', controller: 'David is the controller of your data in Techie', mailbox: 'If you write to us, your message goes through Cloudflare and arrives at a Gmail mailbox, from Google.', basis: 'We use your data to give you the service that you ask for when you create the account. The IP addresses, the limits and the Reports, because we have a legitimate interest in keeping Techie safe and the Feed clean.', settings: 'Settings', unused: 'nobody uses for 24 months' },
  { locale: 'es-ES', title: 'Privacidad', controller: 'David es responsable del tratamiento de tus datos en Techie', mailbox: 'Si nos escribes, tu mensaje pasa por Cloudflare y llega a un buzón de Gmail, de Google.', basis: 'Usamos tus datos para darte el servicio que pides al crear la cuenta. Las direcciones IP, los límites y las denuncias, porque tenemos un interés legítimo en que Techie sea seguro y el Feed esté limpio.', settings: 'Ajustes', unused: 'nadie usa durante 24 meses' },
]) {
  test.describe(`a visitor whose browser is in ${locale}`, () => {
    test.use({ locale });

    test('reads who handles the data, from the foot of the front page', async ({ page, context }) => {
      await page.goto('/');
      await page.getByRole('contentinfo').getByRole('link', { name: title }).click();

      await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
      await expect(page.getByText(controller)).toBeVisible();
      await expect(page.getByText(mailbox)).toBeVisible();
      await expect(page.getByText(basis)).toBeVisible();
      await expect(page.getByText(unused)).toBeVisible();
      await expect(page.getByText(/el número que identifica tu cuenta de Google|the number that identifies your Google account/)).toBeVisible();
      await expect(page.getByText(/Anyone can see your Posts, with or without an account|Tus publicaciones puede verlas cualquiera, con cuenta o sin ella/)).toBeVisible();
      await expect(page.getByRole('link', { name: 'privacy@example.com' }).first()).toHaveAttribute('href', 'mailto:privacy@example.com');
      // What the GDPR asks to be told, besides who, what and until when: where it goes, the rights, and to whom to complain.
      await expect(page.getByText(/These companies and Google are from the United States|Estas empresas y Google son de Estados Unidos/)).toBeVisible();
      await expect(page.getByText(/limit how we use it or object to it|limitar cómo los usamos u oponerte/)).toBeVisible();
      await expect(page.getByRole('link', { name: 'Agencia Española de Protección de Datos' })).toHaveAttribute('href', 'https://www.aepd.es');
      await expect(page.getByText(/30 days after you last use it|30 días después de la última vez que la usas/)).toBeVisible();
      for (const provider of ['Cloudflare', 'Resend']) await expect(page.getByText(provider, { exact: true })).toBeVisible();
      // This Techie has no backups, so it does not say that it does.
      await expect(page.getByText(/Backblaze|backup|copias de seguridad/)).toHaveCount(0);
      await expect(page.getByRole('main').getByRole('link', { name: settings })).toHaveAttribute('href', '/settings');

      // What the Feed keeps in the tab is not a cookie, but it is told too.
      await expect(page.getByText(/the tab also remembers which Post is open|la pestaña también recuerda qué publicación tienes abierta/)).toBeVisible();

      // Reading leaves nothing in the browser, so there is nothing to ask permission for.
      expect(await context.cookies()).toEqual([]);
    });
  });
}

for (const { locale, keeper, howLong } of [
  { locale: 'en-GB', keeper: 'Keeps our backups, encrypted: it cannot read them.', howLong: 'stays in the backups for about 4 weeks' },
  { locale: 'es-ES', keeper: 'Guarda nuestras copias de seguridad, cifradas: no puede leerlas.', howLong: 'sigue en las copias de seguridad unas 4 semanas' },
]) {
  test.describe(`where there are backups, a visitor whose browser is in ${locale}`, () => {
    test.use({ locale });

    test('reads who keeps them and for how long', async ({ page }) => {
      const techie = await startWithOwnClock(testNow, { BACKUPS: 'yes' });
      try {
        await page.goto(`${techie.url}/privacy`);
        await expect(page.getByText('Backblaze', { exact: true })).toBeVisible();
        await expect(page.getByText(keeper)).toBeVisible();
        await expect(page.getByText(howLong)).toBeVisible();
      } finally {
        await techie.stop();
      }
    });
  });
}

test('a person takes their data away, and then deletes the account', async ({ page, context }) => {
  await page.goto('/sign-in?next=/settings');
  await signUp(page, 'iris@example.com', 'Iris');
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download my data' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('techie-2027-03-06.json');
  expect(JSON.parse(await readFile(await download.path(), 'utf8'))).toMatchObject({
    // Opening a page has counted as a use of the account.
    account: { email: 'iris@example.com', publicName: 'Iris', lastUsedAt: new Date(testNow).toISOString() },
    opportunities: [],
  });

  await page.getByRole('link', { name: 'Delete account' }).click();
  await expect(page.getByText('This is the account of Iris, iris@example.com')).toBeVisible();
  await page.getByRole('link', { name: 'Keep my account' }).click();
  await expect(page).toHaveURL('/settings');

  await page.getByRole('link', { name: 'Delete account' }).click();
  await page.getByRole('button', { name: 'Delete for good' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your account no longer exists');
  expect((await context.cookies()).map(({ name }) => name)).toEqual([]);
  await page.goto('/settings');
  await expect(page).toHaveURL('/sign-in?next=%2Fsettings');
});

test('the data is not given without a session', async ({ page }) => {
  await page.goto('/settings/download');
  await expect(page).toHaveURL('/sign-in?next=%2Fsettings');
});
