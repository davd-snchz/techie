import { expect, test, type Page } from '@playwright/test';
import tokens from '../../brand/tokens.json' with { type: 'json' };
import { signUp } from './account';
import { listenToCanvas, pixelsOf, placeOf, timesDrawn, wordsDrawn } from './canvas';
import { rgb } from './colour';
import { visitorAt } from './known-proxy';
import { giveMany } from './many';

const panelByNight = rgb(tokens.color['panel-on-ink'].$value);

test.use({ locale: 'en-GB', timezoneId: 'Europe/Madrid', viewport: { width: 1280, height: 800 }, ...visitorAt('198.51.100.52') });

const red = tokens.color['edge-on-ink'].$value;

const day = (date: string) => ({ date });

const opportunities = [
  {
    title: 'Hack the North',
    category: 'hackathon' as const,
    place: 'Vigo',
    applicationWindow: { opens: null, closes: day('2027-03-10') },
    event: { starts: day('2027-04-10'), ends: day('2027-04-12') },
  },
  { title: 'Night of science', applicationWindow: null, event: { starts: day('2027-03-12'), ends: null } },
  { title: 'Job at the lab', category: 'job' as const, applicationWindow: { opens: null, closes: day('2027-03-14') }, event: null, status: 'applied' as const },
  { title: 'Aurora grant', category: 'scholarship' as const, applicationWindow: { opens: null, closes: day('2027-03-08') }, event: null },
];

/** Leaves the page at the Galaxy of a new account that has them. */
async function start(page: Page, email: string, publicName: string) {
  await listenToCanvas(page);
  await page.goto('/sign-in');
  await signUp(page, email, publicName);
  await expect(page.getByRole('heading', { name: 'Timeline', level: 1 })).toBeAttached();
  await giveMany(email, opportunities);
  await page.goto('/galaxy');
  await expect(page.getByRole('heading', { name: 'Galaxy', level: 1 })).toBeAttached();
}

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

/** Moves the mouse around a name until the Galaxy says that there is a Star under it. */
async function pointAtStarOf(page: Page, title: string) {
  const { x, y } = await placeOf(page, title);
  const canvas = page.locator('canvas');
  for (const [across, down] of [[-22, 8], [60, -26], [60, 44], [170, 8], [130, 8], [-10, -20], [-10, 40]] as const) {
    await page.mouse.move(x + across, y + down);
    await page.waitForTimeout(120);
    if (await canvas.evaluate(({ style }) => style.cursor === 'pointer')) return;
  }
  throw new Error(`There is no Star around “${title}”`);
}

/** Where nothing is: at the left of the buttons that choose how much time fits. */
const background = { x: 60, y: 120 };

