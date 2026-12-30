import { expect, test } from '@playwright/test';

for (const { locale, privacy, link, title, reasons, decides, disagree } of [
  {
    locale: 'en-GB',
    privacy: 'Privacy',
    link: 'rules of the Feed',
    title: 'Rules of the Feed',
    reasons: ['Spam', 'Misleading or fraudulent', 'Offensive', 'Another one. Then we write which.'],
    decides: 'No machine decides by itself',
    disagree: 'Write to privacy@example.com.',
  },
  {
    locale: 'es-ES',
    privacy: 'Privacidad',
    link: 'normas del Feed',
    title: 'Normas del Feed',
    reasons: ['Spam', 'Engañosa o fraudulenta', 'Ofensiva', 'Otro. Entonces escribimos cuál.'],
    decides: 'Ninguna máquina decide por su cuenta',
    disagree: 'Escribe a privacy@example.com.',
  },
]) {
  test.describe(`a visitor whose browser is in ${locale}`, () => {
    test.use({ locale });

    test('reads the rules of the Feed, from the privacy page', async ({ page }) => {
      await page.goto('/feed');
      await page.getByRole('contentinfo').getByRole('link', { name: privacy }).click();
      await page.getByRole('main').getByRole('link', { name: link }).click();

      await expect(page).toHaveURL('/feed/rules');
      await expect(page).toHaveTitle(`${title} · Techie`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
      await expect(page.getByRole('main').getByRole('listitem')).toHaveText(reasons);
      await expect(page.getByText(decides)).toBeVisible();
      await expect(page.getByText(disagree)).toBeVisible();
      await expect(page.getByRole('link', { name: 'privacy@example.com' })).toHaveAttribute('href', 'mailto:privacy@example.com');

      await page.getByRole('main').getByRole('link', { name: 'Feed', exact: true }).click();
      await expect(page).toHaveURL('/feed');
    });
  });
}
