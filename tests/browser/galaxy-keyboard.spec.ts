import { expect, test, type Page } from '@playwright/test';
import { signUp } from './account';
import { atRest, listenToCanvas, ringDrawn, shapesDrawn, stopTheTurn, timesDrawn, wordsDrawn } from './canvas';
import { visitorAt } from './known-proxy';
import { giveMany } from './many';
import { startWithOwnClock } from './own-clock';

test.use({ locale: 'en-GB', timezoneId: 'Europe/Madrid', viewport: { width: 1280, height: 800 }, ...visitorAt('198.51.100.55') });

const day = (date: string) => ({ date });
const closing = (title: string, closes: string) => ({ title, applicationWindow: { opens: null, closes: day(closes) }, event: null });

const opportunities = [
  { ...closing('Hack the North', '2027-03-10'), event: { starts: day('2027-04-10'), ends: day('2027-04-12') } },
  { title: 'Night of science', applicationWindow: null, event: { starts: day('2027-03-12'), ends: null } },
  { ...closing('Job at the lab', '2027-03-09'), status: 'applied' as const },
  closing('Aurora grant', '2027-03-08'),
  closing('Summer school', '2027-05-10'),
  closing('Old grant', '2027-03-01'),
];

type Given = Parameters<typeof giveMany>[1];

/** Leaves the page at the Timeline of a new account. */
async function signUpWith(page: Page, email: string, publicName: string, given: Given, added?: Date) {
  await listenToCanvas(page);
  await page.goto('/sign-in');
  await signUp(page, email, publicName);
  await expect(page.getByRole('heading', { name: 'Timeline', level: 1 })).toBeAttached();
  await giveMany(email, given, added);
}

/** Leaves the page at the Galaxy of a new account that has them. */
async function start(page: Page, email: string, publicName: string, given: Given = opportunities) {
  await signUpWith(page, email, publicName, given);
  await page.goto('/galaxy');
  await expect(page.getByRole('heading', { name: 'Galaxy', level: 1 })).toBeAttached();
}

/** Every text that the browser gives a screen reader. */
async function said(page: Page): Promise<string[]> {
  const session = await page.context().newCDPSession(page);
  const { nodes } = await session.send('Accessibility.getFullAXTree');
  await session.detach();
  return nodes.filter(({ ignored, role }) => !ignored && role?.value === 'StaticText').map(({ name }) => String(name?.value));
}

/** What the browser itself tells a screen reader of the Galaxy, in order. */
async function heard(page: Page): Promise<string[]> {
  const session = await page.context().newCDPSession(page);
  const { nodes } = await session.send('Accessibility.getFullAXTree');
  await session.detach();
  const byId = new Map(nodes.map((node) => [node.nodeId, node]));
  const said: string[] = [];
  const visit = (node: (typeof nodes)[number]) => {
    const role = String(node.role?.value);
    const pressed = node.properties?.find(({ name }) => name === 'pressed')?.value.value;
    if (!node.ignored && ['button', 'heading', 'link', 'list', 'region', 'group', 'image', 'Canvas'].includes(role)) {
      said.push(`${role}: ${node.name?.value ?? ''}${pressed === 'true' ? ' (pressed)' : ''}`);
    }
    for (const child of node.childIds ?? []) if (byId.has(child)) visit(byId.get(child)!);
  };
  visit(nodes.find(({ role }) => role?.value === 'main')!);
  return said;
}

const star = (page: Page, title: string) => page.getByRole('list', { name: 'Opportunities' }).getByRole('button', { name: title });
const hole = (page: Page) => page.getByRole('button', { name: /^Black Hole/ });
const pressedPeriod = (page: Page) => page.getByRole('group', { name: 'How much time fits' }).locator('[aria-pressed="true"]');

test('for a screen reader there is a list of buttons, and the panel comes after it', async ({ page }) => {
  await start(page, 'maria.mitchell@example.com', 'Maria Mitchell');
  const buttons = [
    'button: Aurora grant. 2 days left, Mon 8 Mar 2027',
    'button: Hack the North. 4 days left, Wed 10 Mar 2027. Starts in 35 days, Sat 10 Apr 2027. Ends in 37 days, Mon 12 Apr 2027',
    'button: Night of science. Starts in 6 days, Fri 12 Mar 2027',
    'button: Summer school. 65 days left, Mon 10 May 2027',
    'button: Job at the lab. Applied. 3 days left, Tue 9 Mar 2027',
    'button: Black Hole. 1 has passed',
  ];
  const before = ['heading: Galaxy', 'group: How much time fits', 'button: Week (pressed)', 'button: Month', 'button: Year', 'list: Opportunities'];
  const after = ['button: Galaxy options', 'button: Stop the turn', 'button: Zoom in', 'button: Zoom out'];
  expect(await heard(page)).toEqual([...before, ...buttons, ...after]);

  await star(page, 'Night of science').press('Enter');
  await expect(star(page, 'Night of science')).toHaveAttribute('aria-pressed', 'true');
  expect(await heard(page)).toEqual([
    ...before,
    ...buttons.map((button) => (button.includes('Night of science') ? `${button} (pressed)` : button)),
    'region: Night of science',
    'heading: Night of science',
    'link: Night of science',
    'list: ',
    'link: See details',
    ...after,
  ]);
});

