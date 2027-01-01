import { expect, test, type Browser, type BrowserContext, type BrowserContextOptions, type Locator, type Page } from '@playwright/test';
import tokens from '../../brand/tokens.json' with { type: 'json' };
import { contrast } from '../../src/rules/contrast';
import { signIn, signUp, startAtTimeline } from './account';
import { setAdministrator } from './administrator';
import { hex, rgb } from './colour';
import { pretendGoogle } from './google-page';
import { visitorAt } from './known-proxy';
import { codeIn, lastEmail } from './mail';
import { giveMany } from './many';
import { startOtherSite } from './other-site';
import { previewOf } from './preview';

const red = rgb(tokens.color.edge.$value);
const inMadrid = { locale: 'en-GB', timezoneId: 'Europe/Madrid' };
const phone = { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true };

test.use({ ...inMadrid, ...visitorAt('198.51.100.58') });
// Everyone sees the same Feed, so these go one after another, and no other file publishes.
test.describe.configure({ mode: 'serial' });

/** Visits a page as someone without an account. */
async function asVisitor(browser: Browser, visit: (page: Page) => Promise<void>, options: BrowserContextOptions = {}) {
  const context = await browser.newContext({ ...inMadrid, ...options });
  await visit(await context.newPage());
  await context.close();
}

const main = (page: Page) => page.getByRole('main');
/** Each Post is there twice, for a wide screen and for a phone, and only one is in sight. */
const seen = (where: Locator, words: string) => where.getByText(words).filter({ visible: true });

/** The title of a Post in the list, which opens it in place. Before the page has its JavaScript it leads to its page. */
const titleOf = (page: Page, title: string) => main(page).getByRole('listitem').getByRole('button', { name: title });

/** Opens a Post in the list and goes to its page. */
async function readAll(page: Page, title: string) {
  await titleOf(page, title).click();
  await main(page).getByRole('link', { name: 'Read it all' }).click();
}

/** Presses it and waits for the server to have answered. */
async function pressAndSave(page: Page, button: Locator) {
  const saved = page.waitForEvent('requestfinished', (request) => request.method() === 'POST');
  await button.click();
  await saved;
}

test('before anyone publishes the Feed says so, and it is in the navigation without an account', async ({ page }) => {
  await page.goto('/en');
  await page.getByRole('navigation').getByRole('link', { name: 'Feed' }).click();
  await expect(page).toHaveURL('/feed');
  await expect(main(page).getByRole('heading', { name: 'Nothing has been published yet' })).toBeVisible();
  await expect(page.getByRole('navigation').getByRole('link')).toHaveText(['Feed']);
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Feed' })).toHaveAttribute('aria-current', 'page');

  await page.getByRole('link', { name: 'Sign in' }).click();
  await expect(page).toHaveURL('/sign-in?next=%2Ffeed');
  await page.goto('/feed');
  await main(page).getByRole('link', { name: 'Publish' }).click();
  await expect(page).toHaveURL('/sign-in?next=%2Ffeed%2Fpublish');
});

const sneaky = '<img src=x onerror="document.title=1"> Aurora grant';
let postAddress = '';