test('selecting a Star shows the whole Opportunity, and letting go leaves everything as it was', async ({ page }) => {
  await start(page, 'nancy.roman@example.com', 'Nancy Roman');
  const panel = page.getByRole('region', { name: 'Hack the North' });
  const pressed = page.getByRole('group', { name: 'How much time fits' }).locator('[aria-pressed="true"]');
  const details = page.getByRole('dialog', { name: 'Details' });
  const select = async (title: string) => {
    const { x, y } = await placeOf(page, title);
    await page.mouse.click(x + 5, y);
  };
  await atRest(page);

  await test.step('with the mouse over a Star, only that one says its name, count and exact date', async () => {
    await expect(page.getByRole('region')).toHaveCount(0);
    expect(await wordsDrawn(page)).not.toContain('Fri 12 Mar 2027');
    await pointAtStarOf(page, 'Night of science');
    await expect.poll(async () => (await wordsDrawn(page)).slice(-3)).toEqual(['Night of science', 'Starts in 6 days', 'Fri 12 Mar 2027']);
    expect((await wordsDrawn(page)).filter((words) => words === 'Night of science')).toHaveLength(1);

    await page.mouse.move(background.x, background.y);
    await expect.poll(() => wordsDrawn(page)).not.toContain('Fri 12 Mar 2027');
  });

  await test.step('selecting it opens the panel and moves away until its Event fits', async () => {
    await expect(pressed).toHaveText('Week');
    expect(await wordsDrawn(page)).not.toContain('14 days');
    await select('Hack the North');
    await expect(panel).toContainText('4 days left');
    await expect(panel).toContainText('Wed 10 Mar 2027');
    await expect(panel).toContainText('Starts in 35 days · Sat 10 Apr 2027');
    await expect(panel).toContainText('Ends in 37 days · Mon 12 Apr 2027');
    await expect(panel).toContainText('Hackathon');
    await expect(panel).toContainText('Vigo');
    await expect(pressed).toHaveCount(0);
    await atRest(page);
    expect(await wordsDrawn(page)).toContain('14 days');
  });

  await test.step('at rest nothing is drawn again, and another one can still be pointed at', async () => {
    const before = await timesDrawn(page);
    await page.waitForTimeout(1000);
    expect(await timesDrawn(page)).toBe(before);
    await pointAtStarOf(page, 'Aurora grant');
    await expect.poll(() => wordsDrawn(page)).toContain('Mon 8 Mar 2027');
    await expect(panel).toBeVisible();
    await page.mouse.move(background.x, background.y);
    await atRest(page);
  });

  await test.step('its details open over the Galaxy, and closing them returns to it', async () => {
    await panel.getByRole('link', { name: 'See details' }).click();
    await expect(page).toHaveURL(/\/galaxy\/opportunities\//);
    await expect(details.getByRole('heading', { name: 'Hack the North' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL('/galaxy');
    await expect(details).toHaveCount(0);
    await expect(panel).toBeVisible();

    await panel.getByRole('link', { name: 'Hack the North' }).click();
    await expect(details).toBeVisible();
    await page.goBack();
    await expect(details).toHaveCount(0);
    await expect(panel).toBeVisible();
    await expect(pressed).toHaveCount(0);
  });

  await test.step('after a reload too', async () => {
    await panel.getByRole('link', { name: 'See details' }).click();
    await expect(details).toBeVisible();
    await page.reload();
    await expect(details).toBeVisible();
    await details.getByRole('link', { name: 'Close' }).click();
    await expect(details).toHaveCount(0);
    await expect(panel).toBeVisible();
  });

  await test.step('pressing the background lets go, and the Galaxy comes back', async () => {
    await page.mouse.click(background.x, background.y);
    await expect(page.getByRole('region')).toHaveCount(0);
    await expect(pressed).toHaveText('Week');
    await atRest(page);
    expect(await wordsDrawn(page)).not.toContain('14 days');
  });

  await test.step('if the person has changed the zoom, it stays', async () => {
    await select('Hack the North');
    await expect(pressed).toHaveCount(0);
    await page.getByRole('button', { name: 'Month' }).click();
    await expect(pressed).toHaveText('Month');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('region')).toHaveCount(0);
    await expect(pressed).toHaveText('Month');
    await page.getByRole('button', { name: 'Week' }).click();
    await atRest(page);
  });

  await test.step('the others fade: only what is selected keeps the whole red', async () => {
    const all = await pixelsOf(page, red);
    await select('Night of science');
    await expect(page.getByRole('region', { name: 'Night of science' })).toBeVisible();
    await atRest(page);
    expect(all).toBeGreaterThan(20);
    expect(await pixelsOf(page, red)).toBe(0);
  });

  await test.step('what is applied to says so, and discarding it from its details takes it away', async () => {
    await select('Job at the lab');
    const applied = page.getByRole('region', { name: 'Job at the lab' });
    await expect(applied).toContainText('Applied.');
    await applied.getByRole('link', { name: 'See details' }).click();
    await details.getByRole('button', { name: 'Discarded' }).click();
    await expect(page.getByRole('status')).toContainText('Discarded.');
    await details.getByRole('link', { name: 'Close' }).click();
    await expect(details).toHaveCount(0);
    await expect(page.getByRole('region')).toHaveCount(0);
  });
});

test.describe('on a phone, with less motion', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true, contextOptions: { reducedMotion: 'reduce' } });

  test('a touch selects, the panel is at the bottom and touching the background closes it', async ({ page }) => {
    await start(page, 'jocelyn@example.com', 'Jocelyn');
    await atRest(page);
    const panel = page.getByRole('region', { name: 'Hack the North' });
    const { x, y } = await placeOf(page, 'Hack the North');
    const before = await timesDrawn(page);
    await page.touchscreen.tap(x + 5, y);
    await expect(panel).toBeVisible();
    await atRest(page);
    // It jumps to the result.
    expect((await timesDrawn(page)) - before).toBeLessThanOrEqual(4);

    const [box, bar, zoom] = await Promise.all([panel, page.getByRole('navigation'), page.getByRole('button', { name: 'Zoom out' })].map((each) => each.boundingBox()));
    expect(box!.x).toBe(0);
    expect(box!.width).toBe(360);
    expect(Math.abs(box!.y + box!.height - bar!.y)).toBeLessThanOrEqual(1);
    expect(zoom!.y + zoom!.height).toBeLessThanOrEqual(box!.y);

    await page.touchscreen.tap(20, box!.y - 15);
    await expect(page.getByRole('region')).toHaveCount(0);
  });
});