test('with a keyboard all the Stars are one stop, and the arrows go from one to the next', async ({ page }) => {
  await start(page, 'annie.cannon@example.com', 'Annie Cannon');
  await stopTheTurn(page);
  await atRest(page);
  const canvas = (await page.locator('canvas').boundingBox())!;
  const middle = { x: canvas.x + canvas.width / 2, y: canvas.y + canvas.height / 2 };

  await test.step('Tab goes into them once, and out of them once', async () => {
    await page.getByRole('button', { name: 'Year' }).focus();
    expect(await ringDrawn(page)).toBeNull();
    await page.keyboard.press('Tab');
    await expect(star(page, 'Aurora grant')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Galaxy options' })).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(star(page, 'Aurora grant')).toBeFocused();
  });

  await test.step('the focused one has a ring and its snippet, and there is only one', async () => {
    await page.keyboard.press('ArrowRight');
    await expect(star(page, 'Hack the North')).toBeFocused();
    await expect.poll(async () => (await wordsDrawn(page)).slice(-3)).toEqual(['Hack the North', '4 days left', 'Wed 10 Mar 2027']);
    expect(await wordsDrawn(page)).not.toContain('Mon 8 Mar 2027');
    const first = (await ringDrawn(page))!;
    await page.keyboard.press('ArrowDown');
    await expect(star(page, 'Night of science')).toBeFocused();
    await expect.poll(async () => (await wordsDrawn(page)).slice(-1)).toEqual(['Fri 12 Mar 2027']);
    expect(await ringDrawn(page)).not.toEqual(first);
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowLeft');
    await expect(star(page, 'Aurora grant')).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await expect(star(page, 'Aurora grant')).toBeFocused();
  });

  await test.step('End is the Black Hole, which says what has passed, and Home the first one', async () => {
    await page.keyboard.press('End');
    await expect(hole(page)).toBeFocused();
    await expect.poll(async () => (await wordsDrawn(page)).slice(-1)).toEqual(['1 has passed']);
    const ring = (await ringDrawn(page))!;
    expect(Math.hypot(ring.x - middle.x, ring.y - middle.y)).toBeLessThan(2);
    await page.keyboard.press('Home');
    await expect(star(page, 'Aurora grant')).toBeFocused();
    await expect.poll(() => wordsDrawn(page)).not.toContain('1 has passed');
  });

  await test.step('one that is off the screen is brought into sight, and leaving it brings the Galaxy back', async () => {
    await expect(pressedPeriod(page)).toHaveText('Week');
    for (let times = 0; times < 3; times++) await page.keyboard.press('ArrowRight');
    await expect(star(page, 'Summer school')).toBeFocused();
    await expect(pressedPeriod(page)).toHaveCount(0);
    await atRest(page);
    expect((await wordsDrawn(page)).slice(-3)).toEqual(['Summer school', '65 days left', 'Mon 10 May 2027']);
    const { x, y, radius } = (await ringDrawn(page))!;
    expect(x - radius).toBeGreaterThan(canvas.x);
    expect(x + radius).toBeLessThan(canvas.x + canvas.width);
    expect(y - radius).toBeGreaterThan(canvas.y);
    expect(y + radius).toBeLessThan(canvas.y + canvas.height);
    await page.keyboard.press('Tab');
    await expect(pressedPeriod(page)).toHaveText('Week');
    await atRest(page);
    expect(await ringDrawn(page)).toBeNull();
    expect(await wordsDrawn(page)).not.toContain('Mon 10 May 2027');
  });

  await test.step('Enter selects, its panel comes next, and Escape lets go and stays at its Star', async () => {
    await page.keyboard.press('Shift+Tab');
    await expect(star(page, 'Summer school')).toBeFocused();
    await page.keyboard.press('Home');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    const panel = page.getByRole('region', { name: 'Hack the North' });
    await expect(panel).toBeVisible();
    await expect(star(page, 'Hack the North')).toBeFocused();
    await expect(star(page, 'Hack the North')).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Tab');
    await expect(panel.getByRole('link', { name: 'Hack the North' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('region')).toHaveCount(0);
    await expect(star(page, 'Hack the North')).toBeFocused();
    await expect(star(page, 'Hack the North')).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(async () => (await wordsDrawn(page)).slice(-1)).toEqual(['Wed 10 Mar 2027']);
  });
});

test('the focus comes back to what opened a layer, and goes on when what had it goes away', async ({ page }) => {
  await start(page, 'williamina@example.com', 'Williamina');
  await stopTheTurn(page);
  await atRest(page);
  const details = page.getByRole('dialog', { name: 'Details' });
  const list = page.getByRole('dialog', { name: 'What has passed' });
  const seeDetails = page.getByRole('region').getByRole('link', { name: 'See details' });

  await test.step('from the details, also after editing', async () => {
    await star(page, 'Night of science').focus();
    await page.keyboard.press('Enter');
    await seeDetails.press('Enter');
    await expect(details).toBeVisible();
    // The keys are for the layer, and not for the Galaxy under it.
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('End');
    expect(await ringDrawn(page)).toBeNull();
    await page.keyboard.press('Escape');
    await expect(details).toHaveCount(0);
    await expect(seeDetails).toBeFocused();

    await seeDetails.press('Enter');
    await details.getByRole('link', { name: 'Edit' }).press('Enter');
    await page.getByLabel('Title').fill('Night of the sciences');
    await page.getByRole('button', { name: 'Save' }).press('Enter');
    await expect(details.getByRole('heading', { name: 'Night of the sciences' })).toBeVisible();
    await details.getByRole('link', { name: 'Close' }).press('Enter');
    await expect(details).toHaveCount(0);
    await expect(seeDetails).toBeFocused();
  });

  await test.step('from what has passed, with a ring only for whoever uses the keyboard', async () => {
    await hole(page).press('Enter');
    await expect(page).toHaveURL('/galaxy/passed');
    await page.keyboard.press('Escape');
    await expect(list).toHaveCount(0);
    await expect(hole(page)).toBeFocused();
    await expect.poll(() => ringDrawn(page)).not.toBeNull();

    await page.keyboard.press('Tab');
    await atRest(page);
    const panel = (await page.getByRole('region').boundingBox())!;
    const canvas = (await page.locator('canvas').boundingBox())!;
    await page.mouse.click((panel.x + panel.width + canvas.x + canvas.width) / 2, canvas.y + canvas.height / 2);
    await list.getByRole('link', { name: 'Close' }).click();
    await expect(list).toHaveCount(0);
    await expect(hole(page)).toBeFocused();
    await atRest(page);
    expect(await ringDrawn(page)).toBeNull();
  });

  await test.step('from adding, which is outside the Galaxy', async () => {
    const add = page.getByRole('navigation').getByRole('link', { name: 'Add' });
    await add.press('Enter');
    await expect(page.getByLabel('Title')).toBeVisible();
    await page.getByRole('dialog').getByRole('link', { name: 'Close' }).press('Enter');
    await expect(add).toBeFocused();
  });

  await test.step('what is discarded gives it to the one that takes its place', async () => {
    await star(page, 'Hack the North').press('Enter');
    await seeDetails.press('Enter');
    await details.getByRole('button', { name: 'Discarded' }).press('Enter');
    await expect(page.getByRole('status')).toContainText('Discarded.');
    await page.keyboard.press('Escape');
    await expect(details).toHaveCount(0);
    await expect(star(page, 'Hack the North')).toHaveCount(0);
    await expect(star(page, 'Night of the sciences')).toBeFocused();
  });

  await test.step('from its own address, it goes to its Star', async () => {
    await star(page, 'Summer school').press('Enter');
    await seeDetails.press('Enter');
    await expect(details).toBeVisible();
    await page.reload();
    await expect(details).toBeVisible();
    await details.getByRole('link', { name: 'Close' }).press('Enter');
    await expect(details).toHaveCount(0);
    await expect(star(page, 'Summer school')).toBeFocused();
  });
});

test('while the Galaxy turns, the one that is focused stays in sight and the page says nothing new', async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 390, height: 780 });
  await page.clock.install();
  await start(page, 'antonia.maury@example.com', 'Antonia Maury');
  await star(page, 'Night of science').focus();
  await expect.poll(() => ringDrawn(page)).not.toBeNull();
  const canvas = (await page.locator('canvas').boundingBox())!;
  await page.evaluate(() => {
    const watched = globalThis as typeof globalThis & { changes: number };
    watched.changes = 0;
    new MutationObserver((changes) => (watched.changes += changes.length)).observe(document.querySelector('main ol')!, { attributes: true, characterData: true, childList: true, subtree: true });
  });
  const places = new Set<number>();
  // Slowed down to a seventh, a turn takes fourteen minutes.
  for (let minute = 0; minute < 15; minute++) {
    await page.clock.runFor(60_000);
    const { x, y, radius } = (await ringDrawn(page))!;
    places.add(Math.round(x));
    expect(x - radius).toBeGreaterThan(canvas.x);
    expect(x + radius).toBeLessThan(canvas.x + canvas.width);
    expect(y - radius).toBeGreaterThan(canvas.y);
    expect(y + radius).toBeLessThan(canvas.y + canvas.height);
  }
  expect(places.size).toBeGreaterThan(8);
  await expect(star(page, 'Night of science')).toBeFocused();
  expect(await page.evaluate(() => (globalThis as typeof globalThis & { changes: number }).changes)).toBe(0);
});

