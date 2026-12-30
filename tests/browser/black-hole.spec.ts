import { expect, test, type Page } from '@playwright/test';
import { signUp } from './account';
import { atRest, placeOf, stopTheTurn, timesDrawn, wordsDrawn } from './canvas';
import { starsDrawn, watchStars } from './falling-stars';
import { visitorAt } from './known-proxy';
import { lastVisitOf, visitedOn } from './last-visit';
import { giveMany } from './many';
import { startWithOwnClock } from './own-clock';

test.use({ locale: 'en-GB', timezoneId: 'Europe/Madrid', viewport: { width: 1280, height: 800 }, ...visitorAt('198.51.100.54') });

const closing = (title: string, closes: string, starts?: string) => ({
  title,
  applicationWindow: { opens: null, closes: { date: closes } },
  event: starts ? { starts: { date: starts }, ends: null } : null,
});

/** Leaves the page at the Timeline of a new account. */
async function start(page: Page, email: string, publicName: string) {
  await page.goto('/sign-in');
  await signUp(page, email, publicName);
  await expect(page.getByRole('heading', { name: 'Timeline', level: 1 })).toBeAttached();
}

const before = new Date('2027-02-01T10:00:00Z');

/** In the middle of the drawing. */
async function holeOf(page: Page) {
  const box = (await page.locator('canvas').boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test('what passed while the person was away falls once, on whatever device', async ({ page, browser }) => {
  const email = 'karl@example.com';
  await watchStars(page);
  await start(page, email, 'Karl');
  await giveMany(
    email,
    [
      closing('Aurora grant', '2027-03-04'),
      closing('Night bursary', '2027-03-05'),
      { ...closing('Unwanted', '2027-03-05'), status: 'discarded' },
      closing('Long ago', '2027-02-10'),
      closing('Ahead', '2027-03-12'),
    ],
    before,
  );
  // This one was over when it was added.
  await giveMany(email, [closing('Added late', '2027-03-03')]);

  await test.step('before the first visit there is nothing to swallow, and then it counts', async () => {
    await page.goto('/galaxy');
    await expect.poll(() => lastVisitOf(email)).toEqual(new Date('2027-03-06T20:00:00Z'));
    expect(await starsDrawn(page)).toEqual([1]);
    // The browser remembers it.
    await stopTheTurn(page);
  });

  await visitedOn(email, new Date('2027-03-01T10:00:00Z'));

  await test.step('looking at the Timeline, or leaving before it is drawn, is not a visit', async () => {
    await page.goto('/');
    await page.getByRole('navigation').getByRole('link', { name: 'Galaxy' }).hover();
    await page.waitForLoadState('networkidle');
    const leaving = await page.context().newPage();
    await watchStars(leaving);
    let asked = false;
    await leaving.route('**/galaxy', async (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      // The answer never arrives.
      asked = true;
      await route.fetch();
    });
    await leaving.goto('/galaxy');
    await expect.poll(() => asked).toBe(true);
    await leaving.close();
    expect(await lastVisitOf(email)).toEqual(new Date('2027-03-01T10:00:00Z'));
  });

  await test.step('under a layer they wait until it is closed', async () => {
    await page.goto('/galaxy/opportunities/new');
    await page.waitForLoadState('networkidle');
    await atRest(page);
    expect(await starsDrawn(page)).toEqual([1]);
    expect(await lastVisitOf(email)).toEqual(new Date('2027-03-01T10:00:00Z'));
    await page.getByRole('dialog').getByRole('link', { name: 'Close' }).click();
  });

  await test.step('two fall, and at rest nothing is drawn again', async () => {
    await expect.poll(() => starsDrawn(page)).toEqual([1, 3, 2, 1]);
    await atRest(page);
    await expect.poll(() => lastVisitOf(email)).toEqual(new Date('2027-03-06T20:00:00Z'));
    // With motion, the Stars say it, and the words are only for a screen reader.
    await expect(page.getByText('2 have passed since your last visit')).toHaveCSS('clip-path', 'inset(50%)');
  });

  await test.step('not after going and coming back, nor on another device', async () => {
    await page.getByRole('navigation').getByRole('link', { name: 'Timeline' }).click();
    await expect(page.getByRole('heading', { name: 'Timeline', level: 1 })).toBeAttached();
    await page.goBack();
    await expect(page.getByRole('heading', { name: 'Galaxy', level: 1 })).toBeAttached();
    await page.waitForLoadState('networkidle');
    await atRest(page);
    expect(await starsDrawn(page)).toEqual([1, 3, 2, 1]);

    const phone = await browser.newContext({ storageState: await page.context().storageState(), viewport: { width: 360, height: 740 }, ...visitorAt('198.51.100.54') });
    const other = await phone.newPage();
    await watchStars(other);
    await other.goto('/galaxy');
    await other.waitForLoadState('networkidle');
    await atRest(other);
    expect(await starsDrawn(other)).toEqual([1]);
    await phone.close();
  });
});

test('the Black Hole says how many have passed, opens the list, and gives a Star back', async ({ page }) => {
  const email = 'roy@example.com';
  await watchStars(page);
  await start(page, email, 'Roy');
  await giveMany(email, [closing('Aurora congress', '2027-03-05', '2027-03-11'), closing('Old grant', '2027-03-04'), closing('Ahead', '2027-03-12')], before);
  await page.goto('/galaxy');
  await stopTheTurn(page);
  await atRest(page);
  const list = page.getByRole('dialog', { name: 'What has passed' });
  const hole = await holeOf(page);

  await page.mouse.move(hole.x, hole.y);
  await expect.poll(() => wordsDrawn(page)).toContain('2 have passed');
  await page.mouse.move(60, 120);
  await expect.poll(() => wordsDrawn(page)).not.toContain('2 have passed');

  await page.mouse.click(hole.x, hole.y);
  await expect(page).toHaveURL('/galaxy/passed');
  await expect(list.getByRole('listitem')).toHaveCount(2);
  await list.getByRole('button', { name: 'I applied Aurora congress' }).click();
  await expect(list.getByRole('listitem')).toHaveCount(1);
  await list.getByRole('link', { name: 'Close' }).click();
  await expect(page).toHaveURL('/galaxy');
  await atRest(page);
  await page.mouse.move(60, 120);
  await expect.poll(() => wordsDrawn(page)).toContain('Aurora congress');
  // It has come from the Black Hole to its place.
  const { x, y } = await placeOf(page, 'Aurora congress');
  expect(Math.hypot(x - hole.x, y - hole.y)).toBeGreaterThan(60);
  await page.mouse.move(hole.x, hole.y);
  await expect.poll(() => wordsDrawn(page)).toContain('1 has passed');
});

test('an Opportunity that passes while the Galaxy is open falls then, without a reload', async ({ page }) => {
  const email = 'vesto@example.com';
  await watchStars(page);
  await start(page, email, 'Vesto');
  // It closes at 15:00 in Lima, which is 21:00 in Madrid.
  await giveMany(email, [{ ...closing('Aurora grant', '2027-03-06'), applicationWindow: { opens: null, closes: { date: '2027-03-06', time: '15:00', timeZone: 'America/Lima' } } }, closing('Ahead', '2027-03-12')], before);
  const techie = await startWithOwnClock('2027-03-06T19:59:57Z');
  try {
    await page.goto(`${techie.url}/galaxy`);
    await stopTheTurn(page);
    await expect.poll(() => lastVisitOf(email)).toEqual(new Date('2027-03-06T19:59:57Z'));
    await atRest(page);
    expect(await starsDrawn(page)).toEqual([2]);
    await techie.setClock('2027-03-06T20:00:00Z');
    await expect.poll(() => starsDrawn(page), { timeout: 10_000 }).toEqual([2, 1]);
    await expect(page.getByRole('main').getByRole('listitem')).toHaveText([/^Ahead/, 'Black Hole. 1 has passed']);
    await expect.poll(() => lastVisitOf(email)).toEqual(new Date('2027-03-06T20:00:00Z'));
    await atRest(page);
    await page.reload();
    await page.waitForLoadState('networkidle');
    await atRest(page);
    expect(await starsDrawn(page)).toEqual([1]);
  } finally {
    await techie.stop();
  }
});

test('what another device has already seen fall leaves an open Galaxy too, and does not fall again', async ({ page, browser }) => {
  const email = 'edwin@example.com';
  await watchStars(page);
  await start(page, email, 'Edwin');
  await giveMany(email, [{ ...closing('Aurora grant', '2027-03-06'), applicationWindow: { opens: null, closes: { date: '2027-03-06', time: '15:00', timeZone: 'America/Lima' } } }, closing('Ahead', '2027-03-12')], before);
  const techie = await startWithOwnClock('2027-03-06T19:59:51Z');
  try {
    // Each asks when its own page says that something passes: this one in nine seconds, and the other in two.
    await page.goto(`${techie.url}/galaxy`);
    await stopTheTurn(page);
    await expect.poll(() => lastVisitOf(email)).toEqual(new Date('2027-03-06T19:59:51Z'));
    await techie.setClock('2027-03-06T19:59:58Z');
    const elsewhere = await browser.newContext({ storageState: await page.context().storageState(), viewport: { width: 360, height: 740 }, ...visitorAt('198.51.100.54') });
    const other = await elsewhere.newPage();
    await watchStars(other);
    await other.goto(`${techie.url}/galaxy`);
    await expect.poll(() => lastVisitOf(email)).toEqual(new Date('2027-03-06T19:59:58Z'));
    await techie.setClock('2027-03-06T20:00:00Z');
    await expect.poll(() => starsDrawn(other), { timeout: 10_000 }).toEqual([2, 1]);
    await expect.poll(() => lastVisitOf(email)).toEqual(new Date('2027-03-06T20:00:00Z'));
    // Nobody has told the first one yet.
    await expect(page.getByRole('main').getByRole('listitem')).toHaveText([/^Aurora grant/, /^Ahead/, 'Black Hole. Nothing has passed']);

    await expect(page.getByRole('main').getByRole('listitem')).toHaveText([/^Ahead/, 'Black Hole. 1 has passed'], { timeout: 15_000 });
    await atRest(page);
    expect(await starsDrawn(page)).toEqual([2, 1]);
    // It was not new, so it is not said again.
    await expect(page.getByText('since your last visit')).toHaveCount(0);

    await test.step('and then nothing is asked or drawn again', async () => {
      const asked: string[] = [];
      page.on('request', (request) => asked.push(request.url()));
      const times = await timesDrawn(page);
      await page.waitForTimeout(3000);
      expect(asked).toEqual([]);
      expect(await timesDrawn(page)).toBe(times);
    });

    const hole = await holeOf(page);
    await page.mouse.click(hole.x, hole.y);
    await expect(page.getByRole('dialog', { name: 'What has passed' }).getByRole('listitem')).toHaveCount(1);
    await elsewhere.close();
  } finally {
    await techie.stop();
  }
});

test.describe('on a phone, with less motion', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true, contextOptions: { reducedMotion: 'reduce' } });

  test('a line says how many have passed since the last visit, and touching the Black Hole opens the list', async ({ page }) => {
    const email = 'vera.black@example.com';
    await watchStars(page);
    await start(page, email, 'Vera Black');
    await giveMany(email, [closing('Aurora grant', '2027-03-04'), closing('Night bursary', '2027-03-05'), closing('Long ago', '2027-02-10'), closing('Ahead', '2027-03-12')], before);
    await visitedOn(email, new Date('2027-03-01T10:00:00Z'));

    await page.goto('/galaxy');
    await expect(page.getByText('2 have passed since your last visit')).toBeVisible();
    await expect.poll(() => lastVisitOf(email)).toEqual(new Date('2027-03-06T20:00:00Z'));
    await atRest(page);
    expect(await starsDrawn(page)).toEqual([1]);

    const hole = await holeOf(page);
    await page.touchscreen.tap(hole.x, hole.y);
    await expect(page.getByRole('dialog', { name: 'What has passed' }).getByRole('listitem')).toHaveCount(3);
    await page.goto('/galaxy');
    await page.waitForLoadState('networkidle');
    await expect(page.getByText('since your last visit')).toHaveCount(0);
  });
});