test('a person publishes an Opportunity after changing its preview, and anyone reads the Post and nothing private', async ({ page, browser }) => {
  await page.goto('/opportunities/new');
  await signUp(page, 'shafi@example.com', 'Shafi');
  await page.getByLabel('Title').fill('Aurora grant, mine');
  await page.getByLabel('Closes').fill('2027-03-10');
  await page.getByLabel('Starts').fill('2027-04-10');
  await page.getByText('More details').click();
  await page.getByLabel('Link').fill('https://www.example.com/aurora');
  await page.getByLabel('Description').fill('Read javascript:alert(1) and https://evil.example/<b>now</b>');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  const details = page.getByRole('dialog', { name: 'Details' });
  await details.getByRole('button', { name: 'Applied' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Applied.' })).toBeVisible();
  const opportunity = page.url().split('/').at(-1)!;

  await test.step('the preview is the same form, filled in, and says that it will be public', async () => {
    await details.getByRole('button', { name: 'More' }).click();
    await page.getByRole('link', { name: 'Publish in the Feed' }).click();
    const preview = page.getByRole('dialog', { name: 'Publish in the Feed' });
    await expect(preview.getByText('Anyone will be able to see it, with your Public Name, Shafi.')).toBeVisible();
    await expect(preview.getByLabel('Title')).toHaveValue('Aurora grant, mine');
    await expect(preview.getByLabel('Link')).toBeVisible();
    const rules = preview.getByRole('link', { name: 'Rules of the Feed, in another tab' });
    await expect(rules).toHaveAttribute('href', '/feed/rules');
    await expect(rules).toHaveAttribute('target', '_blank');

    await preview.getByLabel('Closes').fill('2027-03-01');
    await preview.getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(preview.getByText('What has passed cannot be published.')).toHaveCount(2);
    await preview.getByLabel('Closes').fill('2027-03-10');
    await preview.getByLabel('Title').fill(sneaky);
    await preview.getByRole('button', { name: 'Publish', exact: true }).click();
  });

  await test.step('it goes to the Feed, with the new Post first and in red, whatever its author did with theirs', async () => {
    await expect(page).toHaveURL(/\/feed\?published=/);
    await expect(page.getByText('Published in the Feed.')).toBeVisible();
    const first = main(page).getByRole('listitem').first();
    await expect(first).toContainText(sneaky);
    await expect(first).toContainText('Shafi · 6 Mar');
    await expect(first).toContainText('Your Post');
    await expect(first).toContainText('Wed 10 Mar 2027');
    await expect(seen(first, '4 days left')).toHaveCSS('color', red);
    await readAll(page, 'Aurora grant');
    await expect(page).toHaveURL(/\/feed\/[^/?]+$/);
    postAddress = page.url();
    expect(postAddress).not.toContain(opportunity);
  });

  await test.step('the Opportunity did not change, and now it leads to its Post', async () => {
    await page.goto(`/opportunities/${opportunity}`);
    await expect(details.getByRole('heading', { name: 'Aurora grant, mine' })).toBeVisible();
    await details.getByRole('button', { name: 'More' }).click();
    await expect(page.getByRole('link', { name: 'Publish in the Feed' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Delete' }).click();
    const question = page.getByRole('alertdialog');
    await expect(question).toHaveAccessibleDescription('It is permanent and cannot be undone. Its Post stays in the Feed.');
    await question.getByRole('button', { name: 'Cancel' }).click();
    await details.getByRole('button', { name: 'More' }).click();
    await page.getByRole('link', { name: 'See your Post' }).click();
    await expect(page).toHaveURL(postAddress);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(sneaky);
    await expect(page.getByRole('link', { name: 'Techie shows you' })).toHaveCount(0);
    await page.goto(`/opportunities/${opportunity}/publish`);
    await expect(page).toHaveURL(postAddress);
  });

  const { account } = JSON.parse(await (await page.request.get('/settings/download')).text()) as { account: { id: string } };
  await asVisitor(browser, async (visitor) => {
    const sent: string[] = [];
    visitor.on('response', async (response) => {
      if (/html|x-component|json/.test(response.headers()['content-type'] ?? '')) sent.push(await response.text().catch(() => ''));
    });
    await visitor.goto('/feed');
    const first = main(visitor).getByRole('listitem').first();
    await expect(seen(first, '4 days left')).toBeVisible();
    await expect(first).not.toContainText('Your Post');
    await readAll(visitor, 'Aurora grant');

    await expect(visitor.getByRole('heading', { level: 1 })).toHaveText(sneaky);
    await expect(visitor).toHaveTitle(`${sneaky} · Techie`);
    await expect(main(visitor).locator('img')).toHaveCount(0);
    await expect(main(visitor).getByText('Read javascript:alert(1) and https://evil.example/<b>now</b>')).toBeVisible();
    // What Techie is, the way back to the Feed, its own link and "Add". None comes from the description.
    await expect(main(visitor).getByRole('link')).toHaveCount(4);
    const link = main(visitor).getByRole('link', { name: 'www.example.com' });
    await expect(link).toHaveAttribute('href', 'https://www.example.com/aurora');
    await expect(link).toHaveAttribute('rel', 'nofollow ugc noreferrer');
    await expect(main(visitor).getByText('4 days left')).toHaveCSS('color', red);

    await visitor.goto(postAddress);
    await visitor.goto('/feed');
    const all = sent.join('\n');
    expect(all).toContain('Shafi');
    for (const secret of ['shafi@example.com', opportunity, account.id, 'Aurora grant, mine', '"status":"', 'userId', 'opportunityId']) {
      expect(all.includes(secret), `"${secret}" was sent to a visitor`).toBe(false);
    }
  });
});

test('whoever arrives at a Post from a link is told what Techie is in one quiet line, and nothing covers the Post', async ({ browser }) => {
  for (const { locale, line, landing } of [
    { locale: 'en-GB', line: 'Techie shows you what\'s next, and how long you have.', landing: '/en' },
    { locale: 'es-ES', line: 'Techie te enseña lo que viene y cuánto te queda.', landing: '/es' },
  ]) {
    await asVisitor(browser, async (visitor) => {
      await visitor.goto(postAddress);
      const quiet = main(visitor).getByRole('link', { name: line });
      await expect(quiet).toBeInViewport({ ratio: 1 });
      const title = visitor.getByRole('heading', { level: 1 });
      await expect(title).toBeInViewport({ ratio: 1 });

      // At the end of the page, what is always at the bottom of a phone has its own place, and nothing else stays in sight.
      await visitor.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      const bar = (await main(visitor).getByRole('link', { name: /^(Add|Añadir)$/ }).filter({ visible: true }).boundingBox())!;
      const outside = (await main(visitor).getByRole('link', { name: 'example.com' }).boundingBox())!;
      expect(outside.y + outside.height).toBeLessThanOrEqual(bar.y);
      await expect(visitor.getByRole('dialog')).toHaveCount(0);
      expect(await visitor.evaluate(() => [...document.body.querySelectorAll('*')].filter((one) => one.checkVisibility() && getComputedStyle(one).position === 'fixed').map((one) => one.outerHTML))).toEqual([]);

      await quiet.click();
      await expect(visitor).toHaveURL(landing);
    }, { ...phone, viewport: { width: 360, height: 640 }, locale });
  }
});

test('the preview of a Post says its title as it was written, over the image of Techie', async ({ request, baseURL }) => {
  for (const [language, line] of [['en', 'Techie shows you what\'s next, and how long you have.'], ['es', 'Techie te enseña lo que viene y cuánto te queda.']] as const) {
    const { head, says } = await previewOf(request, `${postAddress}?added&reported`, language);
    expect(says).toMatchObject({ 'og:title': `${sneaky} · Techie`, 'og:description': line, 'og:url': postAddress, 'og:image': expect.stringContaining(`${baseURL}/_next/static/media/og-${language}.`) });
    expect(head).not.toContain('<img');
  }
});

test('the navigation fits from the narrowest phone to the narrowest wide screen, with an account and without', async ({ page, browser }) => {
  const fits = async (one: Page, width: number, last: string) => {
    await one.setViewportSize({ width, height: 700 });
    await one.goto('/feed');
    await expect(one.getByRole('link', { name: last, exact: true })).toBeInViewport({ ratio: 1 });
    expect(await one.evaluate(() => document.documentElement.scrollWidth), `${width} px`).toBeLessThanOrEqual(width);
  };
  // In Spanish, which has the longest words.
  await asVisitor(browser, (visitor) => fits(visitor, 320, 'Entrar'), { locale: 'es-ES' });

  await page.goto('/sign-in');
  await signUp(page, 'wally@example.com', 'Wally');
  await expect(page).toHaveURL('/');
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Español' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ajustes');
  for (const width of [320, 641]) await fits(page, width, 'Ajustes');
});

test('from the Feed a person chooses an Opportunity or writes one, and is told that a link is already there', async ({ page }) => {
  await page.goto('/feed/publish');
  await signUp(page, 'lynn@example.com', 'Lynn');
  // With nothing to choose, it goes to the form.
  await expect(page).toHaveURL('/feed/publish/new');
  const form = page.getByRole('dialog', { name: 'Publish in the Feed' });
  await expect(form.getByText('It is saved in your Timeline too.')).toBeVisible();
  await form.getByLabel('Title').fill('Aurora again');
  await form.getByLabel('Closes').fill('2027-05-10');
  await form.getByLabel('Link').fill('http://example.com/aurora/');
  await expect(form.getByText('There is already a Post with this link.')).toHaveCount(2);
  await expect(form.getByRole('link', { name: 'See “<img' })).toHaveAttribute('href', new URL(postAddress).pathname);
  // Its Upvote is there too, and pressing it neither publishes nor loses what is written.
  const upvote = form.getByRole('button', { name: /^Upvote/ });
  await expect(upvote).toHaveAccessibleDescription(sneaky);
  await pressAndSave(page, upvote);
  await expect(upvote).toHaveAttribute('aria-pressed', 'true');
  await expect(upvote).toHaveText('Upvote 1');
  await expect(form.getByLabel('Title', { exact: true })).toHaveValue('Aurora again');
  await pressAndSave(page, upvote);
  await expect(upvote).toHaveText('Upvote 0');
  await expect(upvote).toHaveAttribute('aria-pressed', 'false');
  await form.getByLabel('Link').fill('');
  await expect(form.getByText('There is already a Post with this link.')).toHaveCount(0);
  await form.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(page.getByText('Published in the Feed.')).toBeVisible();
  await expect(main(page).getByRole('listitem').first()).toContainText('No link');

  await page.goto('/opportunities/new');
  await page.getByLabel('Title').fill('Already over');
  await page.getByLabel('Closes').fill('2027-03-05');
  await page.getByLabel('Starts').fill('2027-04-05');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('dialog', { name: 'Details' }).getByRole('button', { name: 'More' }).click();
  await expect(page.getByRole('link', { name: 'Duplicate' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Publish in the Feed' })).toHaveCount(0);
  await page.goto(`${page.url()}/publish`);
  await expect(page.getByText('This Opportunity has passed, so it cannot be published.')).toBeVisible();

  await page.goto('/opportunities/new');
  await page.getByLabel('Title').fill('Closes tonight');
  await page.getByLabel('Closes').fill('2027-03-06');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Details' })).toBeVisible();

  await page.goto('/feed');
  await main(page).getByRole('link', { name: 'Publish' }).click();
  const choice = page.getByRole('dialog', { name: 'What do you want to publish?' });
  await expect(choice.getByRole('listitem')).toHaveCount(2);
  await expect(choice.getByRole('listitem').filter({ hasText: 'Aurora again' }).getByRole('link')).toHaveText('See your Post');
  await choice.getByRole('listitem').filter({ hasText: 'Closes tonight' }).getByRole('link', { name: 'Choose' }).click();
  await expect(form.getByLabel('Title')).toHaveValue('Closes tonight');
  await form.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(main(page).getByRole('listitem').first()).toContainText('Closes today, 23:59');
});

test('on the way to publish, only the closing date of what is still pending is red', async ({ browser }) => {
  const page = await (await browser.newContext({ ...inMadrid, ...visitorAt('198.51.100.70') })).newPage();
  await startAtTimeline(page, 'hertha@example.com', 'Hertha');
  const closing = (title: string, status: 'pending' | 'applied') => ({ title, status, applicationWindow: { opens: null, closes: { date: '2027-03-10' } }, event: null });
  await giveMany('hertha@example.com', [closing('Not sent yet', 'pending'), closing('Already sent', 'applied')]);

  for (const [title, isRed] of [['Not sent yet', true], ['Already sent', false]] as const) {
    await page.goto('/feed/publish');
    const item = page.getByRole('dialog', { name: 'What do you want to publish?' }).getByRole('listitem').filter({ hasText: title });
    const left = await item.getByText('4 days left').evaluate((words) => getComputedStyle(words).color);
    expect.soft(left === red, `${title}, in the list`).toBe(isRed);

    await item.getByRole('link', { name: 'Choose' }).click();
    const closes = page.getByRole('dialog', { name: 'Publish in the Feed' }).getByRole('gridcell', { name: /10 March 2027/ });
    await expect(closes).toBeVisible();
    const point = await closes.evaluate((day) => getComputedStyle(day, '::before').backgroundColor);
    expect.soft(point === red, `${title}, in the calendar of the preview`).toBe(isRed);
  }
});

test('a Post leaves the Feed by the zone of whoever looks, and its page says that it has passed', async ({ browser }) => {
  let address = '';
  await asVisitor(browser, async (visitor) => {
    await visitor.goto('/feed');
    await readAll(visitor, 'Closes tonight');
    await expect(visitor.getByRole('heading', { level: 1 })).toHaveText('Closes tonight');
    await expect(main(visitor).getByText('Closes today')).toBeVisible();
    await expect(main(visitor).getByText('This Post has passed.')).toHaveCount(0);
    await expect(main(visitor).getByText('This Post has no link.')).toBeVisible();
    await expect(main(visitor).getByRole('link', { name: 'Add', exact: true })).toBeVisible();
    address = visitor.url();
  });
  await asVisitor(
    browser,
    async (visitor) => {
      await visitor.goto('/feed');
      await expect(seen(main(visitor), '3 days left')).toBeVisible();
      await expect(main(visitor).getByRole('listitem')).toHaveCount(2);
      await expect(main(visitor).getByText('Closes tonight')).toHaveCount(0);
      await visitor.goto(address);
      await expect(main(visitor).getByText('This Post has passed. It is no longer in the Feed.')).toBeVisible();
      await expect(main(visitor).getByText('Closed on 6 Mar')).toBeVisible();
      await expect(main(visitor).getByRole('button', { name: 'Upvote' })).toBeDisabled();
      await expect(main(visitor).getByRole('link', { name: 'Upvote' })).toHaveCount(0);
      await expect(main(visitor).getByRole('link', { name: 'Add', exact: true })).toHaveCount(0);
    },
    { timezoneId: 'Pacific/Auckland' },
  );
});

test('on a phone the Feed is thin rows, and only one is open', async ({ browser }) => {
  await asVisitor(
    browser,
    async (visitor) => {
      await visitor.goto('/en');
      await visitor.getByRole('navigation').getByRole('link', { name: 'Feed' }).click();
      const [aurora, again] = ['Aurora grant', 'Aurora again'].map((name) => main(visitor).getByRole('button', { name }));
      await aurora!.click();
      await expect(aurora!).toHaveAttribute('aria-expanded', 'true');
      await expect(seen(main(visitor), 'Wed 10 Mar 2027')).toBeVisible();
      await expect(main(visitor).getByRole('link', { name: 'Open website' })).toHaveAttribute('rel', 'nofollow ugc noreferrer');
      // The main button of the view is "Publish", and there is only one.
      const inside = (name: string) =>
        main(visitor).getByRole('link', { name, exact: true }).filter({ visible: true }).evaluate((link) => getComputedStyle(link, '::before').backgroundColor);
      expect(await inside('Publish')).toBe(rgb(tokens.color.ink.$value));
      expect(await inside('Add')).toBe('rgba(0, 0, 0, 0)');
      await again!.click();
      await expect(aurora!).toHaveAttribute('aria-expanded', 'false');
      await expect(main(visitor).getByRole('link', { name: 'Open website' })).toHaveCount(0);
      await main(visitor).getByRole('link', { name: 'Read it all' }).click();
      await expect(visitor.getByRole('heading', { level: 1 })).toHaveText('Aurora again');
      expect(await visitor.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    },
    phone,
  );
});

test('a Post opens in place on any screen, one at a time, and the others fade but can still be read', async ({ browser }) => {
  const { soft, softer, ink } = tokens.color;
  for (const options of [{}, phone]) {
    await asVisitor(browser, async (visitor) => {
      await visitor.goto('/feed');
      const items = main(visitor).getByRole('listitem');
      const [aurora, again] = ['Aurora grant', 'Aurora again'].map((title) => titleOf(visitor, title)) as [Locator, Locator];
      const box = (title: string) => items.filter({ hasText: title });
      const colour = (title: string) => titleOf(visitor, title).evaluate((one) => getComputedStyle(one).color);
      const contrastOf = async (words: Locator) => contrast(hex(await words.evaluate((one) => getComputedStyle(one).color)), softer.$value);

      if (!('isMobile' in options)) {
        await test.step('pointing marks the whole box, and nothing fades nor is underlined', async () => {
          await expect(box('Aurora grant')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
          await aurora.hover();
          await expect(box('Aurora grant')).toHaveCSS('background-color', rgb(softer.$value));
          await expect(aurora).toHaveCSS('text-decoration-line', 'none');
          for (const title of ['Aurora grant', 'Aurora again']) expect(await colour(title)).toBe(rgb(ink.$value));
        });
      }

      await test.step('opening it shows the same everywhere', async () => {
        await aurora.click();
        await expect(visitor).toHaveURL('/feed');
        await expect(aurora).toHaveAttribute('aria-expanded', 'true');
        const open = box('Aurora grant');
        await expect(open).toHaveCSS('background-color', rgb(soft.$value));
        await expect(open.getByText('4', { exact: true }).filter({ visible: true })).toBeVisible();
        for (const words of ['Wed 10 Mar 2027', 'Sat 10 Apr 2027', 'Shafi · 6 Mar', 'Read javascript:alert(1)']) await expect(seen(open, words)).toBeVisible();
        await expect(open.getByRole('link', { name: 'Open website' })).toHaveAttribute('href', 'https://www.example.com/aurora');
        await expect(open.getByRole('link', { name: 'Read it all' })).toBeVisible();
      });

      await test.step('the others fade, and can still be read', async () => {
        expect(await colour('Aurora grant')).toBe(rgb(ink.$value));
        expect(await colour('Aurora again')).not.toBe(rgb(ink.$value));
        expect(await contrastOf(again)).toBeGreaterThanOrEqual(4.5);
        const urgent = seen(box('Closes tonight'), 'Closes today');
        expect(await contrastOf(urgent)).toBeGreaterThanOrEqual(4.5);
        expect(await urgent.evaluate((one) => getComputedStyle(one).color)).not.toBe(red);
      });

      await test.step('opening another one closes it, and so do pressing it again and Escape', async () => {
        await again.click();
        await expect(aurora).toHaveAttribute('aria-expanded', 'false');
        await expect(again).toHaveAttribute('aria-expanded', 'true');
        await expect(again).toBeInViewport({ ratio: 1 });
        await expect(main(visitor).getByRole('link', { name: 'Read it all' })).toHaveCount(1);
        await again.click();
        await expect(main(visitor).getByRole('button', { expanded: true })).toHaveCount(0);
        expect(await colour('Aurora grant')).toBe(rgb(ink.$value));

        // Anywhere in the box, and not only the title.
        await seen(box('Aurora grant'), '4 days left').click();
        await expect(aurora).toHaveAttribute('aria-expanded', 'true');
        await seen(box('Aurora grant'), 'Wed 10 Mar 2027').click();
        await expect(aurora).toHaveAttribute('aria-expanded', 'false');
        await aurora.click();
        await visitor.keyboard.press('Escape');
        await expect(aurora).toHaveAttribute('aria-expanded', 'false');
      });

      await test.step('with the keyboard, and Escape gives the focus back to its title', async () => {
        await aurora.focus();
        for (const key of ['Enter', 'Space']) {
          await visitor.keyboard.press(key);
          await expect(aurora).toHaveAttribute('aria-expanded', 'true');
          await visitor.keyboard.press(key);
          await expect(aurora).toHaveAttribute('aria-expanded', 'false');
        }
        await visitor.keyboard.press('Enter');
        await main(visitor).getByRole('link', { name: 'Read it all' }).focus();
        await visitor.keyboard.press('Escape');
        await expect(aurora).toHaveAttribute('aria-expanded', 'false');
        await expect(aurora).toBeFocused();
      });

      expect(await visitor.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }, options);
  }
});

test('the buttons of a Post only do their job, and the title still opens in another tab', async ({ browser }) => {
  await asVisitor(browser, async (visitor) => {
    await visitor.goto('/feed');
    const item = main(visitor).getByRole('listitem').filter({ hasText: 'Aurora grant' });
    const aurora = titleOf(visitor, 'Aurora grant');
    const more = item.getByRole('button', { name: 'More' });
    for (const isOpen of ['false', 'true']) {
      await more.click();
      await expect(visitor.getByRole('link', { name: 'Report' })).toBeVisible();
      await expect(aurora).toHaveAttribute('aria-expanded', isOpen);
      // Escape is for the menu, and not for what is under it.
      await visitor.keyboard.press('Escape');
      await expect(visitor.getByRole('link', { name: 'Report' })).toBeHidden();
      await expect(aurora).toHaveAttribute('aria-expanded', isOpen);
      if (isOpen === 'false') await aurora.click();
    }

    await test.step('the click that closes the menu does nothing else, on its own Post or on another one', async () => {
      const again = titleOf(visitor, 'Aurora again');
      const other = main(visitor).getByRole('listitem').filter({ hasText: 'Aurora again' });
      const report = visitor.getByRole('link', { name: 'Report' });
      for (const press of [
        () => item.click({ position: { x: 300, y: 8 } }),
        () => other.click({ position: { x: 300, y: 8 } }),
        () => again.click(),
      ]) {
        await more.click();
        await expect(report).toBeVisible();
        await press();
        await expect(report).toBeHidden();
        await expect(aurora).toHaveAttribute('aria-expanded', 'true');
        await expect(again).toHaveAttribute('aria-expanded', 'false');
      }
      // Its own button closes it too, and what is in it goes on working.
      await more.click();
      await more.click();
      await expect(report).toBeHidden();
      await more.click();
      await report.click();
      await expect(visitor).toHaveURL(/\/sign-in\?next=/);
      await visitor.goBack();
      await expect(aurora).toHaveAttribute('aria-expanded', 'true');
      // With no menu open, a click is again for the Post.
      await again.click();
      await expect(again).toHaveAttribute('aria-expanded', 'true');
      await aurora.click();
      await expect(aurora).toHaveAttribute('aria-expanded', 'true');
    });

    const [tab] = await Promise.all([visitor.context().waitForEvent('page'), aurora.click({ modifiers: ['ControlOrMeta'] })]);
    await expect(tab.getByRole('heading', { level: 1 })).toHaveText(sneaky);
    await tab.close();
    await expect(aurora).toHaveAttribute('aria-expanded', 'true');

    // On coming back from its page the same one is open.
    await item.getByRole('link', { name: 'Read it all' }).click();
    await expect(visitor.getByRole('heading', { level: 1 })).toHaveText(sneaky);
    await visitor.goBack();
    await expect(aurora).toHaveAttribute('aria-expanded', 'true');

    // The website of another one, which is not opened by it.
    await visitor.route('https://www.example.com/**', (route) => route.fulfill({ body: 'Outside' }));
    await titleOf(visitor, 'Aurora again').click();
    await item.getByRole('link', { name: 'www.example.com' }).filter({ visible: true }).click();
    await expect(visitor).toHaveURL('https://www.example.com/aurora');
  });

  for (const options of [{}, phone]) {
    await asVisitor(browser, async (visitor) => {
      await visitor.goto('/feed');
      await main(visitor).getByRole('link', { name: 'Aurora grant' }).click();
      await expect(visitor.getByRole('heading', { level: 1 })).toHaveText(sneaky);
    }, { ...options, javaScriptEnabled: false });
  }
});

test('the Feed gives twenty at a time, is as long as it was on coming back, and stops who publishes too much', async ({ page, browser }) => {
  test.setTimeout(120_000);
  await page.goto('/feed/publish/new');
  await signUp(page, 'barbara@example.com', 'Barbara');
  const form = page.getByRole('dialog', { name: 'Publish in the Feed' });
  const publish = async (title: string) => {
    await form.getByLabel('Title').fill(title);
    await form.getByLabel('Closes').fill('2027-06-10');
    await form.getByRole('button', { name: 'Publish', exact: true }).click();
  };
  for (let number = 1; number <= 24; number += 1) {
    await publish(`Course ${number}`);
    await expect(page.getByText('Published in the Feed.')).toBeVisible();
    await page.goto('/feed/publish/new');
  }
  await publish('One too many');
  await expect(form.getByText('You have already published 24 Posts in the last 24 hours')).toBeVisible();
  await expect(form.getByLabel('Title')).toHaveValue('One too many');
  await page.goto('/');
  // Its spike. They were all added at the same moment, so any of them may speak first and be in the panel too.
  await expect(main(page).getByRole('button', { name: 'Course 24' })).toBeVisible();
  await expect(main(page).getByText('One too many')).toHaveCount(0);

  await asVisitor(browser, async (visitor) => {
    await visitor.goto('/feed');
    const items = main(visitor).getByRole('listitem');
    await expect(items).toHaveCount(20);
    await main(visitor).getByRole('button', { name: 'Show more' }).click();
    await expect(items).toHaveCount(27);
    await expect(items.nth(20)).toBeFocused();
    await expect(main(visitor).getByRole('button', { name: 'Show more' })).toHaveCount(0);
    await readAll(visitor, 'Aurora grant');
    await expect(visitor.getByRole('heading', { level: 1 })).toContainText('Aurora grant');
    await visitor.goBack();
    await expect(items).toHaveCount(27);
    await expect(titleOf(visitor, 'Aurora grant')).toHaveAttribute('aria-expanded', 'true');

    // The one that is pressed stays where it is, though the one above it closes.
    for (const viewport of [undefined, phone.viewport]) {
      if (viewport) await visitor.setViewportSize(viewport);
      await titleOf(visitor, 'Course 12').click();
      const next = titleOf(visitor, 'Course 11');
      await next.evaluate((one) => one.scrollIntoView({ block: 'center' }));
      const before = (await next.boundingBox())!.y;
      await next.click();
      await expect(next).toHaveAttribute('aria-expanded', 'true');
      expect(Math.abs((await next.boundingBox())!.y - before)).toBeLessThan(2);
    }
  });
});

test('anyone finds Posts by words, Category and mode, and the address says what they looked for', async ({ page, browser }) => {
  await page.goto('/feed/publish/new');
  await signUp(page, 'henrietta@example.com', 'Henrietta');
  const publishForm = page.getByRole('dialog', { name: 'Publish in the Feed' });
  await expect(publishForm).toBeVisible();
  for (const [title, category, mode, place] of [
    ['Radio workshop', 'Course', 'Both', 'Málaga'],
    ['Radio meetup', 'Meetup', 'In person', 'Vienna'],
  ] as const) {
    await page.goto('/feed/publish/new');
    await publishForm.getByLabel('Title').fill(title);
    await publishForm.getByLabel('Closes').fill('2027-06-10');
    await publishForm.getByText(category, { exact: true }).click();
    await publishForm.getByText(mode, { exact: true }).click();
    await publishForm.getByLabel('Place').fill(place);
    await publishForm.getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(page.getByText('Published in the Feed.')).toBeVisible();
  }

  const looks = async (one: Page) => {
    await one.goto('/feed');
    const search = one.getByRole('search');
    const items = main(one).getByRole('listitem');
    const nothing = main(one).getByRole('heading', { name: 'Nothing matches' });
    await expect(items).toHaveCount(20);

    await search.getByLabel('Search').fill('malaga');
    await search.getByLabel('Search').press('Enter');
    await expect(one).toHaveURL('/feed?text=malaga');
    await expect(items).toHaveCount(1);
    await expect(seen(items, 'Radio workshop')).toBeVisible();

    await search.getByLabel('Search').fill('radio');
    await search.getByLabel('Mode').selectOption('Online');
    await expect(one).toHaveURL('/feed?text=radio&mode=online');
    await expect(items).toHaveCount(1);
    await search.getByLabel('Mode').selectOption('Any');
    await expect(items).toHaveCount(2);
    await search.getByLabel('Category').selectOption('Job');
    await expect(nothing).toBeVisible();
    await expect(main(one).getByText('Nothing has been published yet')).toHaveCount(0);
    await expect(search.getByRole('status')).toHaveText('Nothing matches');

    await test.step('it is there after loading it again and on going Back', async () => {
      await one.reload();
      await expect(nothing).toBeVisible();
      await expect(search.getByLabel('Search')).toHaveValue('radio');
      await expect(search.getByLabel('Category')).toHaveValue('job');
      await one.goBack();
      await expect(items).toHaveCount(2);
      await expect(search.getByLabel('Category')).toHaveValue('');
      await one.goForward();
      await expect(nothing).toBeVisible();
      await expect(search.getByLabel('Category')).toHaveValue('job');
    });

    await main(one).getByRole('link', { name: 'Clear search and filters' }).click();
    await expect(one).toHaveURL('/feed');
    await expect(items).toHaveCount(20);
    await expect(search.getByLabel('Search')).toHaveValue('');
    await expect(search.getByLabel('Category')).toHaveValue('');
    await expect(main(one).getByRole('heading', { level: 1 })).toBeFocused();

    await test.step('"Show more" goes on with the same search', async () => {
      await search.getByLabel('Search').fill('course');
      await search.getByRole('button', { name: 'Search' }).click();
      await expect(items).toHaveCount(20);
      await expect(main(one).getByText('Radio')).toHaveCount(0);
      await main(one).getByRole('button', { name: 'Show more' }).click();
      await expect(items).toHaveCount(24);
      await expect(main(one).getByText('Radio')).toHaveCount(0);
    });
    expect(await one.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  };
  await looks(page);
  await asVisitor(browser, looks, phone);

  await asVisitor(
    browser,
    async (visitor) => {
      await visitor.goto('/feed');
      await visitor.getByLabel('Search').fill('vienna');
      await visitor.getByRole('button', { name: 'Search' }).click();
      await expect(main(visitor).getByRole('listitem')).toHaveCount(1);
      await expect(main(visitor).getByRole('link', { name: 'Radio meetup' })).toBeVisible();
      await expect(visitor.getByLabel('Search')).toHaveValue('vienna');
    },
    { javaScriptEnabled: false },
  );
});

test('deleting the account takes its Posts away, and their addresses no longer exist', async ({ page, browser }) => {
  await page.goto('/feed/publish/new');
  await signUp(page, 'karen@example.com', 'Karen');
  const form = page.getByRole('dialog', { name: 'Publish in the Feed' });
  await form.getByLabel('Title').fill('Soon gone');
  await form.getByLabel('Starts').fill('2027-06-10');
  await form.getByRole('button', { name: 'Publish', exact: true }).click();
  await readAll(page, 'Soon gone');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Soon gone');
  const address = page.url();
  await page.goto('/settings/delete');
  await expect(page.getByText('all your Posts')).toBeVisible();
  await page.getByRole('button', { name: 'Delete for good' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your account no longer exists');

  await asVisitor(browser, async (visitor) => {
    expect((await visitor.goto(address))?.status()).toBe(404);
    await expect(visitor.getByRole('heading', { level: 1 })).toHaveText('This Post does not exist');
    const { head, says } = await previewOf(visitor.request, address);
    expect(says).toMatchObject({ 'og:title': 'Techie' });
    expect(head).not.toContain('Soon gone');
    await visitor.goto('/feed');
    await expect(main(visitor).getByRole('listitem').first()).toContainText('Radio meetup');
  });
});

test('a person publishes and another one adds it: a visitor comes back from signing in to the same preview', async ({ page, browser }) => {
  test.setTimeout(120_000);
  await page.goto('/feed/publish/new');
  await signUp(page, 'emmy@example.com', 'Emmy');
  const publishing = page.getByRole('dialog', { name: 'Publish in the Feed' });
  await publishing.getByLabel('Title').fill('Drone contest');
  await publishing.getByLabel('Closes').fill('2027-03-12');
  await publishing.getByLabel('Starts').fill('2027-04-12');
  await publishing.getByLabel('Link').fill('https://drones.example/2027');
  await publishing.getByRole('button', { name: 'Publish', exact: true }).click();
  await readAll(page, 'Drone contest');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Drone contest');
  const post = page.url();
  // It is theirs, so they already have it.
  await expect(main(page).getByRole('link', { name: 'Add', exact: true })).toHaveCount(0);
  await page.goto(`${post}/add`);
  await expect(page).toHaveURL(post);

  const context = await browser.newContext(inMadrid);
  const other = await context.newPage();
  const preview = other.getByRole('dialog', { name: 'Add to your Timeline' });
  const details = other.getByRole('dialog', { name: 'Details' });

  await test.step('the preview is the same form, filled in, and says that it is their own copy', async () => {
    await other.goto(post);
    await main(other).getByRole('link', { name: 'Add', exact: true }).click();
    await expect(other).toHaveURL(`/sign-in?${new URLSearchParams({ next: `${new URL(post).pathname}/add` })}`);
    await signUp(other, 'marie@example.com', 'Marie');
    await expect(other).toHaveURL(`${post}/add`);
    await expect(preview.getByText('This is your own copy.')).toBeVisible();
    await expect(preview.getByLabel('Title')).toHaveValue('Drone contest');
    await expect(preview.getByLabel('Closes')).toHaveValue('2027-03-12');
    await expect(preview.getByLabel('Link')).toBeVisible();
    await preview.getByLabel('Title').fill('');
    await preview.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(preview.getByText('Give it a title.')).toHaveCount(2);
    await preview.getByLabel('Title').fill('Drones, with Ana');
    await preview.getByRole('button', { name: 'Add', exact: true }).click();
  });

  await test.step('it leaves them where they were, and the Post leads to the copy, which says where it came from', async () => {
    await expect(other).toHaveURL(`${post}?added`);
    await expect(other.getByRole('dialog')).toHaveCount(0);
    await expect(other.getByRole('status').filter({ hasText: 'Added to your Timeline.' })).toBeVisible();
    await expect(other.getByRole('heading', { level: 1 })).toHaveText('Drone contest');
    await expect(main(other).getByText('6 days left')).toHaveCSS('color', red);
    await expect(main(other).getByRole('link', { name: 'Add', exact: true })).toHaveCount(0);
    await main(other).getByRole('link', { name: 'Already in your Timeline' }).click();
    await expect(details.getByRole('heading', { name: 'Drones, with Ana' })).toBeVisible();
    await expect(details.getByRole('button', { name: 'Pending' })).toHaveAttribute('aria-pressed', 'true');
    await expect(details.getByText('A Post in the Feed, Sat 6 Mar 2027')).toBeVisible();
    await expect(details.getByRole('link', { name: 'A Post' })).toHaveAttribute('href', new URL(post).pathname);
    await details.getByRole('button', { name: 'More' }).click();
    await expect(other.getByRole('link', { name: 'Publish in the Feed' })).toHaveCount(0);
    await expect(other.getByRole('link', { name: 'See the Post' })).toHaveAttribute('href', new URL(post).pathname);
    await other.keyboard.press('Escape');
  });
  let copy = other.url();

  await test.step('once they have applied nothing in the Post is red, and it cannot be added twice nor published', async () => {
    await details.getByRole('button', { name: 'Applied' }).click();
    await expect(other.getByRole('status').filter({ hasText: 'Applied.' })).toBeVisible();
    await other.goto(post);
    await expect(main(other).getByText('6 days left')).toBeVisible();
    await expect(main(other).getByText('6 days left')).not.toHaveCSS('color', red);
    await expect(main(other).getByText('Fri 12 Mar 2027')).not.toHaveCSS('color', red);
    await other.goto('/feed');
    const inList = main(other).getByRole('listitem').filter({ hasText: 'Drone contest' });
    await expect(seen(inList, '6 days left')).not.toHaveCSS('color', red);
    await expect(inList.getByRole('link', { name: 'Already in your Timeline' })).toHaveAttribute('href', new URL(copy).pathname);
    for (const again of [`${post}/add`, post.replace('/feed/', '/feed/add/'), `${copy}/publish`]) {
      await other.goto(again);
      await expect(other).toHaveURL(post);
    }
  });

  await test.step('a discarded copy is still theirs, and without it the Post can be added again', async () => {
    await other.goto(copy);
    await details.getByRole('button', { name: 'Discarded' }).click();
    await expect(other.getByRole('status').filter({ hasText: 'Discarded.' })).toBeVisible();
    await other.goto(post);
    await expect(main(other).getByText('6 days left')).not.toHaveCSS('color', red);
    await main(other).getByRole('link', { name: 'Already in your Timeline' }).click();
    await expect(details.getByRole('button', { name: 'Discarded' })).toHaveAttribute('aria-pressed', 'true');
    await details.getByRole('button', { name: 'More' }).click();
    await other.getByRole('button', { name: 'Delete' }).click();
    await other.getByRole('alertdialog', { name: 'Delete “Drones, with Ana”?' }).getByRole('button', { name: 'Delete' }).click();
    await expect(other.getByRole('dialog')).toHaveCount(0);
    await other.goto(post);
    await main(other).getByRole('link', { name: 'Add', exact: true }).click();
    await preview.getByRole('button', { name: 'Add', exact: true }).click();
    await main(other).getByRole('link', { name: 'Already in your Timeline' }).click();
    await expect(details.getByRole('heading', { name: 'Drone contest' })).toBeVisible();
    await expect(other).not.toHaveURL(copy);
    copy = other.url();
  });

  await test.step('nothing of its author is left once their account is deleted, and then it can be published', async () => {
    await page.goto('/settings/delete');
    await expect(page.getByText('keeps their copy')).toBeVisible();
    await page.getByRole('button', { name: 'Delete for good' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your account no longer exists');
    await other.goto(copy);
    await expect(details.getByText('The Feed, Sat 6 Mar 2027. That Post no longer exists.')).toBeVisible();
    await expect(details).not.toContainText('Emmy');
    await details.getByRole('button', { name: 'More' }).click();
    await expect(other.getByRole('link', { name: 'Publish in the Feed' })).toBeVisible();
    expect((await other.goto(`${post}/add`))?.status()).toBe(404);
    await expect(other.getByRole('heading', { level: 1 })).toHaveText('This Post does not exist');
  });
  await context.close();
});

test('the header stays in sight in the Feed of a visitor, and coming back from signing in leaves the list where it was', async ({ browser }) => {
  for (const [options, height] of [[{}, 60], [phone, 56]] as const) {
    await asVisitor(browser, async (visitor) => {
      await visitor.goto('/feed');
      const signIn = visitor.getByRole('banner').first().getByRole('link', { name: 'Sign in' });
      await main(visitor).getByRole('button', { name: 'Show more' }).scrollIntoViewIfNeeded();
      const scrolled = () => visitor.evaluate(() => Math.round(scrollY));
      const before = await scrolled();
      expect(before).toBeGreaterThan(300);
      await expect(signIn).toBeInViewport({ ratio: 1 });
      const { y, height: tall } = (await visitor.getByRole('banner').first().boundingBox())!;
      expect([y, tall]).toEqual([0, height]);

      await signIn.click();
      await expect(visitor).toHaveURL('/sign-in?next=%2Ffeed');
      await visitor.goBack();
      await expect(main(visitor).getByRole('button', { name: 'Show more' })).toBeVisible();
      await expect.poll(async () => Math.abs((await scrolled()) - before)).toBeLessThan(5);
    }, options);
  }
});

test('adding from the middle of the Feed leaves the list as it was, and says if it could be repeated', async ({ page, browser }) => {
  await page.goto('/opportunities/new');
  await signUp(page, 'grete@example.com', 'Grete');
  await page.getByLabel('Title').fill('Aurora, from its website');
  await page.getByLabel('Closes').fill('2027-03-10');
  await page.getByText('More details').click();
  await page.getByLabel('Link').fill('https://example.com/aurora/');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Details' })).toBeVisible();

  await page.goto('/feed');
  const items = main(page).getByRole('listitem');
  await main(page).getByRole('button', { name: 'Show more' }).click();
  await expect(items).toHaveCount(29);
  const aurora = items.filter({ hasText: 'Aurora grant' });
  await aurora.getByRole('link', { name: 'Add', exact: true }).scrollIntoViewIfNeeded();
  const height = () => page.evaluate(() => Math.round(scrollY));
  const before = await height();
  expect(before).toBeGreaterThan(1000);
  await aurora.getByRole('link', { name: 'Add', exact: true }).click();

  const preview = page.getByRole('dialog', { name: 'Add to your Timeline' });
  await expect(preview.getByText('You already have one with this link.')).toBeVisible();
  await expect(preview.getByText('“Aurora, from its website”')).toBeVisible();
  await preview.getByRole('button', { name: 'Go to the link' }).click();
  await expect(preview.getByLabel('Link')).toBeFocused();
  // Closing it changes nothing.
  await preview.getByRole('link', { name: 'Close' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(items).toHaveCount(29);
  expect(Math.abs((await height()) - before)).toBeLessThan(5);

  await aurora.getByRole('link', { name: 'Add', exact: true }).click();
  await preview.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByText('Added to your Timeline.')).toBeAttached();
  await expect(items).toHaveCount(29);
  await expect(aurora.getByRole('link', { name: 'Already in your Timeline' }).filter({ visible: true })).toBeFocused();
  await expect(aurora.getByRole('link', { name: 'Already in your Timeline' }).filter({ visible: true })).toBeInViewport();
  await page.getByRole('navigation').getByRole('link', { name: 'Timeline' }).click();
  await expect(main(page).getByRole('button', { name: 'Aurora grant' })).toBeVisible();

  // Going there again is not coming back: what was deleted meanwhile must not be in the list.
  await page.getByRole('navigation').getByRole('link', { name: 'Feed' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Feed');
  await expect(items).toHaveCount(20);

  await test.step('from a search, it goes back to that search', async () => {
    await page.goto('/feed?text=radio');
    await expect(items).toHaveCount(2);
    const meetup = items.filter({ hasText: 'Radio meetup' });
    await meetup.getByRole('link', { name: 'Add', exact: true }).click();
    await expect(page).toHaveURL(/\/feed\/add\/[^?]+\?text=radio$/);
    await preview.getByRole('link', { name: 'Close' }).click();
    await expect(page).toHaveURL('/feed?text=radio');
    await meetup.getByRole('link', { name: 'Add', exact: true }).click();
    await preview.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(page).toHaveURL(/\/feed\?text=radio&added=/);
    await expect(items).toHaveCount(2);
    await expect(main(page).getByLabel('Search')).toHaveValue('radio');
    await expect(meetup.getByRole('link', { name: 'Already in your Timeline' }).filter({ visible: true })).toBeFocused();
  });

  const state = await page.context().storageState();
  await asVisitor(
    browser,
    async (own) => {
      await own.goto('/feed');
      await main(own).getByRole('button', { name: 'Show more' }).click();
      const row = main(own).getByRole('button', { name: 'Aurora grant' });
      await expect(row).toHaveAccessibleName(/Already in your Timeline/);
      await row.click();
      await expect(main(own).getByRole('link', { name: 'Already in your Timeline' })).toBeVisible();
      await main(own).getByRole('button', { name: 'Course 3' }).click();
      await main(own).getByRole('link', { name: 'Add', exact: true }).click();
      await own.getByRole('dialog').getByRole('button', { name: 'Add', exact: true }).click();
      await expect(main(own).getByRole('button', { name: 'Course 3' })).toHaveAttribute('aria-expanded', 'true');
      await expect(main(own).getByRole('link', { name: 'Already in your Timeline' })).toBeFocused();
      expect(await own.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    },
    { ...phone, storageState: state },
  );
});

test('an author keeps their Posts right: they edit one, bring it back once it has passed, and delete it', async ({ page, browser }) => {
  await page.goto('/feed/mine');
  await signUp(page, 'edith@example.com', 'Edith');
  await expect(page).toHaveURL('/feed/mine');
  await expect(main(page).getByText('You have not published anything yet.')).toBeVisible();
  await main(page).getByRole('link', { name: 'Publish' }).click();
  const publishing = page.getByRole('dialog', { name: 'Publish in the Feed' });
  await publishing.getByLabel('Title').fill('Night course');
  await publishing.getByLabel('Closes').fill('2027-05-10');
  await publishing.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(main(page).getByRole('listitem').first()).toContainText('Edith · 6 Mar');

  const form = page.getByRole('dialog', { name: 'Edit your Post' });
  await test.step('"My Posts" is next to "Publish" and leads to the form', async () => {
    await main(page).getByRole('link', { name: 'My Posts' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('My Posts');
    await expect(page.getByRole('heading', { level: 2 })).toHaveText(['In the Feed']);
    await main(page).getByRole('listitem').filter({ hasText: 'Night course' }).getByRole('link', { name: 'Edit' }).click();
    await expect(form.getByLabel('Title')).toHaveValue('Night course');
  });

  await test.step('with a date that has passed it warns, saves, and the Post leaves the Feed', async () => {
    await form.getByLabel('Title').fill('Evening course');
    await form.getByLabel('Closes').fill('2027-03-01');
    await expect(form.getByText('This date has already passed.')).toBeVisible();
    await form.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Evening course');
    await expect(main(page).getByText('Edith · 6 Mar · edited on 6 Mar')).toBeVisible();
    await expect(main(page).getByText('It is no longer in the Feed. Correct its date and it comes back.')).toBeVisible();
  });
  const address = page.url();

  await test.step('its Opportunity did not change, and deleting it says where its Post is', async () => {
    await page.goto('/');
    await main(page).getByRole('link', { name: 'Night course' }).first().click();
    const details = page.getByRole('dialog', { name: 'Details' });
    await details.getByRole('button', { name: 'More' }).click();
    await page.getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByRole('alertdialog')).toHaveAccessibleDescription(
      'It is permanent and cannot be undone. Its Post is not deleted: it is in My Posts.',
    );
  });

  await test.step('nobody else has the form, and what they are told of a passed Post is not about correcting it', async () => {
    await asVisitor(browser, async (visitor) => {
      await visitor.goto(address);
      await expect(main(visitor).getByText('Edith · 6 Mar · edited on 6 Mar')).toBeVisible();
      await expect(main(visitor).getByText('This Post has passed.')).toBeVisible();
      await expect(main(visitor).getByText('Correct its date')).toHaveCount(0);
      await expect(main(visitor).getByRole('link', { name: 'Edit' })).toHaveCount(0);
      await expect(main(visitor).getByRole('button', { name: 'Delete' })).toHaveCount(0);
      await visitor.goto('/feed');
      await expect(main(visitor).getByText('Evening course')).toHaveCount(0);
      await visitor.goto(`${address}/edit`);
      await expect(visitor).toHaveURL(/\/sign-in\?next=/);
      await signUp(visitor, 'olive@example.com', 'Olive');
      await expect(visitor).toHaveURL(address);
      await expect(main(visitor).getByRole('link', { name: 'Edit' })).toHaveCount(0);
    }, visitorAt('198.51.100.62'));
  });

  await test.step('it is among theirs, and a corrected date brings it back', async () => {
    await page.goto('/feed/mine');
    await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Passed']);
    await expect(main(page).getByText('Closed on 1 Mar')).toBeVisible();
    await expect(main(page).getByText('Mon 1 Mar 2027')).toBeVisible();
    await main(page).getByRole('link', { name: 'Edit' }).click();
    await form.getByLabel('Closes').fill('2027-05-20');
    await form.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(main(page).getByText('This Post has passed.')).toHaveCount(0);
    await page.goto('/feed');
    await expect(seen(main(page), 'Evening course')).toBeVisible();
  });

  await test.step('deleting it asks first, is for good, and its Opportunity can be published again', async () => {
    await page.goto(address);
    await main(page).getByRole('button', { name: 'Delete' }).click();
    const question = page.getByRole('alertdialog', { name: 'Delete “Evening course”?' });
    await expect(question).toHaveAccessibleDescription('It is permanent and cannot be undone. What you have in your Timeline stays.');
    await question.getByRole('button', { name: 'Cancel' }).click();
    await expect(question).toBeHidden();
    await main(page).getByRole('button', { name: 'Delete' }).click();
    await question.getByRole('button', { name: 'Delete' }).click();
    await expect(page).toHaveURL('/feed/mine');
    await expect(main(page).getByText('You have not published anything yet.')).toBeVisible();
    expect((await page.goto(address))?.status()).toBe(404);

    await page.goto('/');
    await main(page).getByRole('link', { name: 'Night course' }).first().click();
    await page.getByRole('dialog', { name: 'Details' }).getByRole('button', { name: 'More' }).click();
    await expect(page.getByRole('link', { name: 'Publish in the Feed' })).toBeVisible();
  });

  await test.step('on a phone "My Posts" is in Settings and not in the Feed', async () => {
    await expect(page.getByRole('link', { name: 'My Posts' })).toHaveCount(0);
    await page.goto('/settings');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Settings');
    await expect(page.getByRole('link', { name: 'My Posts' })).toBeHidden();
    await page.setViewportSize(phone.viewport);
    await page.goto('/feed');
    await expect(main(page).getByRole('link', { name: 'Publish' })).toBeVisible();
    await expect(main(page).getByRole('link', { name: 'My Posts' })).toBeHidden();
    await page.goto('/settings');
    await page.getByRole('link', { name: 'My Posts' }).click();
    await expect(page).toHaveURL('/feed/mine');
  });
});

test('a visitor signs in to upvote a Post, the number changes at once and the list only moves when it is asked for again', async ({ page, browser }) => {
  test.setTimeout(90_000);
  await page.goto('/feed/publish/new');
  await signUp(page, 'mileva@example.com', 'Mileva');
  const form = page.getByRole('dialog', { name: 'Publish in the Feed' });
  await expect(form).toBeVisible();
  for (const title of ['Sky survey', 'Star party']) {
    await page.goto('/feed/publish/new');
    await form.getByLabel('Title').fill(title);
    await form.getByLabel('Closes').fill('2027-06-10');
    await form.getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(page.getByText('Published in the Feed.')).toBeVisible();
  }
  await readAll(page, 'Sky survey');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sky survey');
  const address = page.url();
  const reads: string[] = [];

  await asVisitor(browser, async (voter) => {
    const items = main(voter).getByRole('listitem');
    const upvoteOf = (title: string) => items.filter({ hasText: title }).getByRole('button', { name: /^Upvote/ });
    const button = main(voter).getByRole('button', { name: 'Upvote' });
    /** What happens to what the page says to the server. */
    let answer = Promise.resolve<'on' | 'cut'>('on');
    await voter.route('**/feed**', async (route) => {
      if (route.request().method() === 'POST' && (await answer) === 'cut') await route.abort();
      else await route.continue();
    });
    /** Holds it until it is let go on, or cut. */
    const hold = () => {
      let go!: (how: 'on' | 'cut') => void;
      answer = new Promise((resolve) => (go = resolve));
      return go;
    };

    await test.step('without an account it leads to sign-in and back to the same Post, with the Upvote given', async () => {
      await voter.goto(address);
      await main(voter).getByRole('button', { name: 'Upvote 0' }).click();
      await signUp(voter, 'noether@example.com', 'Noether');
      await expect(voter).toHaveURL(address);
      await expect(button).toHaveAccessibleName('Upvote 1');
      await expect(button).toHaveAttribute('aria-pressed', 'true');
      await pressAndSave(voter, button);
      await expect(button).toHaveAccessibleName('Upvote 0');
    });

    await test.step('the number does not wait for the server, and goes back if it was not saved', async () => {
      let go = hold();
      await button.click();
      await expect(button).toHaveAccessibleName('Upvote 1');
      await expect(button).toHaveAttribute('aria-pressed', 'true');
      go('cut');
      await expect(main(voter).getByRole('alert')).toHaveText("That didn't save. Try again.");
      await expect(button).toHaveAccessibleName('Upvote 0');
      await expect(button).toHaveAttribute('aria-pressed', 'false');

      let saved = 0;
      voter.on('requestfinished', (request) => void (request.method() === 'POST' && (saved += 1)));
      go = hold();
      for (let times = 0; times < 3; times += 1) await button.click();
      await expect(button).toHaveAccessibleName('Upvote 1');
      go('on');
      await expect(main(voter).getByRole('alert')).toHaveCount(0);
      // One after another, and loading the page again would cut the ones that are left.
      await expect.poll(() => saved).toBe(3);
      await voter.reload();
      await expect(button).toHaveAccessibleName('Upvote 1');
      await expect(button).toHaveAttribute('aria-pressed', 'true');
    });

    await test.step('"Most voted" is a tab, which goes with the search', async () => {
      await voter.goto('/feed');
      const order = main(voter).getByRole('navigation', { name: 'Order' });
      await expect(order.getByRole('link', { name: 'Newest' })).toHaveAttribute('aria-current', 'true');
      await expect(items.first()).toContainText('Star party');
      await order.getByRole('link', { name: 'Most voted' }).click();
      await expect(voter).toHaveURL('/feed?order=most-voted');
      await expect(items.first()).toContainText('Sky survey');
      await expect(order.getByRole('link', { name: 'Most voted' })).toHaveAttribute('aria-current', 'true');

      await voter.getByLabel('Search').fill('radio');
      await voter.getByLabel('Search').press('Enter');
      await expect(voter).toHaveURL('/feed?order=most-voted&text=radio');
      await expect(items).toHaveCount(2);
      await voter.getByLabel('Search').fill('nothing like this');
      await voter.getByLabel('Search').press('Enter');
      await main(voter).getByRole('link', { name: 'Clear search and filters' }).click();
      await expect(voter).toHaveURL('/feed?order=most-voted');
    });

    await test.step('the list stays as it is, also on coming back, until it is loaded again', async () => {
      await upvoteOf('Star party').click();
      await expect(upvoteOf('Star party')).toHaveAccessibleName('Upvote 1');
      await upvoteOf('Sky survey').click();
      await expect(upvoteOf('Sky survey')).toHaveAccessibleName('Upvote 0');
      await expect(items.first()).toContainText('Sky survey');
      await voter.waitForLoadState('networkidle');

      await readAll(voter, 'Star party');
      await expect(voter.getByRole('heading', { level: 1 })).toHaveText('Star party');
      await expect(button).toHaveAccessibleName('Upvote 1');
      await button.click();
      await expect(button).toHaveAccessibleName('Upvote 0');
      await button.click();
      await expect(button).toHaveAccessibleName('Upvote 1');
      await voter.waitForLoadState('networkidle');
      await voter.goBack();
      await expect(items.first()).toContainText('Sky survey');
      await expect(upvoteOf('Sky survey')).toHaveAccessibleName('Upvote 0');
      await expect(upvoteOf('Star party')).toHaveAccessibleName('Upvote 1');
      await expect(upvoteOf('Star party')).toHaveAttribute('aria-pressed', 'true');

      // Nor when the page is drawn again around the preview of one.
      await items.filter({ hasText: 'Star party' }).getByRole('link', { name: 'Add', exact: true }).click();
      await expect(voter).toHaveURL(/\/feed\/add\/.*order=most-voted/);
      await voter.getByRole('dialog').getByRole('link', { name: 'Close' }).click();
      await expect(voter.getByRole('dialog')).toHaveCount(0);
      await expect(items.first()).toContainText('Sky survey');
      await expect(upvoteOf('Star party')).toHaveAccessibleName('Upvote 1');

      await voter.reload();
      await expect(items.first()).toContainText('Star party');
    });

    await test.step('on a phone the row says the number, and has the button when it is open', async () => {
      await voter.setViewportSize(phone.viewport);
      const row = main(voter).getByRole('button', { name: 'Star party' });
      await expect(row).toHaveAccessibleName(/1 Upvote$/);
      await row.click();
      await upvoteOf('Star party').click();
      await expect(row).toHaveAccessibleName(/0 Upvotes$/);
      await upvoteOf('Star party').click();
      await expect(row).toHaveAccessibleName(/1 Upvote$/);
      await main(voter).getByRole('link', { name: 'Read it all' }).click();
      await expect(voter.getByRole('heading', { level: 1 })).toHaveText('Star party');
      await expect(button).toBeInViewport({ ratio: 1 });
      await expect(button).toHaveAccessibleName('Upvote 1');
      expect(await voter.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await voter.waitForLoadState('networkidle');
    });
  }, visitorAt('198.51.100.60'));

  await test.step('its author sees a number that is not a button, and never who upvoted', async () => {
    page.on('response', async (response) => {
      if (/html|x-component|json/.test(response.headers()['content-type'] ?? '')) reads.push(await response.text().catch(() => ''));
    });
    await page.goto('/feed?order=most-voted');
    const first = main(page).getByRole('listitem').first();
    await expect(first).toContainText('Star party');
    await expect(seen(first, 'Upvote')).toHaveText('Upvote');
    await expect(main(page).getByRole('listitem').filter({ hasText: 'Your Post' }).getByRole('button', { name: 'Upvote' })).toHaveCount(0);
    await readAll(page, 'Star party');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Star party');
    await expect(main(page).getByRole('button', { name: 'Upvote' })).toHaveCount(0);
    reads.push(await (await page.request.get('/settings/download')).text());
    const all = reads.join('\n');
    expect(all).toContain('Star party');
    await page.goto('/feed/mine');
    await expect(main(page).getByRole('listitem').filter({ hasText: 'Star party' })).toContainText('1 Upvote');
    for (const secret of ['noether', 'Noether']) expect(all.includes(secret), `"${secret}" was sent to the author`).toBe(false);
  });
});

test('a person reports a Post, and the Administrator deletes it or leaves it, without anyone saying who it was', async ({ page, browser }) => {
  test.setTimeout(90_000);
  await page.goto('/feed/publish/new');
  await signUp(page, 'wanda@example.com', 'Wanda');
  const publishing = page.getByRole('dialog', { name: 'Publish in the Feed' });
  await expect(publishing).toBeVisible();
  const addresses: string[] = [];
  for (const title of ['Win money from home', 'Honest course']) {
    await page.goto('/feed/publish/new');
    await publishing.getByLabel('Title').fill(title);
    await publishing.getByLabel('Closes').fill('2027-05-10');
    await publishing.getByRole('button', { name: 'Publish', exact: true }).click();
    await readAll(page, title);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    addresses.push(page.url());
    // One's own is not reported.
    await expect(main(page).getByRole('button', { name: 'More' })).toHaveCount(0);
  }
  const [money, course] = addresses as [string, string];
  const already = 'You already reported it';

  await test.step('without an account it goes on to the reason after signing up, and then says that it is reported', async () => {
    await asVisitor(browser, async (visitor) => {
      const form = visitor.getByRole('dialog', { name: 'Report this Post' });
      await visitor.goto(money);
      await main(visitor).getByRole('button', { name: 'More' }).click();
      await visitor.getByRole('link', { name: 'Report' }).click();
      await signUp(visitor, 'ursula@example.com', 'Ursula');
      await expect(visitor).toHaveURL(`${money}/report`);
      await expect(form.getByText('Its author will not know who reported it')).toBeVisible();
      await form.getByLabel('Anything else?').fill('It asks for a card');
      await form.getByRole('button', { name: 'Report' }).click();
      await expect(form.getByText('Choose a reason.')).toBeVisible();
      await expect(form.getByLabel('Anything else?')).toHaveValue('It asks for a card');
      await form.getByText('Misleading or fraudulent').click();
      await form.getByRole('button', { name: 'Report' }).click();
      await expect(form).toHaveCount(0);
      await expect(main(visitor).getByRole('status')).toHaveText('Reported. The Administrator will look at it.');
      await expect(main(visitor).getByText(already)).toBeVisible();
      await expect(main(visitor).getByRole('button', { name: 'More' })).toHaveCount(0);
      await visitor.goto(`${money}/report`);
      await expect(visitor).toHaveURL(money);

      // From what a search found, and back to it.
      await visitor.goto('/feed?text=honest');
      const item = main(visitor).getByRole('listitem');
      await item.getByRole('button', { name: 'More' }).filter({ visible: true }).click();
      await visitor.getByRole('link', { name: 'Report' }).click();
      await form.getByText('Spam').click();
      await form.getByRole('button', { name: 'Report' }).click();
      await expect(form).toHaveCount(0);
      expect(new URL(visitor.url()).searchParams.get('text')).toBe('honest');
      await expect(seen(item, already)).toBeVisible();

      // The page of the Administrator is like any address that does not exist.
      const answers = ['reports', 'nothing'].map(async (page) => {
        const answer = await visitor.request.get(`/settings/${page}`, { headers: { rsc: '1' } });
        // Without the address that was asked for, nor what is different in each answer.
        const same = (await answer.text()).replace(/"(reports|nothing)"/g, '').replace(/"[\w-]{21}[vm]"/g, '');
        return [answer.status(), same.split('\n').toSorted()];
      });
      const [reports, nothing] = await Promise.all(answers);
      expect(reports).toEqual(nothing);
      expect(JSON.stringify(reports)).not.toMatch(/administrator\/|to review/);
      expect((await visitor.goto('/settings/reports'))?.status()).toBe(404);
      await visitor.goto('/settings');
      await expect(visitor.getByRole('heading', { level: 1 })).toHaveText('Settings');
      await expect(visitor.getByRole('link', { name: 'See the Reports' })).toHaveCount(0);
    }, visitorAt('198.51.100.63'));
  });

  await test.step('both stay in the Feed, and their author is told nothing', async () => {
    await page.goto('/feed');
    for (const title of ['Win money from home', 'Honest course']) await expect(seen(main(page), title)).toBeVisible();
    await page.goto('/feed/mine');
    await expect(main(page)).not.toContainText(/report/i);
    expect(await (await page.request.get('/settings/download')).text()).not.toContain('It asks for a card');
  });

  await asVisitor(browser, async (administrator) => {
    await administrator.goto('/settings');
    await signUp(administrator, 'nora@example.com', 'Nora');
    await expect(administrator.getByRole('heading', { level: 1 })).toHaveText('Settings');
    await setAdministrator('nora@example.com');
    await administrator.reload();
    await expect(administrator.getByText('2 to review')).toBeVisible();

    await test.step('the link of the daily summary leads to the list, with a session and without one', async () => {
      const fromTheEmail = '/sign-in?next=/settings/reports';
      await administrator.goto(fromTheEmail);
      await expect(administrator).toHaveURL('/settings/reports');
      await administrator.context().clearCookies();
      await administrator.goto(fromTheEmail);
      await administrator.getByLabel('Email').fill('nora@example.com');
      await administrator.getByRole('button', { name: 'Send code' }).click();
      await administrator.getByLabel('Code').fill(codeIn(await lastEmail('nora@example.com', 2)));
      await administrator.getByRole('button', { name: 'Continue', exact: true }).click();
      await expect(administrator).toHaveURL('/settings/reports');
      await expect(administrator.getByRole('article')).toHaveCount(2);
      await administrator.goto('/settings');
    });
    await administrator.getByRole('link', { name: 'See the Reports' }).click();
    const reported = (title: string) => administrator.getByRole('article', { name: title });
    await expect(reported('Win money from home')).toContainText('Misleading or fraudulent · 1 Report');
    await expect(reported('Win money from home')).toContainText('It asks for a card');
    await expect(main(administrator)).not.toContainText('Ursula');

    await test.step('one that was edited meanwhile is looked at again before deciding', async () => {
      await page.goto(`${course}/edit`);
      const form = page.getByRole('dialog', { name: 'Edit your Post' });
      await form.getByLabel('Title').fill('Honest evening course');
      await form.getByRole('button', { name: 'Save', exact: true }).click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Honest evening course');
      await reported('Honest course').getByRole('button', { name: 'Dismiss Report' }).click();
      await expect(main(administrator).getByRole('status')).toContainText('nothing has been done');
      await expect(reported('Honest evening course')).toContainText('Before its last edit');
      await reported('Honest evening course').getByRole('button', { name: 'Dismiss Report' }).click();
      await expect(main(administrator).getByRole('status')).toHaveText('Dismissed. The Post stays as it is.');
      await expect(reported('Honest evening course')).toHaveCount(0);
    });

    await reported('Win money from home').getByRole('button', { name: 'Delete Post' }).click();
    const question = administrator.getByRole('alertdialog', { name: 'Delete “Win money from home”?' });
    await expect(question.getByLabel('Misleading or fraudulent')).toBeChecked();
    await question.getByText('Other', { exact: true }).click();
    await question.getByRole('button', { name: 'Delete' }).click();
    await expect(question).toBeVisible();
    await question.getByLabel('What you want to tell its author').fill('It is not an Opportunity.');
    await question.getByRole('button', { name: 'Delete' }).click();
    await expect(main(administrator).getByRole('status')).toContainText('Deleted.');
    await expect(main(administrator).getByText('There is nothing to review.')).toBeVisible();
    expect((await administrator.goto(money))?.status()).toBe(404);
    await administrator.goto(course);
    await expect(administrator.getByRole('heading', { level: 1 })).toHaveText('Honest evening course');
  }, visitorAt('198.51.100.64'));

  await test.step('its author reads why at the top of "My Posts" until they close it', async () => {
    await page.goto('/feed/mine');
    const notice = main(page).getByRole('region', { name: 'We deleted your Post “Win money from home”.' });
    await expect(notice).toContainText('It is not an Opportunity.');
    await expect(notice).toContainText('If you do not agree, write to privacy@example.com.');
    await expect(notice).not.toContainText('Ursula');
    await page.reload();
    await notice.getByRole('button', { name: 'Understood' }).click();
    await expect(notice).toHaveCount(0);
    await page.reload();
    await expect(main(page).getByRole('link', { name: 'Honest evening course' })).toBeVisible();
    await expect(notice).toHaveCount(0);
  });
});

test('the Administrator blocks an account and undoes it, and what was open when it was blocked gives no way round', async ({ browser }) => {
  test.setTimeout(120_000);
  const someone = async (ip: string, email: string, name: string) => {
    const context = await browser.newContext({ ...inMadrid, ...visitorAt(ip) });
    const page = await context.newPage();
    await page.goto('/feed/publish/new');
    await signUp(page, email, name);
    await expect(page.getByRole('dialog', { name: 'Publish in the Feed' })).toBeVisible();
    return page;
  };
  const publish = async (page: Page, title: string) => {
    const form = page.getByRole('dialog', { name: 'Publish in the Feed' });
    await form.getByLabel('Title').fill(title);
    await form.getByLabel('Closes').fill('2027-05-12');
    await form.getByRole('button', { name: 'Publish', exact: true }).click();
    await readAll(page, title);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    return page.url();
  };
  const author = await someone('198.51.100.67', 'gerty@example.com', 'Gerty');
  const reader = await someone('198.51.100.68', 'irene@example.com', 'Irene');
  const prize = await publish(author, 'You have won a prize');
  const talk = await publish(reader, 'Radium talk');
  await author.goto('/feed/publish/new');
  const lottery = await publish(author, 'A lottery ticket');
  await reader.goto(`${lottery}/add`);
  await reader.getByRole('dialog').getByRole('button', { name: 'Add', exact: true }).click();
  await reader.getByRole('link', { name: 'Already in your Timeline' }).filter({ visible: true }).click();
  await expect(reader.getByRole('dialog', { name: 'Details' })).toBeVisible();
  const ticket = reader.url();
  const upvotes = (page: Page, number: string) => expect(page.getByRole('button', { name: `Upvote ${number}` }).filter({ visible: true })).toBeVisible();

  await author.goto(talk);
  await author.getByRole('button', { name: 'Upvote 0' }).filter({ visible: true }).click();
  await upvotes(author, '1');
  await reader.goto(`${prize}/report`);
  await reader.getByRole('dialog').getByText('Spam').click();
  await reader.getByRole('dialog').getByRole('button', { name: 'Report' }).click();
  await expect(main(reader).getByRole('status')).toContainText('Reported.');
  // What each one has half done.
  await reader.goto(`${prize}/add`);
  const adding = reader.getByRole('dialog', { name: 'Add to your Timeline' });
  await expect(adding.getByLabel('Title')).toHaveValue('You have won a prize');
  const editing = author.getByRole('dialog', { name: 'Edit your Post' });
  const writing = await author.context().newPage();
  await author.goto(`${prize}/edit`);
  await editing.getByLabel('Title').fill('You have won another prize');
  await writing.goto('/feed/publish/new');
  const publishing = writing.getByRole('dialog', { name: 'Publish in the Feed' });
  await publishing.getByLabel('Title').fill('One more prize');
  await publishing.getByLabel('Closes').fill('2027-05-12');
  const voting = await author.context().newPage();
  await voting.goto(talk);

  const administrator = await someone('198.51.100.69', 'lise@example.com', 'Lise');
  await setAdministrator('lise@example.com');
  await administrator.goto('/settings/reports');
  const status = main(administrator).getByRole('status');
  await administrator.getByRole('article', { name: 'You have won a prize' }).getByRole('button', { name: 'Block account' }).click();
  await expect(status).toContainText('Blocked. Its Posts are hidden');
  await expect(main(administrator).getByText('There is nothing to review.')).toBeVisible();
  const blocked = main(administrator).getByRole('region', { name: 'Blocked accounts' }).getByRole('listitem');
  await expect(blocked).toContainText('Gerty');
  await expect(blocked).toContainText('2 hidden Posts');
  await expect(blocked).not.toContainText('gerty@example.com');

  await test.step('for anyone else its Post is not available, and nobody says why', async () => {
    await adding.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(reader).toHaveURL(prize);
    for (const page of [reader, administrator]) {
      await page.goto(prize);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('This Post is not available');
      expect(await page.content()).not.toMatch(/blocked by|You have won|Gerty/);
      await expect(page).toHaveTitle('Techie');
    }
    const { head, says } = await previewOf(administrator.request, prize);
    expect(says).toMatchObject({ 'og:title': 'Techie' });
    expect(head).not.toMatch(/You have won|Gerty/);
    for (const way of ['add', 'edit', 'report']) {
      await reader.goto(`${prize}/${way}`);
      await expect(reader).toHaveURL(prize);
    }
    await reader.goto('/feed?text=prize');
    await expect(main(reader).getByRole('heading', { name: 'Nothing matches' })).toBeVisible();
    await reader.goto('/feed/mine');
    await expect(main(reader).getByRole('listitem').filter({ hasText: 'Radium talk' })).toContainText('0 Upvotes');
  });

  await test.step('a copy of one of its Posts cannot be published, which is said without a link nor why it is not seen', async () => {
    const why = 'This is a copy of a Post that has not passed yet, so it cannot be published.';
    await reader.goto(`${ticket}/publish`);
    await expect(reader.getByRole('dialog', { name: 'Publish in the Feed' })).toContainText(why);
    await expect(reader.getByRole('dialog').getByRole('button', { name: 'Publish' })).toHaveCount(0);
    await reader.goto('/opportunities/new');
    await reader.getByRole('dialog').getByLabel('Title').fill('A walk');
    await reader.getByRole('dialog').getByLabel('Starts').fill('2027-05-12');
    await reader.getByRole('dialog').getByRole('button', { name: 'Add', exact: true }).click();
    await expect(reader.getByRole('dialog', { name: 'Details' })).toBeVisible();
    await reader.goto('/feed/publish');
    const item = reader.getByRole('dialog').getByRole('listitem');
    await expect(item.filter({ hasText: 'A walk' }).getByRole('link')).toHaveText('Choose');
    await expect(item.filter({ hasText: 'A lottery ticket' })).toContainText(why);
    await expect(item.filter({ hasText: 'A lottery ticket' }).getByRole('link')).toHaveCount(0);
    await expect(reader.getByRole('dialog')).not.toContainText(/block/i);
  });

  await test.step('what its author had half done is not saved, says why and keeps the text', async () => {
    const why = 'Your account is blocked, so you cannot publish or edit Posts.';
    await editing.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(editing.getByText(why)).toBeVisible();
    await expect(editing.getByLabel('Title')).toHaveValue('You have won another prize');
    await publishing.getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(publishing.getByText(why)).toBeVisible();
    await expect(publishing.getByLabel('Title')).toHaveValue('One more prize');
    await voting.getByRole('button', { name: 'Upvote 1' }).filter({ visible: true }).click();
    await expect(main(voting).getByText('Your account is blocked, so you cannot upvote.')).toBeVisible();
    await writing.goto('/feed/publish');
    await expect(publishing.getByText(why)).toBeVisible();
    await writing.goto(`${talk}/report`);
    await expect(writing.getByRole('dialog').getByText('so you cannot report Posts')).toBeVisible();
  });

  await test.step('they are told in "My Posts" until they close it, and are only offered what they can do', async () => {
    await author.goto('/feed/mine');
    const notice = main(author).getByRole('region', { name: 'We blocked your account.' });
    await expect(notice).toBeVisible();
    await expect(notice).toContainText('If you do not agree, write to privacy@example.com.');
    await notice.getByRole('button', { name: 'Understood' }).click();
    await expect(notice).toHaveCount(0);
    await author.reload();
    await expect(main(author).getByRole('heading', { name: 'Hidden' })).toBeVisible();
    await expect(notice).toHaveCount(0);
    await expect(main(author).getByRole('link', { name: 'Edit' })).toHaveCount(0);
    await main(author).getByRole('link', { name: 'You have won a prize' }).click();
    await expect(main(author).getByText('Only you can see it while your account is blocked.')).toBeVisible();
    await expect(main(author).getByRole('button', { name: 'Delete' })).toBeVisible();
    await expect(main(author).getByRole('link', { name: 'Edit' })).toHaveCount(0);

    await author.goto('/feed?text=radium');
    const item = main(author).getByRole('listitem');
    await expect(main(author).getByRole('link', { name: 'Publish' })).toHaveCount(0);
    await expect(item.getByRole('button', { name: 'Upvote' })).toHaveCount(0);
    await expect(item.getByRole('button', { name: 'More' })).toHaveCount(0);
    await item.getByRole('link', { name: 'Add' }).filter({ visible: true }).click();
    await author.getByRole('dialog').getByRole('button', { name: 'Add', exact: true }).click();
    await expect(main(author).getByRole('status').filter({ hasText: 'Added to your Timeline.' })).toBeVisible();
  });

  await test.step('if they press Upvote before signing in, it is not given and the Post says why', async () => {
    await asVisitor(browser, async (page) => {
      await page.goto('/feed?text=radium');
      await main(page).getByRole('button', { name: 'Upvote 0' }).filter({ visible: true }).click();
      await signIn(page, 'gerty@example.com', 2);
      await expect(page).toHaveURL(`${talk}?refused`);
      await expect(main(page).getByText('Your account is blocked, so you cannot upvote.')).toBeVisible();
    }, visitorAt('198.51.100.67'));
  });

  await administrator.goto('/settings/reports');
  await blocked.getByRole('button', { name: 'Unblock' }).click();
  await expect(status).toHaveText('Unblocked. Its Posts and its Upvotes are back.');
  await expect(administrator.getByRole('article', { name: 'You have won a prize' })).toBeVisible();
  await expect(blocked).toHaveCount(0);
  await reader.goto(prize);
  await expect(reader.getByRole('heading', { level: 1 })).toHaveText('You have won a prize');
  await reader.goto('/feed/mine');
  await expect(main(reader).getByRole('listitem').filter({ hasText: 'Radium talk' })).toContainText('1 Upvote');
  for (const page of [author, reader, administrator]) await page.context().close();
});

test.describe('what a visitor presses goes on after signing in', () => {
  const ofThisFile = visitorAt('198.51.100.66');
  const asGoogle = (sub: string, email: string) => ({ sub, email, email_verified: true, name: 'Someone', picture: 'https://lh3.googleusercontent.example/x' });
  const itemsOf = (page: Page) => main(page).getByRole('listitem');
  const upvoteOf = (page: Page, title: string) => itemsOf(page).filter({ hasText: title }).getByRole('button', { name: /^Upvote/ }).filter({ visible: true });
  const only = (page: Page) => main(page).getByRole('button', { name: /^Upvote/ }).filter({ visible: true });
  let author: BrowserContext;
  const addresses: Record<string, string> = {};

  /** Publishes one more, and gives its address. */
  async function publish(title: string, closes = '2027-06-10') {
    const page = await author.newPage();
    await page.goto('/feed/publish/new');
    const form = page.getByRole('dialog', { name: 'Publish in the Feed' });
    await form.getByLabel('Title').fill(title);
    await form.getByLabel('Closes').fill(closes);
    await form.getByRole('button', { name: 'Publish', exact: true }).click();
    await page.waitForURL(/published=/);
    addresses[title] = `/feed/${new URL(page.url()).searchParams.get('published')}`;
    await page.close();
    return addresses[title];
  }

  /** How many Upvotes anyone sees. */
  async function upvotes(browser: Browser, address: string) {
    let seen = '';
    await asVisitor(browser, async (page) => {
      await page.goto(address);
      seen = (await only(page).innerText()).replace(/\D/g, '');
    }, ofThisFile);
    return Number(seen);
  }

  test.beforeAll(async ({ browser }) => {
    author = await browser.newContext({ ...inMadrid, ...ofThisFile });
    const page = await author.newPage();
    await page.goto('/feed');
    await page.getByRole('link', { name: 'Sign in' }).click();
    await signUp(page, 'tycho@example.com', 'Tycho');
    await expect(page).toHaveURL('/feed');
    await page.close();
  });
  test.afterAll(() => author.close());

  test('from far down the Feed a new account gives the Upvote, once, and it is found where it was', async ({ browser }) => {
    test.setTimeout(90_000);
    await asVisitor(browser, async (page) => {
      await page.goto('/feed');
      await main(page).getByRole('button', { name: 'Show more' }).click();
      await expect(itemsOf(page).nth(20)).toBeAttached();
      await upvoteOf(page, 'Course 3').click();
      await expect(page).toHaveURL(/\/sign-in\?next=/);
      const signingIn = page.url();
      await signUp(page, 'tycho.reader@example.com', 'Tycho reader');
      const button = upvoteOf(page, 'Course 3');
      await expect(page).toHaveURL(/\/feed\?upvoted=[\w-]+$/);
      await expect(button).toHaveAccessibleName('Upvote 1');
      await expect(button).toHaveAttribute('aria-pressed', 'true');
      await expect(button).toBeInViewport({ ratio: 1 });
      await expect(button).toBeFocused();

      // Loading it again does nothing, and once it is taken back nothing gives it another time.
      await page.reload();
      await expect(button).toHaveAccessibleName('Upvote 1');
      await expect(button).toBeInViewport({ ratio: 1 });
      await pressAndSave(page, button);
      await expect(button).toHaveAccessibleName('Upvote 0');
      await page.reload();
      await expect(button).toHaveAccessibleName('Upvote 0');
      await page.goBack();
      await expect(page).toHaveURL(/\/feed(\?upvoted=.*)?$/);
      await page.goto(signingIn);
      await expect(page).toHaveURL('/feed');
      await main(page).getByRole('button', { name: 'Show more' }).click();
      await expect(button).toHaveAccessibleName('Upvote 0');
    }, ofThisFile);
  });

  test('on a phone, from a search and with Google, the same row is open', async ({ browser }) => {
    await asVisitor(browser, async (page) => {
      await pretendGoogle(page, asGoogle('100000000000000000661', 'kepler@gmail.com'));
      await page.goto('/feed?order=most-voted&text=course');
      await main(page).getByRole('button', { name: 'Show more' }).click();
      await expect(itemsOf(page).nth(20)).toBeAttached();
      const row = itemsOf(page).nth(20).getByRole('button').first();
      const title = (await itemsOf(page).nth(20).locator('h2 a span').first().innerText()).trim();
      await row.click();
      await upvoteOf(page, title).click();
      await page.getByRole('button', { name: 'Continue with Google' }).click();
      await page.getByRole('link', { name: 'Accept' }).click();
      await page.getByLabel('Public Name').fill('Johannes K.');
      await page.getByLabel('I am 14 or older').check();
      await page.getByRole('button', { name: 'Create my account' }).click();
      await expect(page).toHaveURL(/\/feed\?order=most-voted&text=course&upvoted=/);
      const button = main(page).getByRole('button', { name: /^Upvote/, pressed: true }).filter({ visible: true });
      await expect(button).toHaveAccessibleName('Upvote 1');
      await expect(button).toBeInViewport({ ratio: 1 });
      await expect(main(page).getByRole('button', { expanded: true })).toHaveAccessibleName(new RegExp(`^${title}`));
    }, { ...phone, ...ofThisFile });
  });

  test('on a wide screen the same Post is open after signing in, whichever one was pressed', async ({ browser }) => {
    test.setTimeout(90_000);
    const isOpen = (page: Page) => main(page).getByRole('button', { expanded: true });
    const arrive = async (page: Page, open: string | null) => {
      await page.goto('/feed');
      await main(page).getByRole('button', { name: 'Show more' }).click();
      await expect(itemsOf(page).nth(20)).toBeAttached();
      if (open) await titleOf(page, open).click();
    };

    await test.step('with Google, the Upvote of a Post that was not the open one', async () => {
      await asVisitor(browser, async (page) => {
        await pretendGoogle(page, asGoogle('100000000000000000663', 'flamsteed@gmail.com'));
        await arrive(page, 'Course 4');
        await upvoteOf(page, 'Course 8').click();
        await page.getByRole('button', { name: 'Continue with Google' }).click();
        await page.getByRole('link', { name: 'Accept' }).click();
        await page.getByLabel('Public Name').fill('Flamsteed');
        await page.getByLabel('I am 14 or older').check();
        await page.getByRole('button', { name: 'Create my account' }).click();
        await expect(page).toHaveURL(/\/feed\?upvoted=/);
        await expect(upvoteOf(page, 'Course 8')).toBeFocused();
        await expect(isOpen(page)).toHaveText(['Course 4']);

        // Adding another one leaves it open too.
        await itemsOf(page).filter({ hasText: 'Course 7' }).getByRole('link', { name: 'Add', exact: true }).click();
        const preview = page.getByRole('dialog', { name: 'Add to your Timeline' });
        await preview.getByRole('button', { name: 'Add', exact: true }).click();
        await expect(page.getByText('Added to your Timeline.')).toBeAttached();
        await expect(isOpen(page)).toHaveText(['Course 4']);
      }, ofThisFile);
    });

    await test.step('with nothing open, nothing opens', async () => {
      await asVisitor(browser, async (page) => {
        await arrive(page, null);
        await itemsOf(page).filter({ hasText: 'Course 8' }).getByRole('link', { name: 'Add', exact: true }).click();
        await signUp(page, 'halleys.friend@example.com', 'Halleys friend');
        await page.getByRole('dialog').getByRole('link', { name: 'Close' }).click();
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await expect(itemsOf(page).filter({ hasText: 'Course 8' })).toBeInViewport();
        await expect(isOpen(page)).toHaveCount(0);
      }, ofThisFile);
    });

    await test.step('from "Sign in", at the top', async () => {
      await asVisitor(browser, async (page) => {
        await arrive(page, 'Course 4');
        await page.getByRole('link', { name: 'Sign in' }).click();
        await signUp(page, 'bradley@example.com', 'Bradley');
        await expect(page).toHaveURL('/feed');
        await expect(isOpen(page)).toHaveText(['Course 4']);
        await expect(isOpen(page)).toBeInViewport({ ratio: 1 });
      }, ofThisFile);
    });
  });

  test('going to the Feed again after signing in somewhere else starts afresh', async ({ browser }) => {
    await asVisitor(browser, async (page) => {
      await page.goto('/feed');
      await main(page).getByRole('button', { name: 'Show more' }).click();
      await expect(itemsOf(page).nth(20)).toBeAttached();
      await titleOf(page, 'Course 4').click();
      await expect(titleOf(page, 'Course 4')).toHaveAttribute('aria-expanded', 'true');
      await startAtTimeline(page, 'messier@example.com', 'Messier');
      await page.getByRole('navigation').getByRole('link', { name: 'Feed' }).click();
      await expect(page).toHaveURL('/feed');
      await expect(itemsOf(page)).toHaveCount(20);
      // For the Post to be looked for, if it were going to be.
      await page.waitForTimeout(1000);
      await expect(itemsOf(page)).toHaveCount(20);
      await expect(main(page).getByRole('button', { expanded: true })).toHaveCount(0);
      expect(await page.evaluate(() => scrollY)).toBe(0);
    }, ofThisFile);
  });

  test('adding from far down opens the preview over the same place', async ({ browser }) => {
    await asVisitor(browser, async (page) => {
      await page.goto('/feed');
      await main(page).getByRole('button', { name: 'Show more' }).click();
      const item = itemsOf(page).filter({ hasText: 'Course 5' });
      await item.getByRole('link', { name: 'Add', exact: true }).click();
      await signUp(page, 'brahe@example.com', 'Brahe');
      const preview = page.getByRole('dialog', { name: 'Add to your Timeline' });
      await expect(preview.getByLabel('Title')).toHaveValue('Course 5');
      await preview.getByRole('link', { name: 'Close' }).click();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(item.getByRole('link', { name: 'Add', exact: true })).toBeInViewport({ ratio: 1 });
      await page.goto('/');
      await expect(main(page).getByText('Course 5')).toHaveCount(0);
    }, ofThisFile);
  });

  test('publishing opens the form with nothing to choose from, and the choice with something', async ({ browser }) => {
    await asVisitor(browser, async (page) => {
      const email = 'huygens@example.com';
      await page.goto('/feed');
      await main(page).getByRole('link', { name: 'Publish' }).click();
      await signUp(page, email, 'Huygens');
      await expect(page).toHaveURL('/feed/publish/new');
      await page.goto('/opportunities/new');
      await page.getByLabel('Title').fill('Saturn grant');
      await page.getByLabel('Closes').fill('2027-06-10');
      await page.getByRole('button', { name: 'Add', exact: true }).click();
      await expect(page.getByRole('dialog', { name: 'Details' })).toBeVisible();
      await page.context().clearCookies();
      await page.goto('/feed');
      await main(page).getByRole('link', { name: 'Publish' }).click();
      await signIn(page, email, 2);
      await expect(page).toHaveURL('/feed/publish');
      await expect(page.getByRole('dialog').getByText('Saturn grant')).toBeVisible();
    }, ofThisFile);
  });

  test('without JavaScript it is given all the same, pressing once', async ({ browser }) => {
    const address = await publish('Comet watch');
    await asVisitor(browser, async (page) => {
      await pretendGoogle(page, asGoogle('100000000000000000662', 'halley@gmail.com'));
      await page.goto(address);
      await only(page).click();
      await page.getByRole('button', { name: 'Continue with Google' }).click();
      await page.getByRole('link', { name: 'Accept' }).click();
      await page.getByLabel('Public Name').fill('Halley');
      await page.getByLabel('I am 14 or older').check();
      await page.getByRole('button', { name: 'Create my account' }).click();
      await expect(page).toHaveURL(address);
      await expect(only(page)).toHaveAttribute('aria-pressed', 'true');
    }, { ...ofThisFile, javaScriptEnabled: false });
    expect(await upvotes(browser, address)).toBe(1);
  });

  test('one already given stays, and with what no longer makes sense the page says how things stand', async ({ browser }) => {
    test.setTimeout(90_000);
    const [kept, gone] = [await publish('Moon talk'), await publish('Mars talk')];
    const email = 'cassini@example.com';
    await asVisitor(browser, async (page) => {
      await page.goto(kept);
      await only(page).click();
      await signUp(page, email, 'Cassini');
      await expect(only(page)).toHaveAccessibleName('Upvote 1');

      await page.context().clearCookies();
      await page.goto(kept);
      await only(page).click();
      await signIn(page, email, 2);
      await expect(page).toHaveURL(kept);
      await expect(only(page)).toHaveAccessibleName('Upvote 1');
      await expect(only(page)).toHaveAttribute('aria-pressed', 'true');

      await page.context().clearCookies();
      await page.goto(gone);
      await only(page).click();
      const own = await author.newPage();
      await own.goto(gone);
      await main(own).getByRole('button', { name: 'Delete' }).click();
      await own.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
      await expect(own).toHaveURL('/feed/mine');
      await own.close();
      await signIn(page, email, 3);
      await expect(page).toHaveURL(gone);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('This Post does not exist');
    }, ofThisFile);

    // The author, who had signed out.
    await asVisitor(browser, async (page) => {
      await page.goto(kept);
      await only(page).click();
      await signIn(page, 'tycho@example.com', 2);
      await expect(page).toHaveURL(kept);
      await expect(main(page).getByText('1 Upvote')).toBeAttached();
      await expect(only(page)).toHaveCount(0);
    }, ofThisFile);
  });

  test('from the Feed, one that has passed in the zone of the account leads to its page', async ({ browser }) => {
    const address = await publish('Eclipse tonight', '2027-03-06');
    const email = 'seki@example.com';
    // In Tokyo it is already Sunday.
    await asVisitor(browser, async (page) => {
      await page.goto('/settings');
      await signUp(page, email, 'Seki');
      await expect(page).toHaveURL('/settings');
    }, { ...ofThisFile, timezoneId: 'Asia/Tokyo' });
    await asVisitor(browser, async (page) => {
      await page.goto('/feed?text=eclipse');
      await upvoteOf(page, 'Eclipse tonight').click();
      await signIn(page, email, 2);
      await expect(page).toHaveURL(address);
      await expect(main(page).getByText('This Post has passed.')).toBeVisible();
      await expect(only(page)).toHaveAccessibleName('Upvote 0');
      await expect(only(page)).toBeDisabled();
    }, ofThisFile);
  });

  test('if the session is over while someone looks, an Upvote goes on and taking it back does not', async ({ browser }) => {
    const address = await publish('Titan talk');
    const email = 'bonnie@example.com';
    await asVisitor(browser, async (page) => {
      await page.goto('/feed');
      await page.getByRole('link', { name: 'Sign in' }).click();
      await signUp(page, email, 'Bonnie');
      await expect(page).toHaveURL('/feed');
      await page.context().clearCookies();
      await upvoteOf(page, 'Titan talk').click();
      await signIn(page, email, 2);
      await expect(page).toHaveURL(/\/feed\?upvoted=/);
      await expect(upvoteOf(page, 'Titan talk')).toHaveAttribute('aria-pressed', 'true');

      await page.context().clearCookies();
      await upvoteOf(page, 'Titan talk').click();
      await expect(page.getByLabel('Email')).toBeVisible();
      expect(page.url()).not.toContain('ticket');
      await signIn(page, email, 3);
      await expect(page).toHaveURL('/feed');
      await expect(upvoteOf(page, 'Titan talk')).toHaveAttribute('aria-pressed', 'true');
    }, ofThisFile);
    expect(await upvotes(browser, address)).toBe(1);
  });

  test('giving up gives nothing, also on signing in later by another way', async ({ browser }) => {
    const address = await publish('Venus talk');
    await asVisitor(browser, async (page) => {
      await page.goto(address);
      await only(page).click();
      await expect(page.getByLabel('Email')).toBeVisible();
      await page.goBack();
      await expect(only(page)).toHaveAccessibleName('Upvote 0');
      await page.getByRole('link', { name: 'Sign in' }).click();
      await signUp(page, 'galilei@example.com', 'Galilei');
      await expect(page).toHaveURL(address);
      await expect(only(page)).toHaveAttribute('aria-pressed', 'false');
    }, ofThisFile);
    expect(await upvotes(browser, address)).toBe(0);
  });

  test('each tab goes on with its own, and one where someone has already signed in gives it at once', async ({ browser }) => {
    const [first, second, third] = [await publish('Io talk'), await publish('Europa talk'), await publish('Ganymede talk')];
    await asVisitor(browser, async (page) => {
      const [other, still] = [await page.context().newPage(), await page.context().newPage()];
      await page.goto(first);
      await only(page).click();
      await expect(page.getByLabel('Email')).toBeVisible();
      await other.goto(second);
      await still.goto(third);
      await only(other).click();
      await expect(other.getByLabel('Email')).toBeVisible();

      await signUp(page, 'marius@example.com', 'Marius');
      await expect(page).toHaveURL(first);
      await expect(only(page)).toHaveAttribute('aria-pressed', 'true');
      // The one that was signing in is back at its Post, where nothing has been done.
      await other.reload();
      await expect(other).toHaveURL(second);
      await expect(only(other)).toHaveAttribute('aria-pressed', 'false');
      await only(still).click();
      await expect(only(still)).toHaveAttribute('aria-pressed', 'true');
      await expect(only(still)).toHaveAccessibleName('Upvote 1');
    }, ofThisFile);
  });

  test('another site cannot give it, with a session or without one', async ({ browser }) => {
    test.setTimeout(90_000);
    const address = await publish('Pluto talk');
    const id = address.split('/').at(-1)!;
    // Who prepares it presses the button in their own browser, and copies all that they are given.
    const techie = new URL(test.info().project.use.baseURL!).origin;
    let ticket = '';
    let button: Record<string, string> = {};
    await asVisitor(browser, async (page) => {
      const html = await (await page.request.get(address)).text();
      const action = /name="(\$ACTION_ID_[0-9a-f]+)"/.exec(html)![1]!;
      button = { [action]: '', post: id, from: address };
      // From Techie itself it does lead to sign-in, so what the other site sends is right.
      const sent = await page.request.post(address, { headers: { origin: techie }, multipart: button, maxRedirects: 0 });
      expect([sent.status(), sent.headers().location]).toEqual([303, expect.stringContaining('ticket')]);
      await page.context().clearCookies();
      await page.goto(address);
      await only(page).click();
      await expect(page.getByLabel('Email')).toBeVisible();
      ticket = new URL(page.url()).searchParams.get('next')!;
      expect(ticket).toContain('ticket=');
    }, ofThisFile);

    const site = await startOtherSite(techie, {
      links: { ticket, signIn: `/sign-in?${new URLSearchParams({ next: ticket })}`, upvoted: `/feed?upvoted=${id}` },
      form: { to: address, fields: button },
    });
    const presses = [['/', 'ticket'], ['/', 'signIn'], ['/', 'upvoted'], ['/', 'form'], ['/quiet', 'form']] as const;
    try {
      for (const signedIn of [true, false]) {
        await asVisitor(browser, async (page) => {
          const email = signedIn ? 'ptolemy@example.com' : 'copernicus@example.com';
          const name = signedIn ? 'Ptolemy' : 'Copernicus';
          if (signedIn) {
            await page.goto('/settings');
            await signUp(page, email, name);
            await expect(page).toHaveURL('/settings');
          }
          for (const [from, press] of presses) {
            await page.goto(site.url + from);
            const left = page.waitForResponse((response) => response.request().isNavigationRequest() && !response.url().startsWith(site.url));
            await page.getByRole('button', { name: press, exact: true }).click();
            await left;
            await page.waitForLoadState();
            expect((await page.context().cookies()).map((cookie) => cookie.name), press).not.toContain('techie.asked');
          }
          // Whoever goes on from the prepared link signs in, and nothing else.
          if (!signedIn) {
            await page.goto(site.url);
            await page.getByRole('button', { name: 'signIn', exact: true }).click();
            await signUp(page, email, name);
            await expect(page).toHaveURL(address);
          }
          await page.goto(address);
          await expect(only(page)).toHaveAttribute('aria-pressed', 'false');
          await expect(only(page)).toHaveAccessibleName('Upvote 0');
        }, ofThisFile);
      }
    } finally {
      site.stop();
    }
    expect(await upvotes(browser, address)).toBe(0);
  });
});