test('when the one that is focused passes, the next one has the focus and it is said', async ({ page }) => {
  const email = 'cecilia.payne@example.com';
  const passesSoon = { ...closing('Aurora grant', '2027-03-06'), applicationWindow: { opens: null, closes: { date: '2027-03-06', time: '15:00', timeZone: 'America/Lima' } } };
  await signUpWith(page, email, 'Cecilia Payne', [passesSoon, closing('Ahead', '2027-03-12')], new Date('2027-02-01T10:00:00Z'));
  const techie = await startWithOwnClock('2027-03-06T19:59:57Z');
  try {
    await page.goto(`${techie.url}/galaxy`);
    await star(page, 'Aurora grant').press('Enter');
    await expect(page.getByRole('region', { name: 'Aurora grant' })).toBeVisible();
    await techie.setClock('2027-03-06T20:00:00Z');
    await expect(star(page, 'Aurora grant')).toHaveCount(0, { timeout: 10_000 });
    await expect(star(page, 'Ahead')).toBeFocused();
    await expect.poll(async () => (await wordsDrawn(page)).slice(-1)).toEqual(['Fri 12 Mar 2027']);
    await expect(page.getByRole('main').locator('[aria-live]')).toHaveText('1 has passed since your last visit');
    expect(await said(page)).toContain('1 has passed since your last visit');
  } finally {
    await techie.stop();
  }
});

