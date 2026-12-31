import { expect, test, type Locator, type Page } from '@playwright/test';
import { contrast } from '@/rules/contrast';
import tokens from '../../brand/tokens.json' with { type: 'json' };
import { signUp } from './account';
import { add } from './add';
import { hex, rgb } from './colour';
import { visitorAt } from './known-proxy';
import { giveMany } from './many';

/** The red and the background of the black block. */
const [redInBlock, ink] = [rgb(tokens.color['edge-on-ink'].$value), rgb(tokens.color.ink.$value)];
const [soft, softer] = [rgb(tokens.color.soft.$value), rgb(tokens.color.softer.$value)];

test.use({ locale: 'en-GB', timezoneId: 'Europe/Madrid', viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });

test('a person on a phone sees what is next, opens a branch and filters', async ({ page }) => {
  await page.goto('/sign-in');
  await signUp(page, 'hedy@example.com', 'Hedy');
  const main = page.getByRole('main');
  const block = main.getByRole('region');
  const branch = (words: string) => main.getByRole('button', { name: words });

  await test.step('an empty Timeline says so and offers to add, and the navigation has only what exists', async () => {
    await expect(main.getByText('Nothing here yet.')).toBeVisible();
    await expect(main.getByRole('link')).toHaveText(['Add', 'Look at the Feed', 'Connect your AI']);
    await expect(main.getByRole('link', { name: 'Look at the Feed' })).toHaveAttribute('href', '/feed');
    const bar = page.getByRole('navigation');
    await expect(bar.getByRole('link')).toHaveText(['Timeline', 'Galaxy', 'Add', 'Feed', 'Settings']);
    await expect(bar.getByRole('link', { name: 'Timeline' })).toHaveAttribute('aria-current', 'page');
  });

  await add(page, 'Summer school', { Closes: '2027-05-10' }, { closesAt: '17:00', link: 'https://www.example.com/summer', category: 'Course', place: 'Turin' });
  await add(page, 'Hack the North', { Closes: '2027-03-10', Starts: '2027-04-10', Ends: '2027-04-12' });

  await test.step('what is saved is there at once, the one with the least time left first, in a black block under the header', async () => {
    await expect(main.getByText('Nothing here yet.')).toBeHidden();
    await expect(block).toContainText('Hack the North');
    await expect(block.getByText('4 days left')).toHaveCSS('color', redInBlock);
    await expect(block).toHaveCSS('background-color', ink);
    expect(await block.boundingBox()).toMatchObject({ x: 0, y: 56, width: 360 });
    await expect(main.getByRole('heading', { level: 2 })).toHaveText(['Hack the North', 'April', 'May']);
    await expect(main.getByRole('listitem')).toHaveCount(3);
    // Between April and May. From today there are only four days with nothing, until the one in the block.
    await expect(main.getByText('Nothing for')).toHaveText(['Nothing for 4 weeks']);
    await expect(main.getByText('Turin')).toBeHidden();

    // The filter and today go under it, and then the line.
    const tops = await Promise.all([block, page.getByRole('group', { name: 'Show' }), main.getByText('Today, Sat 6 Mar'), branch('Hack the North').first()].map(async (one) => (await one.boundingBox())!));
    for (const [index, { y, height }] of tops.slice(0, -1).entries()) expect(tops[index + 1]!.y).toBeGreaterThanOrEqual(y + height);
  });

  await test.step('pressing anywhere in the block opens its details', async () => {
    const { x, y, width, height } = (await block.boundingBox())!;
    await page.touchscreen.tap(x + width - 12, y + height / 2);
    await expect(page.getByRole('dialog', { name: 'Details' }).getByRole('heading', { name: 'Hack the North' })).toBeVisible();
    await page.getByRole('dialog').getByRole('link', { name: 'Close' }).tap();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  await test.step('it does not stay lighter after the finger that pressed it', async () => {
    await page.evaluate(() => scrollTo(0, 0));
    await block.getByRole('heading').tap();
    await expect(page.locator('dialog:modal')).toBeVisible();
    // For it to change, if it were going to.
    await page.waitForTimeout(400);
    await expect(block).toHaveCSS('background-color', ink);
    await page.goBack();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.waitForTimeout(400);
    await expect(block).toHaveCSS('background-color', ink);
  });

  await test.step('touching a branch opens it in place, and its details open over the Timeline', async () => {
    const summer = branch('Summer school');
    await expect(summer).toContainText('65 days left');
    await expect(summer).toContainText('Mon 10 May 2027, 17:00');
    await expect(summer).toHaveAttribute('aria-expanded', 'false');
    await summer.tap();
    await expect(summer).toHaveAttribute('aria-expanded', 'true');

    const opened = main.getByRole('listitem').filter({ hasText: 'Summer school' });
    await expect(opened.getByText('Course')).toBeVisible();
    await expect(opened.getByText('Turin')).toBeVisible();
    await expect(opened.getByRole('link', { name: 'Open website' })).toHaveAttribute('href', 'https://www.example.com/summer');
    const seeDetails = opened.getByRole('link', { name: 'See details' });
    const details = page.getByRole('dialog', { name: 'Details' });
    const close = details.getByRole('link', { name: 'Close' });

    // While the branch is still opening, Playwright scrolls the page to look for the button, which a finger does not.
    await page.evaluate(() => Promise.all(document.getAnimations().map(({ finished }) => finished)));
    await seeDetails.scrollIntoViewIfNeeded();
    const before = await page.evaluate(() => window.scrollY);
    expect(before).toBeGreaterThan(0);
    await seeDetails.tap();
    await expect(details.getByRole('heading', { name: 'Summer school' })).toBeVisible();
    await close.tap();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(await page.evaluate(() => window.scrollY)).toBe(before);

    // Applying takes a heading and an empty stretch away, so from here the page is shorter.
    await seeDetails.tap();
    await details.getByRole('button', { name: 'Applied' }).tap();
    await expect(page.getByRole('status')).toContainText('Applied.');
    await close.tap();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(main.getByRole('heading', { level: 2 })).toHaveText(['Hack the North', 'April', 'No rush']);
    await expect(summer).toContainText('Applied');
  });

  await test.step('the filter offers all, pending or applied, and stays at hand when it leaves nothing', async () => {
    const show = page.getByRole('group', { name: 'Show' });
    await expect(show.getByRole('button')).toHaveText(['All', 'Pending', 'Applied']);
    await show.getByRole('button', { name: 'Applied' }).tap();
    await expect(main.getByText('Hack the North')).toHaveCount(0);
    await expect(block).toContainText('Summer school');
    await expect(block).toContainText('Mon 10 May 2027, 17:00');
    await expect(main.getByRole('listitem')).toHaveCount(0);

    await block.getByRole('link', { name: 'Summer school' }).tap();
    await page.getByRole('dialog').getByRole('button', { name: 'Pending' }).tap();
    await expect(page.getByRole('status')).toContainText('Pending');
    await page.getByRole('dialog').getByRole('link', { name: 'Close' }).tap();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    const nothing = main.getByText('Nothing applied to ahead.');
    await expect(nothing).toBeInViewport({ ratio: 1 });
    await expect(nothing.locator('xpath=..')).toHaveCSS('background-color', ink);

    await show.getByRole('button', { name: 'Pending' }).tap();
    await expect(main.getByText('Hack the North')).toHaveCount(3);
    await expect(main.getByText('Summer school')).toHaveCount(1);
  });
});

const given = (title: string, closes: string, starts: string | null, more: object = {}) => ({
  title,
  applicationWindow: { opens: null, closes: { date: closes } },
  event: starts ? { starts: { date: starts }, ends: null } : null,
  ...more,
});

/** Goes to the Timeline of a new account that has one that speaks, another one with two dates, an urgent one and a later one. */
async function begin(page: Page, email: string, name: string) {
  await page.goto('/sign-in');
  await signUp(page, email, name);
  await expect(page.getByRole('heading', { name: 'Timeline', level: 1 })).toBeAttached();
  await giveMany(email, [
    given('Hack the North', '2027-03-08', null),
    given('Urgent grant', '2027-03-11', null),
    given('Robotics fair', '2027-03-25', '2027-04-20', { link: 'https://www.example.com/fair', category: 'course', place: 'Turin' }),
    given('Summer school', '2027-05-10', null),
  ]);
  await page.reload();
  const main = page.getByRole('main');
  const button = (words: string | RegExp) => main.getByRole('button', { name: words });
  return { main, block: main.getByRole('region'), button, item: (words: string | RegExp) => main.getByRole('listitem').filter({ has: page.getByRole('button', { name: words }) }) };
}

const colourOf = (what: Locator) => what.evaluate((one) => getComputedStyle(one).color);
/** What is painted behind something. */
const behind = (what: Locator) =>
  what.evaluate((one) => {
    for (let at: Element | null = one; at; at = at.parentElement) {
      const { backgroundColor } = getComputedStyle(at);
      if (backgroundColor !== 'rgba(0, 0, 0, 0)') return backgroundColor;
    }
    return '';
  });

/** The different places where something is, frame by frame, from pressing until everything has stopped. */
const placesOf = async (what: Locator, press: () => Promise<void>) => {
  const places = what.evaluate(
    (one) =>
      new Promise<number[]>((resolve) => {
        const seen = new Set<number>();
        const until = performance.now() + 1200;
        const look = () => {
          seen.add(Math.round(one.getBoundingClientRect().top + scrollY));
          if (performance.now() < until) requestAnimationFrame(look);
          else resolve([...seen]);
        };
        look();
      }),
  );
  await press();
  return places;
};

test.describe('one branch at a time', () => {
  test.use(visitorAt('198.51.100.86'));

  test('the open branch is a grey box, its other dates go with it, the others fade, and touching it again closes it', async ({ page }) => {
    const { block, button, item } = await begin(page, 'anni@example.com', 'Anni');
    const [closes, starts] = [button(/19 days left.*Robotics fair/), button(/Robotics fair.*20 Apr/)];
    const name = (of: Locator, words: string) => of.getByText(words, { exact: true });
    const others = [name(button('Summer school'), 'Summer school'), button('Summer school').getByText('65 days left'), button('Urgent grant').getByText('5 days left')];
    const loud = await Promise.all(others.map(colourOf));
    const shapes = [button('Summer school'), button('Urgent grant')].map((one) => one.locator('svg').first());
    const loudShapes = await Promise.all(shapes.map(colourOf));
    const same = name(starts, 'Robotics fair');
    const quiet = await colourOf(same);

    await closes.tap();
    await expect(closes).toHaveAttribute('aria-expanded', 'true');
    await expect.poll(() => behind(closes)).toBe(soft);
    await expect.poll(() => behind(starts)).toBe(softer);
    expect(await colourOf(same)).toBe(quiet);
    for (const words of [name(closes, 'Robotics fair'), same]) await expect(words).toHaveCSS('text-decoration-line', 'none');
    for (const [index, one] of others.entries()) {
      await expect.poll(() => colourOf(one)).not.toBe(loud[index]);
      await expect.poll(async () => contrast(hex(await colourOf(one)), tokens.color.white.$value)).toBeGreaterThanOrEqual(4.5);
    }
    for (const [index, one] of shapes.entries()) {
      await expect.poll(() => colourOf(one)).not.toBe(loudShapes[index]);
      await expect.poll(async () => contrast(hex(await colourOf(one)), tokens.color.white.$value)).toBeGreaterThanOrEqual(3);
    }
    // What speaks first keeps its place and its colours.
    await expect(block).toHaveCSS('background-color', ink);
    await expect(block.getByText('2 days left')).toHaveCSS('color', redInBlock);

    // One at a time, and touching any part of it closes it, not only its words.
    await button('Summer school').tap();
    await expect(closes).toHaveAttribute('aria-expanded', 'false');
    await expect(button('Summer school')).toHaveAttribute('aria-expanded', 'true');
    await closes.tap();
    const place = item(/19 days left/).getByText('Turin');
    await expect(place).toBeVisible();
    await page.evaluate(() => Promise.all(document.getAnimations().map(({ finished }) => finished)));
    const { x, y, height } = (await place.boundingBox())!;
    await page.touchscreen.tap(x + 5, y + height / 2);
    await expect(closes).toHaveAttribute('aria-expanded', 'false');
    await expect(place).toBeHidden();
    await expect.poll(() => Promise.all(others.map(colourOf))).toEqual(loud);
    await expect.poll(() => Promise.all(shapes.map(colourOf))).toEqual(loudShapes);

    // Its buttons do only their own job.
    await page.route('https://www.example.com/**', (route) => route.fulfill({ contentType: 'text/html', body: 'Its own website' }));
    await closes.tap();
    await item(/19 days left/).getByRole('link', { name: 'See details' }).tap();
    await expect(page.getByRole('dialog', { name: 'Details' })).toBeVisible();
    await page.getByRole('dialog').getByRole('link', { name: 'Close' }).tap();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(closes).toHaveAttribute('aria-expanded', 'true');
    await item(/19 days left/).getByRole('link', { name: 'Open website' }).tap();
    await expect(page).toHaveURL('https://www.example.com/fair');
  });

  test('a branch unfolds and what is under it moves along, or is there at once with reduced motion', async ({ page }) => {
    const { button } = await begin(page, 'gunta@example.com', 'Gunta');
    const [closes, under] = [button(/19 days left.*Robotics fair/), button('Summer school')];
    const opening = await placesOf(under, () => closes.tap());
    expect(opening.length).toBeGreaterThan(5);
    expect(opening.at(-1)! - opening[0]!).toBeGreaterThan(60);
    expect(opening).toEqual(opening.toSorted((one, other) => one - other));
    const closing = await placesOf(under, () => closes.tap());
    expect(closing.length).toBeGreaterThan(5);
    expect(closing.at(-1)).toBe(opening[0]);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await placesOf(under, () => closes.tap())).toEqual([opening[0], opening.at(-1)]);
  });
});

test.describe('with a mouse', () => {
  test.use({ hasTouch: false, isMobile: false, ...visitorAt('198.51.100.87') });

  test('a branch under the pointer has a very soft grey, and the keyboard opens and closes it', async ({ page }) => {
    const { button, item } = await begin(page, 'otti@example.com', 'Otti');
    const summer = button('Summer school');
    await summer.hover();
    await expect.poll(() => behind(summer)).toBe(softer);
    // Pointing fades nothing.
    await expect(button('Urgent grant').getByText('5 days left')).toHaveCSS('color', rgb(tokens.color.edge.$value));

    const closes = button(/19 days left.*Robotics fair/);
    const website = item(/19 days left/).getByRole('link', { name: 'Open website' });
    await closes.focus();
    await page.keyboard.press('Enter');
    await expect(website).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(website).toBeFocused();
    await closes.focus();
    await page.keyboard.press('Enter');
    await expect(website).toBeHidden();
    // What is folded is not on the way of the keyboard.
    await page.keyboard.press('Tab');
    await expect(button(/Robotics fair.*20 Apr/)).toBeFocused();
  });
});
