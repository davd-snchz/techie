import { expect, test } from '@playwright/test';
import tokens from '../../brand/tokens.json' with { type: 'json' };

test.describe('a browser that asks for Spanish', () => {
  test.use({ locale: 'es-ES', timezoneId: 'Europe/Madrid' });

  test('reads Techie in Spanish until the visitor changes it', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Becas, hackathons, prácticas, ofertas: todas las fechas en un sitio.',
    );
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    await expect(page.getByText('Hoy, sáb 6 mar 2027')).toBeVisible();

    await page.getByRole('button', { name: 'English' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Scholarships, hackathons, internships, jobs: every date in one place.',
    );
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });
});

test.describe('a browser that asks for neither English nor Spanish', () => {
  test.use({ locale: 'fr-FR', timezoneId: 'Pacific/Auckland' });

  test('reads Techie in English, with the day of its own time zone', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByText('Today, Sun 7 Mar 2027')).toBeVisible();
  });
});

test('day and night are drawn with the colours of the brand', async ({ page }) => {
  await page.goto('/');

  const day = page.locator('html');
  await expect(day).toHaveCSS('background-color', rgb(tokens.color.paper.$value));
  await expect(day).toHaveCSS('color', rgb(tokens.color.ink.$value));

  const night = page.getByRole('contentinfo');
  await expect(night).toHaveCSS('background-color', rgb(tokens.color.ink.$value));
  await expect(night).toHaveCSS('color', rgb(tokens.color.paper.$value));
});

/** `#0B0B0C` as the browser says it: `rgb(11, 11, 12)`. */
function rgb(hex: string) {
  const channels = [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));
  return `rgb(${channels.join(', ')})`;
}