test('adding, and what has passed, open over the Galaxy and lead back to it', async ({ page }) => {
  await start(page, 'chandra@example.com', 'Chandra');
  const list = page.getByRole('dialog', { name: 'What has passed' });
  const details = page.getByRole('dialog', { name: 'Details' });
  const galaxy = page.getByRole('heading', { name: 'Galaxy', level: 1, includeHidden: true });
  await page.goto('/galaxy');

  await test.step('from the message of an empty one', async () => {
    await page.getByRole('main').getByRole('link', { name: 'Add' }).click();
    await expect(page).toHaveURL('/galaxy/opportunities/new');
    await expect(galaxy).toBeAttached();
    await page.getByRole('dialog').getByRole('link', { name: 'Close' }).click();
    await expect(page).toHaveURL('/galaxy');
  });

  await test.step('from the navigation, and what is added opens over it too', async () => {
    await page.getByRole('navigation').getByRole('link', { name: 'Add' }).click();
    await expect(page).toHaveURL('/galaxy/opportunities/new');
    await page.getByLabel('Title').fill('Aurora grant');
    await page.getByLabel('Closes', { exact: true }).fill('2027-03-08');
    await page.getByRole('dialog').getByRole('button', { name: 'Add', exact: true }).click();
    await expect(details.getByRole('heading', { name: 'Aurora grant' })).toBeVisible();
    await expect(page).toHaveURL(/\/galaxy\/opportunities\//);
    await details.getByRole('link', { name: 'Close' }).click();
    await expect(page).toHaveURL('/galaxy');
  });

  await test.step('the list and the details that it opens', async () => {
    await giveMany('chandra@example.com', [closing('Old grant', '2027-03-01')]);
    await page.goto('/galaxy/passed');
    await expect(galaxy).toBeAttached();
    await list.getByRole('link', { name: 'Old grant' }).click();
    await expect(page).toHaveURL(/\/galaxy\/opportunities\//);
    await expect(details.getByText('Closed on 1 Mar')).toBeVisible();
    await page.goBack();
    await list.getByRole('link', { name: 'Close' }).click();
    await expect(page).toHaveURL('/galaxy');
  });

  await test.step('from the Timeline they stay over the Timeline', async () => {
    await page.goto('/');
    await page.getByRole('navigation').getByRole('link', { name: 'Add' }).click();
    await expect(page).toHaveURL('/opportunities/new');
    await page.goto('/passed');
    await list.getByRole('link', { name: 'Close' }).click();
    await expect(page).toHaveURL('/');
  });
});
