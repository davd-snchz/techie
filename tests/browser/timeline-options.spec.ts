import { expect, test, type Locator, type Page } from '@playwright/test';
import { signUp } from './account';
import { visitorAt } from './known-proxy';
import { giveMany } from './many';

test.use({ locale: 'en-GB', timezoneId: 'Europe/Madrid', viewport: { width: 1280, height: 800 }, ...visitorAt('198.51.100.39') });

const boxOf = async (what: Locator) => (await what.boundingBox())!;
const xOf = async (what: Locator) => (await boxOf(what)).x;
const group = (page: Page, name: string) => page.getByRole('main').getByRole('group', { name });
const spikesOf = (page: Page) => page.getByRole('main').getByRole('list', { name: 'Opportunities' }).getByRole('button');
const closing = (title: string, date: string) => ({ title, applicationWindow: { opens: null, closes: { date } }, event: null });
const two = (index: number) => String(index).padStart(2, '0');

/** An account with 12 that close on Wednesday, one on Thursday, 25 in June and one next year. */
async function begin(page: Page, email: string, publicName: string) {
  await page.goto('/sign-in');
  await signUp(page, email, publicName);
  await expect(page.getByText('Nothing here yet.').first()).toBeAttached();
  await giveMany(email, [
    ...Array.from({ length: 12 }, (_, index) => closing(`Wednesday ${two(index + 1)}`, '2027-03-10')),
    closing('Thursday', '2027-03-11'),
    ...Array.from({ length: 25 }, (_, index) => closing(`June ${two(index + 1)}`, `2027-06-${two(index + 1)}`)),
    closing('Next year', '2028-03-06'),
  ]);
  await page.goto('/');
  await expect(spikesOf(page)).toHaveCount(39);
}

