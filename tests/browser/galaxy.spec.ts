import { expect, test, type Page } from '@playwright/test';
import tokens from '../../brand/tokens.json' with { type: 'json' };
import { signUp } from './account';
import { listenToCanvas, pixelsOf, timesDrawn, wordsDrawn } from './canvas';
import { rgb } from './colour';
import { visitorAt } from './known-proxy';

const red = tokens.color['edge-on-ink'].$value;
const night = rgb(tokens.color.ink.$value);

test.use({ locale: 'en-GB', timezoneId: 'Europe/Madrid', viewport: { width: 1280, height: 800 }, ...visitorAt('198.51.100.51') });

type Dates = Partial<Record<'Opens' | 'Closes' | 'Starts' | 'Ends', string>>;

/** Adds an Opportunity and gives back what the browser sent, to be able to repeat it. */
async function add(page: Page, title: string, dates: Dates, category?: string) {
  await page.goto('/opportunities/new');
  await page.getByLabel('Title').fill(title);
  for (const [field, day] of Object.entries(dates)) await page.getByLabel(field, { exact: true }).fill(day);
  if (category) {
    await page.getByText('More details').click();
    await page.getByLabel(category).check();
  }
  const sent = page.waitForRequest((request) => request.method() === 'POST');
  await page.getByRole('dialog').getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Details' })).toBeVisible();
  return sent;
}

/** Leaves the page at the Timeline of a new account. */
async function start(page: Page, email: string, publicName: string) {
  await listenToCanvas(page);
  await page.goto('/sign-in');
  await signUp(page, email, publicName);
  await expect(page.getByRole('heading', { name: 'Timeline', level: 1 })).toBeAttached();
}

const openGalaxy = async (page: Page) => {
  await page.goto('/');
  await page.getByRole('navigation').getByRole('link', { name: 'Galaxy' }).click();
  await expect(page.getByRole('heading', { name: 'Galaxy', level: 1 })).toBeAttached();
};

/** Waits until two looks in a row find nothing drawn in between. */
async function atRest(page: Page) {
  let before = -1;
  await expect
    .poll(async () => {
      const times = await timesDrawn(page);
      const rests = times === before;
      before = times;
      return rests;
    }, { intervals: [300] })
    .toBe(true);
}

test('a person sees their Opportunities around the Black Hole and chooses how much time fits', async ({ page }) => {
  await start(page, 'vera@example.com', 'Vera');
  const main = page.getByRole('main');
  const period = page.getByRole('group', { name: 'How much time fits' });
  const pressed = period.locator('[aria-pressed="true"]');

  await test.step('empty, it is night and has the message and "Add"', async () => {
    await openGalaxy(page);
    await expect(page.getByRole('navigation').getByRole('link', { name: 'Galaxy' })).toHaveAttribute('aria-current', 'page');
    await expect(main).toContainText('Nothing here yet. Add the first thing you don\'t want to miss.');
    await expect(main.getByRole('link')).toHaveText(['Add']);
    await expect(main.locator('xpath=ancestor-or-self::*[@data-surface][1]')).toHaveCSS('background-color', night);
    await expect.poll(() => timesDrawn(page)).toBeGreaterThan(0);
    expect(await wordsDrawn(page)).toEqual([]);
    await expect(period).toHaveCount(0);
  });

  await add(page, 'Summer school', { Closes: '2027-05-10' }, 'Course');
  await add(page, 'Hack the North', { Closes: '2027-03-10', Starts: '2027-04-10' }, 'Hackathon');
  await add(page, 'Night of science', { Starts: '2027-03-12' });
  await openGalaxy(page);

  await test.step('it opens in Week, with the names, the Arms and the distances, and is red for what closes soon', async () => {
    await expect(pressed).toHaveText('Week');
    await atRest(page);
    const words = await wordsDrawn(page);
    expect(words.slice(0, 4)).toEqual(['Hack the North', '4 days left', 'Night of science', 'Starts in 6 days']);
    expect(words).toEqual(expect.arrayContaining(['Study', 'Work', 'Compete', 'Meet', '7 days']));
    expect(words).not.toContain('Summer school');
    expect(await pixelsOf(page, red)).toBeGreaterThan(20);
  });

  await test.step('for a screen reader there is the same in order', async () => {
    await expect(main.getByRole('listitem')).toHaveText([
      'Hack the North. 4 days left. Wed 10 Mar 2027',
      'Night of science. Starts in 6 days. Fri 12 Mar 2027',
      'Summer school. 65 days left. Mon 10 May 2027',
    ]);
  });

  await test.step('at rest nothing is drawn again', async () => {
    const before = await timesDrawn(page);
    await page.mouse.move(500, 400);
    await page.waitForTimeout(1000);
    expect(await timesDrawn(page)).toBe(before);
  });

  await test.step('Month, the wheel and the buttons change how much fits', async () => {
    await period.getByRole('button', { name: 'Month' }).click();
    await expect(pressed).toHaveText('Month');
    await expect.poll(() => wordsDrawn(page)).toEqual(expect.arrayContaining(['Summer school', '65 days left', '30 days']));

    await page.mouse.move(640, 500);
    await page.mouse.wheel(0, 5000);
    await expect(pressed).toHaveText('Year');
    await expect.poll(() => wordsDrawn(page)).toContain('1 year');
    await page.getByRole('button', { name: 'Zoom in' }).click();
    await expect(pressed).toHaveCount(0);
    await page.getByRole('button', { name: 'Zoom out' }).click();
    await expect(pressed).toHaveText('Year');
    await expect(page.getByRole('button', { name: 'Zoom out' })).toBeDisabled();
    await page.mouse.move(640, 500);
    await page.mouse.wheel(0, -5000);
    await expect(pressed).toHaveText('Week');
    await atRest(page);
  });

  await test.step('in a hidden tab it stops, and goes on when it is seen again', async () => {
    const show = (visibility: string) =>
      page.evaluate((state) => {
        Object.defineProperty(document, 'visibilityState', { configurable: true, value: state });
        document.dispatchEvent(new Event('visibilitychange'));
      }, visibility);
    await show('hidden');
    const before = await timesDrawn(page);
    await period.getByRole('button', { name: 'Month' }).click();
    await expect(pressed).toHaveText('Month');
    await page.waitForTimeout(300);
    expect(await timesDrawn(page)).toBe(before);
    await show('visible');
    await expect.poll(() => wordsDrawn(page)).toContain('30 days');
  });

  await test.step('it is drawn as sharp as the screen, also after changing size', async () => {
    await page.setViewportSize({ width: 900, height: 700 });
    const size = () => page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => [canvas.width / canvas.clientWidth, canvas.height / canvas.clientHeight, canvas.clientWidth]);
    await expect.poll(size).toEqual([1, 1, 900]);
  });
});