test('the details open over the Galaxy, and what is done there stays over it', async ({ page }) => {
  await start(page, 'vera@example.com', 'Vera');
  const details = page.getByRole('dialog', { name: 'Details' });
  const galaxy = page.getByRole('heading', { name: 'Galaxy', level: 1, includeHidden: true });

  // Its address over the Timeline, and the same one over the Galaxy.
  await page.goto('/');
  await page.getByRole('link', { name: 'Aurora grant' }).first().click();
  await expect(details).toBeVisible();
  const own = new URL(page.url()).pathname;
  await expect(page.getByRole('heading', { name: 'Timeline', level: 1, includeHidden: true })).toBeAttached();

  await test.step('from its address, it is night like the Galaxy', async () => {
    await page.goto(`/galaxy${own}`);
    await expect(details.getByRole('heading', { name: 'Aurora grant' })).toBeVisible();
    await expect(galaxy).toBeAttached();
    await expect(details).toHaveCSS('background-color', panelByNight);
  });

  await test.step('editing and duplicating lead back to it', async () => {
    await details.getByRole('link', { name: 'Edit' }).click();
    await expect(page).toHaveURL(`/galaxy${own}/edit`);
    await page.getByLabel('Title').fill('Aurora bursary');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page).toHaveURL(`/galaxy${own}`);
    await expect(details.getByRole('heading', { name: 'Aurora bursary' })).toBeVisible();

    await details.getByRole('button', { name: 'More' }).click();
    await page.getByRole('link', { name: 'Duplicate' }).click();
    await expect(page).toHaveURL(`/galaxy${own}/duplicate`);
    await page.getByLabel('Title').fill('Aurora copy');
    await page.getByRole('dialog').getByRole('button', { name: 'Add', exact: true }).click();
    await expect(details.getByRole('heading', { name: 'Aurora copy' })).toBeVisible();
    await expect(page).toHaveURL(/\/galaxy\/opportunities\//);
  });

  await test.step('the preview to publish it opens over the Galaxy too', async () => {
    const copy = new URL(page.url()).pathname;
    await details.getByRole('button', { name: 'More' }).click();
    await page.getByRole('link', { name: 'Publish' }).click();
    await expect(page).toHaveURL(`${copy}/publish`);
    await expect(galaxy).toBeAttached();
    await page.getByRole('dialog').getByRole('link', { name: 'Close' }).click();
    await expect(page).toHaveURL(copy);
    await expect(details).toBeVisible();
  });

  await test.step('deleting it leads to the Galaxy, and then its address says that it does not exist', async () => {
    const copy = page.url();
    await details.getByRole('button', { name: 'More' }).click();
    await page.getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
    await expect(page).toHaveURL('/galaxy');
    await expect(page.getByRole('main').getByRole('listitem').filter({ hasText: 'Aurora' })).toHaveText([/^Aurora bursary/]);

    await page.goto(copy);
    await expect(details.getByText('This Opportunity does not exist')).toBeVisible();
    await details.getByRole('link', { name: 'Close' }).click();
    await expect(page).toHaveURL('/galaxy');
  });
});
