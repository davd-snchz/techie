import { expect, test, type Page } from '@playwright/test';
import { acceptAtGoogle, refuseAtGoogle, type GoogleAccount } from '../google';
import { codeIn, lastEmail } from './mail';

const noether: GoogleAccount = {
  sub: '100000000000000000001',
  email: 'noether@gmail.com',
  email_verified: true,
  name: 'Amalie Emmy Noether',
  picture: 'https://lh3.googleusercontent.example/noether',
};

/** The page of Google, on its real address, with the two things that a person can do there. */
async function pretendGoogle(page: Page, account: GoogleAccount) {
  await page.route('https://accounts.google.com/**', (route) => {
    const asked = route.request().url();
    const link = (name: string, address: string) => `<a href="${address.replaceAll('&', '&amp;')}">${name}</a>`;
    const body = link('Accept', acceptAtGoogle(asked, account)) + link('Cancel', refuseAtGoogle(asked));
    return route.fulfill({ contentType: 'text/html', body });
  });
  // Pressed before the page has its JavaScript, the button works as a plain form, and the server answers with a
  // redirect. Playwright does not let a test answer where a redirect leads, so here the browser goes by itself.
  await page.route(/\/sign-in(\?|$)/, async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    const response = await route.fetch({ maxRedirects: 0 });
    if (response.status() !== 303) return route.fulfill({ response });
    const { location = '', ...headers } = response.headers();
    const body = `<meta http-equiv="refresh" content="0;url=${location.replaceAll('&', '&amp;')}">`;
    return route.fulfill({ status: 200, headers: { ...headers, 'content-type': 'text/html' }, body });
  });
}

test('a new person signs up with Google and lands where they were going', async ({ page }) => {
  await pretendGoogle(page, noether);
  await page.goto('/settings');

  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await page.getByRole('link', { name: 'Cancel' }).click();
  await expect(page).toHaveURL('/sign-in?next=%2Fsettings');
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await page.getByRole('link', { name: 'Accept' }).click();

  await expect(page.getByLabel('Public Name')).toHaveValue('');
  await expect(page.getByText('Emmy')).toHaveCount(0);
  await page.getByLabel('Public Name').fill('Emmy N.');
  await page.getByLabel('I am 14 or older').check();
  await page.getByRole('button', { name: 'Create my account' }).click();
  await expect(page).toHaveURL('/settings');
  await expect(page.getByLabel('Public Name')).toHaveValue('Emmy N.');

  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible();
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await page.getByRole('link', { name: 'Accept' }).click();
  await expect(page).toHaveURL('/settings');
  await expect(page.getByLabel('Public Name')).toHaveValue('Emmy N.');
});

test.describe('a browser without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('can also continue with Google', async ({ page }) => {
    await pretendGoogle(page, { ...noether, sub: '100000000000000000003', email: 'hopper@gmail.com' });
    await page.goto('/sign-in');
    await page.getByRole('button', { name: 'Continue with Google' }).click();
    await page.getByRole('link', { name: 'Accept' }).click();
    await expect(page).toHaveURL('/sign-in/name');
  });
});

test.describe('someone who reads Spanish, with an email that Google does not vouch for', () => {
  test.use({ locale: 'es-ES' });

  test('is asked for a code the first time', async ({ page }) => {
    const email = 'hipatia@example.com';
    await pretendGoogle(page, { ...noether, sub: '100000000000000000002', email });
    await page.goto('/settings');
    await page.getByRole('button', { name: 'Continuar con Google' }).click();
    await page.getByRole('link', { name: 'Accept' }).click();

    await expect(page.getByText('Google no puede confirmar que este correo siga siendo tuyo.')).toBeVisible();
    await expect(page.getByLabel('Correo')).toHaveValue(email);
    await page.getByRole('button', { name: 'Enviar código' }).click();
    await expect(page).toHaveURL('/sign-in/code?next=%2Fsettings');
    await page.getByLabel('Código').fill(codeIn(await lastEmail(email)));
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect(page).toHaveURL('/sign-in/name?next=%2Fsettings');
  });
});

test('an answer of Google that nobody asked for says so, and opens nothing', async ({ page }) => {
  await page.goto('/api/auth/callback/google?state=made-up&code=made-up');
  await expect(page).toHaveURL('/sign-in?google=failed');
  await expect(page.getByText('That did not work with Google.')).toBeVisible();
});

test('Better Auth has no address of its own', async ({ request, baseURL }) => {
  const closed = [
    ['GET', 'get-session'],
    ['GET', 'list-sessions'],
    ['GET', 'error'],
    ['GET', 'callback/other'],
    ['POST', 'update-user'],
    ['POST', 'delete-user'],
    ['POST', 'change-email'],
    ['POST', 'link-social'],
    ['POST', 'unlink-account'],
    ['POST', 'sign-out'],
    ['POST', 'sign-in/social'],
    ['POST', 'sign-in/email-otp'],
    ['POST', 'email-otp/send-verification-otp'],
    ['POST', 'email-otp/check-verification-otp'],
    ['GET', 'token'],
    ['GET', 'ok'],
    ['GET', '.well-known/openid-configuration'],
    ['GET', 'oauth2/userinfo'],
    ['GET', 'oauth2/public-client'],
    ['GET', 'oauth2/get-client'],
    ['GET', 'oauth2/get-clients'],
    ['GET', 'oauth2/get-consents'],
    ['POST', 'oauth2/introspect'],
    ['POST', 'oauth2/consent'],
    ['POST', 'oauth2/continue'],
    ['POST', 'oauth2/create-client'],
    ['POST', 'oauth2/update-client'],
    ['POST', 'oauth2/delete-client'],
    ['POST', 'oauth2/client/rotate-secret'],
    ['POST', 'oauth2/update-consent'],
    ['POST', 'oauth2/delete-consent'],
    ['POST', 'admin/oauth2/create-client'],
  ] as const;
  for (const [method, path] of closed) {
    const answer = await request.fetch(`/api/auth/${path}`, { method, headers: { origin: baseURL! }, ...(method === 'POST' && { data: {} }) });
    expect(answer.status(), path).toBe(404);
  }
  // The way back from Google only reads the answer that a browser brings.
  expect((await request.post('/api/auth/callback/google', { data: {} })).status()).toBe(405);
});