test('a person looks at a full week or a whole year, and chooses what to see', async ({ page }) => {
  await begin(page, 'maryam@example.com', 'Maryam');
  const main = page.getByRole('main');
  const panel = main.getByRole('region');
  const spike = (name: string) => spikesOf(page).filter({ hasText: name });
  const option = (of: string, name: string) => group(page, of).getByRole('button', { name, exact: true });

  await test.step('in days, each day has its weekday, and each spike of the same day can be pointed at', async () => {
    await expect(option('Scale', 'Weeks')).toHaveAttribute('aria-pressed', 'true');
    await option('Scale', 'Days').click();
    for (const day of ['Sun 7 Mar', 'Wed 10 Mar', 'Thu 11 Mar', 'Fri 12 Mar']) await expect(main.getByText(day, { exact: true })).toBeInViewport();
    for (let index = 1; index <= 12; index++) {
      const { x, y, width, height } = await boxOf(spike(`Wednesday ${two(index)}`));
      await page.mouse.move(x + width / 2, y + height / 2);
      await expect(panel.getByRole('heading')).toHaveText(`Wednesday ${two(index)}`);
      await page.mouse.move(600, 5);
    }
  });

  await test.step('in months a quarter of a year fits', async () => {
    await option('Scale', 'Months').click();
    await expect(spike('June 01')).toBeInViewport({ ratio: 1 });
    await expect(main.getByText('20 Mar', { exact: true })).toBeVisible();
    await expect(main.getByText('13 Mar', { exact: true })).toHaveCount(0);
  });

  await test.step('changing the scale loses neither the one selected nor the place in time', async () => {
    await option('Scale', 'Weeks').click();
    await main.getByRole('button', { name: 'further on' }).click();
    await expect(spike('June 01')).toBeInViewport({ ratio: 1 });
    const settled = async () => {
      const before = await xOf(spike('June 10'));
      await page.waitForTimeout(150);
      return (await xOf(spike('June 10'))) === before;
    };
    await expect.poll(settled).toBe(true);
    const { x, y, width, height } = await boxOf(spike('June 10'));
    await page.mouse.move(x + width / 2, y + height / 2, { steps: 2 });
    await expect(spike('June 10')).toHaveAttribute('aria-pressed', 'true');
    for (const scale of ['Days', 'Months', 'Weeks']) {
      await option('Scale', scale).click();
      await expect(option('Scale', scale)).toHaveAttribute('aria-pressed', 'true');
      if (scale !== 'Months') expect(Math.abs((await xOf(spike('June 10'))) - x)).toBeLessThanOrEqual(1);
      await expect(spike('June 10')).toBeInViewport({ ratio: 1 });
      await expect(spike('June 10')).toHaveAttribute('aria-pressed', 'true');
      await page.mouse.move(600, 5);
      await expect(panel).toContainText('June 10');
    }
  });

  await test.step('all, the next 30 or the next 8 are seen, and the line does not move', async () => {
    const before = await xOf(spike('June 10'));
    await option('How many', 'Next 30').click();
    await expect(spikesOf(page)).toHaveCount(30);
    expect(await xOf(spike('June 10'))).toBe(before);
    await expect(panel).toContainText('June 10');
    await option('How many', 'Next 8').click();
    await expect(spikesOf(page)).toHaveCount(8);
    // The one selected is not among them.
    await expect(panel).toContainText('Wednesday');
    await option('How many', 'All').click();
    await expect(spikesOf(page)).toHaveCount(39);
    expect(await xOf(spike('June 10'))).toBe(before);
  });

  await test.step('the next ones are counted among those that the filter leaves', async () => {
    for (const name of ['Thursday', 'June 03']) {
      await spike(name).focus();
      await page.keyboard.press('Enter');
      await expect(page.locator('dialog:modal')).toBeVisible();
      await page.getByRole('dialog').getByRole('button', { name: 'Applied' }).click();
      await expect(page.getByRole('status')).toContainText('Applied.');
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);
    }
    await option('How many', 'Next 8').click();
    await option('Show', 'Applied').click();
    await expect(spikesOf(page)).toHaveText([/Thursday/, /June 03/]);
  });

  await test.step('the options are remembered, and nothing jumps while the page loads; it opens in weeks', async () => {
    await option('Scale', 'Days').click();
    const wrong: string[] = [];
    page.on('console', (message) => message.type() === 'error' && wrong.push(message.text()));
    page.on('pageerror', (error) => wrong.push(error.message));
    // The server already sends what was chosen.
    const sent = await (await page.request.get('/')).text();
    expect(sent.match(/ data-id="/g)).toHaveLength(2);
    await page.reload();
    await expect(spikesOf(page)).toHaveText([/Thursday/, /June 03/]);
    await expect(option('Show', 'Applied')).toHaveAttribute('aria-pressed', 'true');
    await expect(option('How many', 'Next 8')).toHaveAttribute('aria-pressed', 'true');
    await expect(option('Scale', 'Weeks')).toHaveAttribute('aria-pressed', 'true');
    const moved = await page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          new PerformanceObserver((list) => resolve(list.getEntries().reduce((sum, entry) => sum + (entry as unknown as { value: number }).value, 0))).observe({ type: 'layout-shift', buffered: true });
          setTimeout(() => resolve(0), 500);
        }),
    );
    expect(moved).toBeLessThan(0.01);
    expect(wrong).toEqual([]);
  });

  await test.step('they are still there on the way back from another view', async () => {
    await option('Show', 'Pending').click();
    await expect(spikesOf(page)).toHaveCount(8);
    await page.getByRole('navigation').getByRole('link', { name: 'Galaxy' }).click();
    await expect(page).toHaveURL('/galaxy');
    await page.goBack();
    await expect(option('Show', 'Pending')).toHaveAttribute('aria-pressed', 'true');
    await expect(spikesOf(page)).toHaveCount(8);
  });

  await test.step('a phone has only the filter, and is not cut to the next 8', async () => {
    await page.setViewportSize({ width: 400, height: 800 });
    await expect(group(page, 'Show').getByRole('button', { name: 'Pending' })).toHaveAttribute('aria-pressed', 'true');
    await expect(group(page, 'How many')).toHaveCount(0);
    await expect(group(page, 'Scale')).toHaveCount(0);
    await expect(main.getByText('June 25', { exact: true })).toBeAttached();
    await page.setViewportSize({ width: 1280, height: 800 });
  });

  await test.step('where nothing can be kept, they work all the same', async () => {
    await page.addInitScript(() => {
      const no = () => {
        throw new DOMException('Not allowed', 'SecurityError');
      };
      Object.defineProperty(document, 'cookie', { get: no, set: no });
    });
    await page.reload();
    await option('Show', 'Applied').click();
    await expect(spikesOf(page)).toHaveCount(2);
    await option('Show', 'All').click();
    await expect(spikesOf(page)).toHaveCount(8);
  });
});