test.describe('on a phone, with less motion', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3, contextOptions: { reducedMotion: 'reduce' } });

  test('two fingers change how much fits, at once, and what is far away is still said', async ({ page }) => {
    await start(page, 'katherine@example.com', 'Katherine');
    await add(page, 'Winter school', { Opens: '2027-10-01', Closes: '2027-12-01' });
    await openGalaxy(page);
    await atRest(page);
    // In a week it is far out of the screen, and the first one is always written.
    expect((await wordsDrawn(page)).slice(0, 2)).toEqual(['Winter school', 'Opens in 209 days']);
    expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBe(0);

    const before = await timesDrawn(page);
    const client = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', half?: number) =>
      client.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: half ? [{ x: 180 - half, y: 400, id: 1 }, { x: 180 + half, y: 400, id: 2 }] : [],
      });
    await touch('touchStart', 150);
    await touch('touchMove', 5);
    await touch('touchEnd');
    const pressed = page.getByRole('group', { name: 'How much time fits' }).locator('[aria-pressed="true"]');
    await expect(pressed).toHaveText('Year');
    await atRest(page);
    expect(await wordsDrawn(page)).toContain('1 year');
    // It jumps to the result, so there is no drawing in between for each frame of a movement.
    expect((await timesDrawn(page)) - before).toBeLessThanOrEqual(4);
  });
});

test('with more than 200, the first 200 are drawn and a line leads to the Timeline', async ({ page }) => {
  await start(page, 'annie@example.com', 'Annie');
  const sent = await add(page, 'Grant', { Closes: '2027-04-05' });
  test.slow();
  // The rest are the same request, sent again.
  const headers = Object.fromEntries(Object.entries(await sent.allHeaders()).filter(([name]) => !/^:|^content-length$/.test(name)));
  const again = () => page.request.post(sent.url(), { headers, data: sent.postDataBuffer()!, maxRedirects: 0 });
  for (let done = 1; done < 203; done += 10) await Promise.all(Array.from({ length: Math.min(10, 203 - done) }, again));

  await openGalaxy(page);
  const main = page.getByRole('main');
  await expect(main).toContainText('Showing the first 200 of 203.');
  await expect(main.getByRole('listitem')).toHaveCount(200);
  await main.getByRole('link', { name: 'See them all in the Timeline' }).click();
  await expect(page.getByRole('heading', { name: 'Timeline', level: 1 })).toBeAttached();
});
