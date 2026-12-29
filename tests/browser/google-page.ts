import type { Page } from '@playwright/test';
import { acceptAtGoogle, refuseAtGoogle, type GoogleAccount } from '../google';

/** The page of Google, on its real address, with the two things that a person can do there. */
export async function pretendGoogle(page: Page, account: GoogleAccount) {
  await page.route('https://accounts.google.com/**', (route) => {
    const asked = route.request().url();
    const link = (name: string, address: string) => `<a href="${address.replaceAll('&', '&amp;')}">${name}</a>`;
    const body = link('Accept', acceptAtGoogle(asked, account)) + link('Cancel', refuseAtGoogle(asked));
    return route.fulfill({ contentType: 'text/html', body });
  });
  // Pressed before the page has its JavaScript, the button works as a plain form, and the server answers with a
  // redirect. Playwright does not let a test answer where a redirect leads, so here the browser goes by itself.
  await page.route(/\/(sign-in|settings\/(email|google))(\?|$)/, async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    const response = await route.fetch({ maxRedirects: 0 });
    if (response.status() !== 303) return route.fulfill({ response });
    const { location = '', ...headers } = response.headers();
    const body = `<meta http-equiv="refresh" content="0;url=${location.replaceAll('&', '&amp;')}">`;
    return route.fulfill({ status: 200, headers: { ...headers, 'content-type': 'text/html' }, body });
  });
}
