import { expect, test, type Page } from '@playwright/test';
import { signUp } from './account';
import { atRest, listenToCanvas, ringDrawn, stopTheTurn, wordsDrawn } from './canvas';
import { visitorAt } from './known-proxy';
import { giveMany } from './many';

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

/** Leaves the page at the Galaxy of a new account that has them. */
async function start(page: Page, email: string, publicName: string, given: Parameters<typeof giveMany>[1] = opportunities) {
  await listenToCanvas(page);
  await page.goto('/sign-in');
  await signUp(page, email, publicName);
  await expect(page.getByRole('heading', { name: 'Timeline', level: 1 })).toBeAttached();
  await giveMany(email, given);
  await page.goto('/galaxy');
  await expect(page.getByRole('heading', { name: 'Galaxy', level: 1 })).toBeAttached();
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