test.describe('with less motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('with 200, what is chosen in the options is in the list and in the drawing, and moving jumps to the result', async ({ page }) => {
    const many = Array.from({ length: 200 }, (_, index) => closing(`Grant ${index + 1}`, `2027-${index < 60 ? '03' : '06'}-${String(8 + (index % 20)).padStart(2, '0')}`));
    await start(page, 'dorothea@example.com', 'Dorothea', many);
    const buttons = page.getByRole('list', { name: 'Opportunities' }).getByRole('button');
    await expect(buttons).toHaveCount(201);
    await buttons.first().focus();
    await page.keyboard.press('End');
    await page.keyboard.press('ArrowLeft');
    await expect(buttons.nth(199)).toBeFocused();
    await atRest(page);
    expect(await ringDrawn(page)).not.toBeNull();

    await test.step('it jumps: the focus, the selection and letting go', async () => {
      for (const key of ['Home', 'Enter', 'Escape']) {
        const before = await timesDrawn(page);
        await page.keyboard.press(key);
        await atRest(page);
        const times = (await timesDrawn(page)) - before;
        expect(times).toBeGreaterThan(0);
        expect(times).toBeLessThanOrEqual(4);
      }
    });

    await test.step('with the options open, Escape closes them and nothing else', async () => {
      await page.keyboard.press('End');
      await page.keyboard.press('ArrowLeft');
      await page.keyboard.press('Enter');
      const options = page.getByRole('button', { name: 'Galaxy options' });
      const next = page.getByRole('button', { name: 'Next 8' });
      await options.press('Enter');
      await next.press('Enter');
      await expect(buttons).toHaveCount(9);
      await expect(page.getByRole('region', { name: /^Grant/ })).toHaveCount(0);
      await expect(next).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(next).toBeHidden();
      await expect(options).toBeFocused();
      await atRest(page);
      expect(await shapesDrawn(page)).toHaveLength(8);
      await page.keyboard.press('Shift+Tab');
      await expect(buttons.nth(7)).toBeFocused();
    });

    await test.step('after a reload too', async () => {
      await page.reload();
      await expect(buttons).toHaveCount(9);
    });
  });
});

test('empty, there is no list until something has passed, and then only the Black Hole', async ({ page }) => {
  await start(page, 'vera.empty@example.com', 'Vera Empty', []);
  await expect(page.getByRole('main').getByRole('list')).toHaveCount(0);
  await giveMany('vera.empty@example.com', [closing('Old grant', '2027-03-01')]);
  await page.reload();
  await expect(page.getByRole('list', { name: 'Opportunities' }).getByRole('button')).toHaveText(['Black Hole. 1 has passed']);
  await page.getByRole('main').getByRole('link', { name: 'Add' }).press('Shift+Tab');
  await page.keyboard.press('Shift+Tab');
  await expect(hole(page)).toBeFocused();
  await expect.poll(() => wordsDrawn(page)).toEqual(['1 has passed']);
});
