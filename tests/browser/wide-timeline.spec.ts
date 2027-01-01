import { expect, test, type Locator } from '@playwright/test';
import tokens from '../../brand/tokens.json' with { type: 'json' };
import { signUp } from './account';
import { add } from './add';
import { contrast } from '../../src/rules/contrast';
import { rgb } from './colour';
import { visitorAt } from './known-proxy';

/** The one of the night, which is what the block is. */
const red = rgb(tokens.color['edge-on-ink'].$value);
/** The background of the block, and what it has under the pointer. */
const [black, lighter] = [rgb(tokens.color.ink.$value), rgb(tokens.color['panel-on-ink'].$value)];

test.use({ locale: 'en-GB', timezoneId: 'Europe/Madrid', viewport: { width: 1280, height: 800 }, ...visitorAt('198.51.100.38') });

const boxOf = async (what: Locator) => (await what.boundingBox())!;

test('a person on a wide screen reads about one spike at a time, and moves through time', async ({ page }) => {
  await page.goto('/sign-in');
  await signUp(page, 'valentina@example.com', 'Valentina');
  const main = page.getByRole('main');
  const panel = main.getByRole('region');
  const spikes = main.getByRole('list', { name: 'Opportunities' });
  const spike = (name: string) => spikes.getByRole('button', { name });
  /** In the middle of a spike, which leans to the right. */
  const middleOf = async (name: string) => {
    const { x, y, width, height } = await boxOf(spike(name));
    return [x + width / 2, y + height / 2] as const;
  };
  /** Where the block has no words. */
  const emptyPartOfTheBlock = async () => {
    const { x, y } = await boxOf(panel);
    return [x + 8, y + 8] as const;
  };
  const awayFromAll = () => page.mouse.move(600, 5);
  /** A spike as it is drawn, with no blade at its tip. */
  const drawn = async (name: string) => main.locator(`path[data-spike="${await spike(name).getAttribute('data-id')}"]`);
  const reach = async (name: string) => (await boxOf(await drawn(name))).height;
  const selected = spikes.getByRole('button', { pressed: true });
  /** For what is pointed at to be selected, if it were going to be. */
  const longEnough = () => page.waitForTimeout(200);
  const details = page.getByRole('dialog', { name: 'Details' });
  const closeDetails = async () => {
    await expect(page.locator('dialog:modal')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  };

  await add(page, 'Summer school', { Closes: '2027-05-10' }, { closesAt: '17:00', link: 'https://www.example.com/summer', category: 'Course', place: 'Turin' });
  await add(page, 'Hack the North', { Closes: '2027-03-10', Starts: '2027-04-10', Ends: '2027-04-12' });
  await add(page, 'Open data day', { Starts: '2027-03-20' });

  await test.step('the panel is about the one that speaks first, and each Opportunity is one spike, in order', async () => {
    await expect(panel).toContainText('4 days left');
    await expect(panel.getByText('4 days left')).toHaveCSS('color', red);
    await expect(panel.getByRole('heading', { name: 'Hack the North' })).toBeVisible();
    await expect(panel).toContainText('Wed 10 Mar 2027');
    await expect(spikes.getByRole('button')).toHaveText([/Hack the North.*4 days left.*Wed 10 Mar 2027/, /Open data day.*Starts in 14 days/, /Summer school.*65 days left.*17:00/]);
  });

  await test.step('the one that speaks first is out, and the others half retracted: the closer, the longer', async () => {
    expect(await reach('Hack the North')).toBeGreaterThan(135);
    const [near, far] = [await reach('Open data day'), await reach('Summer school')];
    expect(near).toBeLessThan(66);
    expect(far).toBeLessThan(near);
    expect(far).toBeGreaterThan(24);
  });

  await test.step('the view of a phone is not there, and nothing moves while the page loads', async () => {
    await page.reload();
    await expect(main.getByText('See details')).toHaveCount(1);
    await expect(main.getByRole('group', { name: 'Show' })).toHaveCount(1);
    const moved = await page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          new PerformanceObserver((list) => resolve(list.getEntries().reduce((sum, entry) => sum + (entry as unknown as { value: number }).value, 0))).observe({ type: 'layout-shift', buffered: true });
          setTimeout(() => resolve(0), 500);
        }),
    );
    expect(moved).toBeLessThan(0.01);
  });

  await test.step('it is in a black block from side to side, right under the header, with the options and the line under it on white', async () => {
    const block = await boxOf(panel);
    const header = await boxOf(page.getByRole('banner').first());
    expect(block).toMatchObject({ x: 0, y: header.height, width: 1280 });
    await expect(panel).toHaveCSS('background-color', black);
    expect((await boxOf(main.getByRole('group', { name: 'Show' }))).y).toBeGreaterThanOrEqual(block.y + block.height);
    await expect(page.locator('html')).toHaveCSS('background-color', rgb(tokens.color.white.$value));
  });

  await test.step('all of it gets a little lighter under the pointer, and nothing is underlined', async () => {
    const name = panel.getByRole('link', { name: 'Hack the North' });
    await page.mouse.move(...(await emptyPartOfTheBlock()));
    await expect(panel).toHaveCSS('background-color', lighter);
    await name.hover();
    await expect(panel).toHaveCSS('background-color', lighter);
    await expect(name).toHaveCSS('text-decoration-line', 'none');
    await awayFromAll();
    await expect(panel).toHaveCSS('background-color', black);
  });

  await test.step('Applications go up and Events go down, and never over the dates of the line', async () => {
    const date = await boxOf(main.getByText('20 Mar', { exact: true }));
    const [up, down] = [await boxOf(spike('Hack the North')), await boxOf(spike('Open data day'))];
    expect(up.y + up.height).toBeLessThanOrEqual(date.y);
    expect(down.y).toBeGreaterThanOrEqual(date.y + date.height);
  });

  await test.step('pointing at a spike selects it, and it stays so when the pointer leaves, until Escape', async () => {
    const before = await boxOf(panel);
    await expect(selected).toHaveCount(0);
    await page.mouse.move(...(await middleOf('Open data day')), { steps: 2 });
    await expect(panel).toContainText('Starts in 14 days');
    await expect(spike('Open data day')).toHaveAttribute('aria-pressed', 'true');
    expect(await boxOf(panel)).toEqual(before);
    await awayFromAll();
    await longEnough();
    await expect(panel).toContainText('Open data day');

    await page.keyboard.press('Escape');
    await expect(panel).toContainText('Hack the North');
    await expect(selected).toHaveCount(0);
  });

  await test.step('the selected spike comes out while the one before goes back in, and Escape undoes it', async () => {
    await expect.poll(() => reach('Open data day')).toBeLessThan(54);
    const id = await spike('Open data day').getAttribute('data-id');
    await page.evaluate((id) => {
      const path = document.querySelector<SVGPathElement>(`path[data-spike="${id}"]`)!;
      const heights: number[] = [];
      new MutationObserver(() => heights.push(path.getBBox().height)).observe(path, { attributes: true, attributeFilter: ['d'] });
      Object.assign(window, { heights });
    }, id);
    const rest = await reach('Open data day');
    // A little beyond its tip it can be pointed at too.
    const { x, y, width, height } = await boxOf(await drawn('Open data day'));
    await page.mouse.move(x + width, y + height + 20, { steps: 2 });
    await expect(spike('Open data day')).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => reach('Open data day')).toBeGreaterThan(135);
    await expect.poll(() => reach('Hack the North')).toBeLessThan(66);
    const heights = await page.evaluate(() => (window as unknown as { heights: number[] }).heights);
    expect(heights.some((one) => one > rest + 5 && one < 130)).toBe(true);

    await awayFromAll();
    await page.keyboard.press('Escape');
    await expect.poll(() => reach('Hack the North')).toBeGreaterThan(135);
    await expect.poll(() => reach('Open data day')).toBeCloseTo(rest, 0);
  });

  await test.step('while one is selected the others fade, still clear to see, and the urgent one still red', async () => {
    const [white, ink] = [tokens.color.white.$value, tokens.color.ink.$value];
    /** As `#0B0B0C`. */
    const colourOf = async (name: string) => {
      const channels = await (await drawn(name)).evaluate((path) => getComputedStyle(path).stroke.match(/\d+/g)!.map(Number));
      return `#${channels.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
    };
    const colours = async () => [await colourOf('Hack the North'), await colourOf('Open data day'), await colourOf('Summer school')];
    const urgent = tokens.color.edge.$value.toUpperCase();
    await expect.poll(colours).toEqual([urgent, ink, ink]);

    await page.mouse.move(...(await middleOf('Open data day')), { steps: 2 });
    await expect(spike('Open data day')).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(async () => contrast(await colourOf('Summer school'), white)).toBeLessThan(5);
    // Once they are no longer changing.
    await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0);
    const [hack, open, summer] = await colours();
    expect(open).toBe(ink);
    expect(hack).not.toBe(urgent);
    for (const faded of [hack!, summer!]) expect(contrast(faded, white)).toBeGreaterThanOrEqual(3);
    const [r, g, b] = [1, 3, 5].map((start) => Number.parseInt(hack!.slice(start, start + 2), 16));
    expect(r! - Math.max(g!, b!)).toBeGreaterThan(100);

    await awayFromAll();
    await page.keyboard.press('Escape');
    await expect.poll(colours).toEqual([urgent, ink, ink]);
  });

  await test.step('crossing the line quickly selects nothing, and neither does the line that moves under a still pointer', async () => {
    const [x, y] = await middleOf('Open data day');
    // All at once, however busy the computer is.
    await page.evaluate(
      ([x, y]) => {
        for (let at = x! - 100; at <= x! + 100; at += 5) {
          document.elementFromPoint(at, y!)!.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse', clientX: at, clientY: y }));
        }
      },
      [x, y],
    );
    await longEnough();
    await expect(selected).toHaveCount(0);

    await page.mouse.move(x - 100, y, { steps: 2 });
    await page.evaluate(
      ([x, y]) => {
        const under = document.elementFromPoint(x!, y!)!;
        const line = [...document.querySelectorAll('main *')].find((one) => one.contains(under) && getComputedStyle(one).overflowX === 'auto')!;
        line.scrollLeft = 100;
        // What browsers send then.
        under.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse', clientX: x, clientY: y }));
        line.scrollLeft = 0;
      },
      [x - 100, y],
    );
    await longEnough();
    await expect(selected).toHaveCount(0);
  });

  await test.step('a click on a spike opens its details, and it is still selected after them, whatever is under the pointer', async () => {
    await page.mouse.click(...(await middleOf('Open data day')));
    await expect(details.getByRole('heading', { name: 'Open data day' })).toBeVisible();
    await page.mouse.move(...(await middleOf('Hack the North')), { steps: 2 });
    await closeDetails();
    await longEnough();
    await expect(panel).toContainText('Open data day');
    await awayFromAll();

    // Anywhere in the block, with one single link.
    await expect(panel.getByRole('link')).toHaveCount(1);
    for (const where of ['Open data day', 'See details', 'Starts in 14 days', 'Sat 20 Mar 2027', null]) {
      const words = where && (await boxOf(panel.getByText(where, { exact: true }).first()));
      await page.mouse.click(...(words ? ([words.x + words.width / 2, words.y + words.height / 2] as const) : await emptyPartOfTheBlock()));
      await expect(details.getByRole('heading', { name: 'Open data day' })).toBeVisible();
      await closeDetails();
      await expect(panel).toContainText('Open data day');
    }
  });

  await test.step('pressing an empty part of the line changes nothing', async () => {
    const [x, y] = await middleOf('Open data day');
    await page.mouse.click(x - 120, y);
    await longEnough();
    await expect(panel).toContainText('Open data day');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(panel).toContainText('Hack the North');
  });

  await test.step('dragging moves the line, and two buttons go further on and back to today', async () => {
    const date = main.getByText('20 Mar', { exact: true });
    const { x, y } = await boxOf(date);
    const further = main.getByRole('button', { name: '1 further on' });
    const today = main.getByRole('button', { name: 'Back to today' });
    await expect(further).toBeVisible();
    await expect(today).toBeHidden();

    // It begins on a spike, and it does not open it.
    const [fromX, fromY] = await middleOf('Open data day');
    await page.mouse.move(fromX, fromY);
    await page.mouse.down();
    await page.mouse.move(fromX - 200, fromY, { steps: 5 });
    await page.mouse.up();
    expect(await boxOf(date)).toMatchObject({ x: x - 200, y });
    await longEnough();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await today.click();
    await expect(today).toBeHidden();
    await expect.poll(async () => (await boxOf(date)).x).toBe(x);
    await further.click();
    await expect(spike('Summer school')).toBeInViewport({ ratio: 1 });
    await expect(main.getByRole('button', { name: 'further on' })).toBeHidden();
    await today.click();
    await expect(today).toBeHidden();
  });

  await test.step('with only a keyboard, the spikes are one stop with arrows inside', async () => {
    await main.getByRole('button', { name: 'Months' }).focus();
    await page.keyboard.press('Tab');
    // Tab comes back to the last one that was used.
    await expect(spike('Open data day')).toBeFocused();
    await page.keyboard.press('Home');
    await expect(spike('Hack the North')).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(spike('Open data day')).toBeFocused();
    await expect(panel).toContainText('Open data day');
    await page.keyboard.press('End');
    await expect(spike('Summer school')).toBeFocused();
    await expect(spike('Summer school')).toBeInViewport({ ratio: 1 });
    await expect(panel).toContainText('65 days left');
    await expect(panel).toContainText('Course');
    await expect(panel).toContainText('Turin');
    await expect(spike('Summer school')).toHaveAttribute('aria-pressed', 'true');

    await page.keyboard.press('Enter');
    await expect(details.getByRole('heading', { name: 'Summer school' })).toBeVisible();
    await closeDetails();
    await expect(spike('Summer school')).toBeFocused();
    await expect(spike('Summer school')).toHaveAttribute('aria-pressed', 'true');
    // The mouse and the keyboard share the one selected.
    await main.getByRole('button', { name: 'Back to today' }).click();
    await expect(main.getByRole('button', { name: 'Back to today' })).toBeHidden();
    await spike('Hack the North').focus();
    await page.mouse.move(...(await middleOf('Open data day')), { steps: 2 });
    await expect(panel).toContainText('Open data day');
    await page.keyboard.press('Enter');
    await expect(details.getByRole('heading', { name: 'Open data day' })).toBeVisible();
    await closeDetails();
    await page.keyboard.press('End');
    await expect(panel).toContainText('Summer school');

    // Leaving through the options, to the block: its button and the name, which is all of it.
    for (let stop = 0; stop < 10; stop++) await page.keyboard.press('Shift+Tab');
    await expect(panel.getByRole('link', { name: 'Open website' })).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(panel.getByRole('link', { name: 'Summer school' })).toBeFocused();
    await expect(panel.getByRole('link')).toHaveCount(2);
    await expect(panel).toContainText('Summer school');
    await expect(panel.getByRole('link', { name: 'Open website' })).toHaveAttribute('href', 'https://www.example.com/summer');

    // The one that goes away with the focus gives it to the other.
    await main.getByRole('button', { name: 'Back to today' }).press('Enter');
    await expect(main.getByRole('button', { name: '1 further on' })).toBeFocused();
  });

  await test.step('the filter does not move the line, even when it leaves nothing, and lets go of the one that it leaves out', async () => {
    await expect(panel).toContainText('Summer school');
    const today = main.getByText('Sat 6 Mar 2027');
    const before = await boxOf(today);
    const block = main.locator('[data-surface="night"]');
    const blockBefore = await boxOf(block);
    await main.getByRole('button', { name: 'Applied', exact: true }).click();
    await expect(block.getByText('Nothing applied to ahead.')).toBeVisible();
    expect(await boxOf(block)).toEqual(blockBefore);
    await expect(spikes.getByRole('button')).toHaveCount(0);
    expect(await boxOf(today)).toEqual(before);
    await main.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'All' }).click();
    await expect(spikes.getByRole('button')).toHaveCount(3);
    await expect(panel).toContainText('Hack the North');
    await expect(selected).toHaveCount(0);
  });

  await test.step('the website button does only its own job', async () => {
    await page.route('https://www.example.com/**', (route) => route.fulfill({ contentType: 'text/html', body: 'Its own website' }));
    await spike('Summer school').focus();
    await panel.getByRole('link', { name: 'Open website' }).hover();
    await expect(panel).toHaveCSS('background-color', black);
    await panel.getByRole('link', { name: 'Open website' }).click();
    await expect(page).toHaveURL('https://www.example.com/summer');
    await page.goBack();
    await expect(panel).toContainText('Hack the North');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  await test.step('what has passed is one quiet link away, once something has', async () => {
    const passed = main.getByRole('link', { name: 'What has passed' });
    await expect(passed).toHaveCount(0);
    await add(page, 'Spring course', { Closes: '2027-03-01' });
    await expect(spikes.getByRole('button')).toHaveCount(3);
    await passed.click();
    await expect(page.getByRole('dialog')).toContainText('Spring course');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  await test.step('a long title and a long place change neither the size of the panel nor what is around them', async () => {
    const long = 'International Autumn School on Autonomous Robotics, Energy Systems and Responsible Artificial Intelligence for Students';
    await add(page, long, { Closes: '2027-03-07' }, { closesAt: '17:00', link: 'https://www.example.com/long', category: 'Course', place: 'The Main Building of the Polytechnic University, third floor, room 3.14, Barcelona' });
    await page.keyboard.press('Escape');
    await expect(panel).toContainText('Closes tomorrow');
    for (const width of [641, 1100, 1280]) {
      await page.setViewportSize({ width, height: 1000 });
      const whole = await boxOf(panel);
      const website = await boxOf(panel.getByRole('link', { name: 'Open website' }));
      for (const words of [panel.getByRole('heading'), panel.getByText('Sun 7 Mar 2027'), panel.getByText('The Main Building')]) {
        const box = await boxOf(words);
        expect(box.x + box.width).toBeLessThanOrEqual(website.x);
        expect(box.y + box.height).toBeLessThanOrEqual(whole.y + whole.height);
      }
      await spike('Open data day').focus();
      await expect(panel).toContainText('Open data day');
      expect(await boxOf(panel)).toEqual(whole);
      await spike('Open data day').blur();
      await page.keyboard.press('Escape');
    }
  });

  await test.step('with reduced motion nothing grows, and the line jumps to its place', async () => {
    const date = main.getByText('20 Mar', { exact: true });
    const today = main.getByRole('button', { name: 'Back to today' });
    await today.click();
    await expect(today).toBeHidden();
    const { x } = await boxOf(date);
    const moving = () => page.evaluate(() => document.getAnimations().length);
    await spike('Summer school').focus();
    expect(await moving()).toBeGreaterThan(0);
    // What was already moving ends as it began.
    await expect.poll(moving).toBe(0);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await spike('Open data day').focus();
    await expect(panel).toContainText('Open data day');
    expect(await moving()).toBe(0);
    expect(await reach('Open data day')).toBeGreaterThan(135);
    expect(await reach('Summer school')).toBeLessThan(66);
    await spike('Summer school').focus();
    await today.click();
    expect((await boxOf(date)).x).toBe(x);
  });

  await test.step('what the block says changes with a fade, and at once with reduced motion', async () => {
    const block = main.locator('[data-surface="night"]');
    /** How many things begin to move in the block when another one speaks. */
    const fades = async (name: string) => {
      const count = await block.evaluateHandle((element) => {
        const seen = { count: 0 };
        element.addEventListener('animationstart', () => seen.count++);
        return seen;
      });
      await spike(name).focus();
      await expect(panel).toContainText(name);
      await page.waitForTimeout(100);
      return count.evaluate((seen) => seen.count);
    };
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    expect(await fades('Open data day')).toBeGreaterThan(0);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await fades('Summer school')).toBe(0);
  });

  await test.step('a narrow window turns it into the Timeline of a phone', async () => {
    await page.setViewportSize({ width: 400, height: 800 });
    await expect(main.getByRole('heading', { name: 'This week' })).toBeVisible();
    await expect(spikes).toHaveCount(0);
    expect(await boxOf(panel)).toMatchObject({ x: 0, y: 56, width: 400 });
  });
});

test.describe('with a finger on a wide screen', () => {
  test.use({ viewport: { width: 1024, height: 800 }, hasTouch: true, isMobile: true, ...visitorAt('198.51.100.83') });

  test('the first touch selects a spike, and touching the selected one opens its details', async ({ page }) => {
    await page.goto('/sign-in');
    await signUp(page, 'nadia@example.com', 'Nadia');
    await add(page, 'Hack the North', { Closes: '2027-03-10' });
    await add(page, 'Open data day', { Starts: '2027-03-20' });
    const panel = page.getByRole('main').getByRole('region');
    const touch = async (name: string) => {
      const { x, y, width, height } = await boxOf(page.getByRole('main').getByRole('button', { name }));
      await page.touchscreen.tap(x + width / 2, y + height / 2);
    };
    // The one that speaks first is not selected either.
    for (const name of ['Open data day', 'Hack the North']) {
      await touch(name);
      await expect(page.getByRole('main').getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true');
      await expect(panel).toContainText(name);
      await page.waitForTimeout(200);
      await expect(page.getByRole('dialog')).toHaveCount(0);
    }
    await touch('Hack the North');
    await expect(page.getByRole('dialog', { name: 'Details' }).getByRole('heading', { name: 'Hack the North' })).toBeVisible();
  });
});

test.describe('with the wheel', () => {
  test.use({ viewport: { width: 1280, height: 600 }, ...visitorAt('198.51.100.85') });

  test('it moves the line through time, and at its ends the page', async ({ page }) => {
    await page.goto('/sign-in');
    await signUp(page, 'marina@example.com', 'Marina');
    await add(page, 'Hack the North', { Closes: '2027-03-10' });
    await add(page, 'Open data day', { Starts: '2027-03-20' });
    await add(page, 'Summer school', { Closes: '2027-04-22' });
    const main = page.getByRole('main');
    const spikes = main.getByRole('list', { name: 'Opportunities' });
    const spike = (name: string) => spikes.getByRole('button', { name });
    const today = main.getByText('Sat 6 Mar 2027');
    const scrolled = () => page.evaluate(() => window.scrollY);
    /** Turns the wheel, and says how far the line and the page have gone once they are still. */
    const turn = async (down: number, across = 0) => {
      const [line, view] = [(await boxOf(today)).x, await scrolled()];
      await page.mouse.wheel(across, down);
      await page.waitForTimeout(700);
      return { line: Math.round(line - (await boxOf(today)).x), page: (await scrolled()) - view };
    };
    /** Everywhere the line is seen in the next second. */
    const placesOfTheLine = () =>
      page.evaluate(() => {
        const line = [...document.querySelectorAll('main *')].find((one) => getComputedStyle(one).overflowX === 'auto' && one.scrollWidth > one.clientWidth)!;
        return new Promise<number[]>((resolve) => {
          const seen = new Set<number>();
          line.addEventListener('scroll', () => seen.add(line.scrollLeft));
          setTimeout(() => resolve([...seen]), 1000);
        });
      });
    const overTheLine = async () => {
      const { x, y, height } = await boxOf(spike('Hack the North'));
      await page.mouse.move(x + 100, y + height / 2, { steps: 2 });
    };
    await overTheLine();

    await test.step('at today, turning it towards the past is for the page', async () => {
      await page.evaluate(() => window.scrollTo(0, 40));
      expect(await turn(-30)).toEqual({ line: 0, page: -30 });
    });

    await test.step('over the line it goes through time, not all at once, and the page stays', async () => {
      const { x } = await boxOf(today);
      const places = placesOfTheLine();
      expect(await turn(100)).toEqual({ line: 100, page: 0 });
      expect((await places).length).toBeGreaterThan(3);
      expect(await turn(-60)).toEqual({ line: -60, page: 0 });
      expect((await boxOf(today)).x).toBe(x - 40);
    });

    await test.step('what comes under the still pointer is not selected', async () => {
      const first = await boxOf(spike('Hack the North'));
      const pointer = first.x + first.width / 2 - 90;
      await page.mouse.move(pointer, first.y + first.height / 2, { steps: 2 });
      expect(await turn(90)).toEqual({ line: 90, page: 0 });
      const { x, width } = await boxOf(spike('Hack the North'));
      expect(x + width / 2).toBeCloseTo(pointer);
      await expect(spikes.getByRole('button', { pressed: true })).toHaveCount(0);
      expect(await turn(-90)).toEqual({ line: -90, page: 0 });
    });

    await test.step('a gesture that is already sideways is still for the line', async () => {
      expect(await turn(0, 50)).toEqual({ line: 50, page: 0 });
      expect(await turn(0, -50)).toEqual({ line: -50, page: 0 });
    });

    await test.step('the push that reaches the end does not go on with the page, and a new one does', async () => {
      const before = await scrolled();
      // One after another with no pause, however busy the computer is.
      await Promise.all(Array.from({ length: 12 }, () => page.mouse.wheel(0, 200)));
      await expect(main.getByRole('button', { name: 'further on' })).toBeHidden();
      await page.waitForTimeout(300);
      expect(await scrolled()).toBe(before);
      await page.mouse.wheel(0, 100);
      await expect.poll(scrolled).toBe(before + 100);
    });

    await test.step('back to today wins over the wheel', async () => {
      await page.evaluate(() => window.scrollTo(0, 0));
      await overTheLine();
      await turn(-200);
      await page.mouse.wheel(0, -100);
      await main.getByRole('button', { name: 'Back to today' }).press('Enter');
      await expect(main.getByRole('button', { name: 'Back to today' })).toBeHidden();
    });

    await test.step('outside the line it moves the page', async () => {
      await page.evaluate(() => window.scrollTo(0, 0));
      const { x, y } = await boxOf(main.getByRole('region'));
      await page.mouse.move(x + 20, y + 20);
      expect(await turn(60)).toEqual({ line: 0, page: 60 });
    });

    await test.step('with reduced motion the line is there at once', async () => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.evaluate(() => window.scrollTo(0, 0));
      await overTheLine();
      const places = placesOfTheLine();
      expect(await turn(100)).toEqual({ line: 100, page: 0 });
      expect(await places).toEqual([100]);
    });
  });
});

test.describe('with a mouse that takes its time', () => {
  test.use(visitorAt('198.51.100.88'));

  test('the way up to the block crosses other spikes and does not select them, unless it stops', async ({ page }) => {
    await page.goto('/sign-in');
    await signUp(page, 'beatriz@example.com', 'Beatriz');
    await add(page, 'Hack the North', { Closes: '2027-03-10' });
    await add(page, 'Open data day', { Starts: '2027-03-20' });
    // Right above the one before.
    await add(page, 'Summer school', { Closes: '2027-03-20' });
    const main = page.getByRole('main');
    const panel = main.getByRole('region');
    const spike = (name: string) => main.getByRole('list', { name: 'Opportunities' }).getByRole('button', { name });
    const selected = main.getByRole('list', { name: 'Opportunities' }).getByRole('button', { pressed: true });
    const middleOf = async (name: string) => {
      const { x, y, width, height } = await boxOf(spike(name));
      return { x: x + width / 2, y: y + height / 2 };
    };
    type Place = Awaited<ReturnType<typeof middleOf>>;
    /**
     * Two pixels at a time, with a pause after each, and a hand that trembles. The page itself does it, so that a busy
     * computer does not make a pause look like a stop.
     */
    const goSlowly = (from: Place, to: Place) =>
      page.evaluate(
        async ([from, to]) => {
          const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 2);
          for (let step = 0; step <= steps; step++) {
            const tremble = step % 2;
            const [clientX, clientY] = [from.x + ((to.x - from.x) * step) / steps + tremble, from.y + ((to.y - from.y) * step) / steps];
            document.elementFromPoint(clientX, clientY)!.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse', clientX, clientY }));
            await new Promise((resolve) => setTimeout(resolve, 15));
          }
        },
        [from, to] as const,
      );
    const selectTheEvent = async () => {
      const { x, y } = await middleOf('Open data day');
      await page.mouse.move(x, y + 5);
      await page.mouse.move(x, y, { steps: 2 });
      await expect(spike('Open data day')).toHaveAttribute('aria-pressed', 'true');
      return { x, y };
    };
    const longEnough = () => page.waitForTimeout(300);

    await test.step('going up slowly keeps the one selected, all the way to the block', async () => {
      const from = await selectTheEvent();
      const block = await boxOf(panel);
      const to = { x: from.x, y: block.y + block.height - 8 };
      await goSlowly(from, to);
      await page.mouse.move(to.x, to.y);
      await longEnough();
      await expect(spike('Open data day')).toHaveAttribute('aria-pressed', 'true');
      await expect(panel).toContainText('Open data day');
      await expect(panel).toHaveCSS('background-color', lighter);
    });

    await test.step('stopping on a spike on the way selects it', async () => {
      const from = await selectTheEvent();
      await goSlowly(from, { x: from.x, y: (await middleOf('Summer school')).y });
      await expect(spike('Summer school')).toHaveAttribute('aria-pressed', 'true');
      await expect(panel).toContainText('Summer school');
    });

    await test.step('going sideways slowly selects what it crosses, with no need to stop', async () => {
      await selectTheEvent();
      const { x, y } = await middleOf('Summer school');
      await goSlowly({ x: x - 60, y }, { x: x + 60, y });
      await expect(spike('Summer school')).toHaveAttribute('aria-pressed', 'true');
    });

    await test.step('with nothing selected, going up slowly selects what it crosses', async () => {
      const { x, y } = await middleOf('Summer school');
      await page.mouse.move(600, 5);
      await page.keyboard.press('Escape');
      await expect(selected).toHaveCount(0);
      // From the dates of the line, where there is no spike.
      await goSlowly({ x, y: y + 60 }, { x, y: y - 120 });
      await expect(spike('Summer school')).toHaveAttribute('aria-pressed', 'true');
    });
  });
});