test('a spike bends in the hand, like grass, and comes back', async ({ page }) => {
  await page.addInitScript(() => {
    const ask = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (callback) => {
      (window as unknown as { frames: number }).frames = ((window as unknown as { frames?: number }).frames ?? 0) + 1;
      return ask(callback);
    };
  });
  await begin(page, 'sofia@example.com', 'Sofia');
  const main = page.getByRole('main');
  const panel = main.getByRole('region');
  const spike = (name: string) => spikesOf(page).filter({ hasText: name });
  const frames = () => page.evaluate(() => (window as unknown as { frames?: number }).frames ?? 0);
  /** How the spike is drawn, without what speaks over it. */
  const drawn = async (name: string) => main.locator(`path[data-spike="${await spike(name).getAttribute('data-id')}"]`);
  const shape = async (name: string) => (await drawn(name)).last().getAttribute('d');
  /** Its blade, at its tip. */
  const tip = async (name: string) => main.locator(`svg:has(> path[data-spike="${await spike(name).getAttribute('data-id')}"]) > [data-tip]`);

  await group(page, 'Scale').getByRole('button', { name: 'Days' }).click();
  const sunday = main.getByText('Sun 7 Mar', { exact: true });
  const place = await boxOf(sunday);
  const thursday = await boxOf(spike('Thursday'));
  /** By its tip, which selects it at once. */
  const take = async () => {
    await page.mouse.move(thursday.x + thursday.width - 14, thursday.y + 6);
    await page.mouse.down();
    await expect(panel).toContainText('Thursday');
  };
  const [x, y] = [thursday.x + thursday.width - 14, thursday.y + 6];

  await test.step('by its tip, it goes with the hand and moves its neighbours, and the line stays', async () => {
    // They were all added at the same moment, so any of them may be the one beside it.
    const wednesdays = await spikesOf(page).filter({ hasText: 'Wednesday' }).allTextContents();
    const beside = wednesdays.at(-1)!;
    const neighbour = await shape(beside);
    const far = await shape('June 01');
    await take();
    // Far enough for those at rest, which are short, to be in its way.
    await page.mouse.move(x - 160, y + 20, { steps: 6 });
    const reach = async () => (await boxOf((await drawn('Thursday')).last())).x;
    await expect.poll(reach).toBeLessThan(thursday.x - 40);
    await expect.poll(() => shape(beside)).not.toBe(neighbour);
    expect(await shape('June 01')).toBe(far);
    expect(await boxOf(sunday)).toEqual(place);
    await expect(panel).toContainText('Thursday');
    await expect(await tip('Thursday')).toHaveCSS('opacity', '0');

    // Held still, nothing runs.
    await page.waitForTimeout(700);
    const before = await frames();
    await page.waitForTimeout(300);
    expect(await frames()).toBe(before);
  });

  await test.step('on letting go all of them come back with one soft sway, and it is still selected, with nothing open', async () => {
    const straight = await shape('June 01');
    await page.evaluate((id) => {
      const path = [...document.querySelectorAll(`path[data-spike="${id}"]`)].at(-1)!;
      const seen: number[] = [];
      new MutationObserver(() => seen.push((path as SVGPathElement).getBBox().width + (path as SVGPathElement).getBBox().x)).observe(path, { attributes: true, attributeFilter: ['d'] });
      Object.assign(window, { seen });
    }, await spike('Thursday').getAttribute('data-id'));
    await page.mouse.up();
    await expect.poll(async () => (await shape('Thursday'))?.split('L').length).toBe(straight!.split('L').length);
    const seen = await page.evaluate(() => (window as unknown as { seen: number[] }).seen);
    // It goes a little beyond its place, and ends in it.
    expect(Math.max(...seen)).toBeGreaterThan(seen.at(-1)! + 1);
    await expect(spike('Thursday')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(await tip('Thursday')).toHaveCSS('opacity', '1');
    const before = await frames();
    await page.waitForTimeout(300);
    expect(await frames()).toBe(before);
  });

  await test.step('taken while it is still coming out, it bends and goes on growing at once, with no jump', async () => {
    await page.mouse.move(600, 5);
    await page.keyboard.press('Escape');
    const id = await spike('Thursday').getAttribute('data-id');
    const growing = main.locator(`path[data-spike="${id}"]`);
    const straight = (await shape('June 01'))!.split('L').length;
    await expect.poll(async () => (await boxOf(growing)).height).toBeLessThan(80);
    // Each frame of its drawing: how high it is, and whether it is bent.
    await growing.evaluate((path: SVGPathElement, straight) => {
      const drawings: { height: number; bent: boolean }[] = [];
      new MutationObserver(() => drawings.push({ height: path.getBBox().height, bent: path.getAttribute('d')!.split('L').length > straight })).observe(path, { attributes: true, attributeFilter: ['d'] });
      Object.assign(window, { drawings });
    }, straight);
    // Its tip at rest. All in one go, so that the hand moves before the spike is out, however busy the computer is.
    const { x, y, width } = await boxOf(growing);
    await growing.evaluate(
      (path, [x, y]) => {
        const world = document.elementFromPoint(x!, y!)!;
        const send = (type: string, clientX: number, buttons: number) =>
          world.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: type === 'pointermove' ? -1 : 0, buttons, clientX, clientY: y }));
        send('pointerdown', x!, 1);
        requestAnimationFrame(() => requestAnimationFrame(() => [30, 60, 90].forEach((by) => send('pointermove', x! - by, 1))));
      },
      [x + width - 2, y + 3],
    );
    const drawings = () => page.evaluate(() => (window as unknown as { drawings: { height: number; bent: boolean }[] }).drawings);
    await expect.poll(async () => (await drawings()).at(-1)!.height).toBeGreaterThan(110);
    const seen = await drawings();
    const bentAt = seen.findIndex(({ bent }) => bent);
    expect(seen[bentAt]!.height).toBeLessThan(110);
    // It goes on growing once it is bent.
    expect(Math.max(...seen.slice(bentAt).map(({ height }) => height))).toBeGreaterThan(seen[bentAt]!.height + 20);
    expect(await spike('Thursday').getAttribute('aria-pressed')).toBe('true');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await growing.evaluate((path) => path.closest('[data-drawn]')!.parentElement!.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1, pointerType: 'mouse' })));
    await expect.poll(async () => (await shape('Thursday'))!.split('L').length).toBe(straight);
    expect((await boxOf(growing)).height).toBeGreaterThan(135);
    await expect(spike('Thursday')).toHaveAttribute('aria-pressed', 'true');
  });

  await test.step('nearer the line, the hand moves the line', async () => {
    const { height } = await boxOf(spike('Thursday'));
    const low = (await boxOf(spike('Thursday'))).y + height - 12;
    await page.mouse.move(thursday.x + 14, low);
    await page.mouse.down();
    await page.mouse.move(thursday.x - 86, low, { steps: 5 });
    await page.mouse.up();
    expect(await xOf(sunday)).toBe(place.x - 100);
    await main.getByRole('button', { name: 'Back to today' }).click();
    await expect.poll(() => xOf(sunday)).toBe(place.x);
  });

  await test.step('with reduced motion it is where the hand is, and comes back at once', async () => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.mouse.move(600, 5);
    // Back at rest, where its tip was taken before.
    await page.keyboard.press('Escape');
    const straight = await shape('Thursday');
    await take();
    await page.mouse.move(x - 90, y);
    const before = await frames();
    expect(await shape('Thursday')).not.toBe(straight);
    await page.mouse.up();
    expect((await shape('Thursday'))?.split('L').length).toBe(straight!.split('L').length);
    expect(await frames()).toBe(before);
  });
});
