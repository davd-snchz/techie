import { expect, test, type Page } from '@playwright/test';
import tokens from '../../brand/tokens.json' with { type: 'json' };
import { signUp } from './account';
import { atRest, listenToCanvas, pixelsOf, placeOf, shapesDrawn, stopTheTurn, timesDrawn, wordsDrawn } from './canvas';
import { visitorAt } from './known-proxy';
import { giveMany } from './many';

test.use({ locale: 'en-GB', timezoneId: 'Europe/Madrid', viewport: { width: 1280, height: 800 }, ...visitorAt('198.51.100.53') });

type Spot = { x: number; y: number };

const closing = (title: string, date: string, category: 'scholarship' | 'job' | 'hackathon' | 'talk' = 'scholarship') => ({
  title,
  category,
  applicationWindow: { opens: null, closes: { date } },
  event: null,
});

/** Leaves the page at the Galaxy of a new account that has them. */
async function start(page: Page, email: string, publicName: string, opportunities: Parameters<typeof giveMany>[1]) {
  await listenToCanvas(page);
  await page.goto('/sign-in');
  await signUp(page, email, publicName);
  await expect(page.getByRole('heading', { name: 'Timeline', level: 1 })).toBeAttached();
  await giveMany(email, opportunities);
  await page.goto('/galaxy');
  await expect(page.getByRole('heading', { name: 'Galaxy', level: 1 })).toBeAttached();
  await expect.poll(() => timesDrawn(page)).toBeGreaterThan(0);
}

/** The only Star. */
const star = async (page: Page): Promise<Spot> => (await shapesDrawn(page)).at(-1)!;
const apart = (one: Spot, other: Spot) => Math.hypot(one.x - other.x, one.y - other.y);
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const pressed = (page: Page) => page.getByRole('group', { name: 'How much time fits' }).locator('[aria-pressed="true"]');

test('it turns by itself once every two minutes, slower while someone looks at a Star, until it is stopped', async ({ page }) => {
  test.slow();
  await page.clock.install();
  await start(page, 'henrietta.swan@example.com', 'Henrietta Swan', [closing('Aurora grant', '2027-03-12')]);
  await page.clock.pauseAt(new Date(Date.now() + 60_000));
  const middle = await page.locator('canvas').evaluate((canvas) => {
    const { left, top, width, height } = canvas.getBoundingClientRect();
    return { x: left + width / 2, y: top + height / 2 };
  });
  /** Lets some seconds go by, and says how far the Star has gone. */
  const after = async (seconds: number) => {
    const before = await star(page);
    await page.clock.runFor(seconds * 1000);
    return apart(before, await star(page));
  };

  await test.step('in one minute it is on the other side, and in two it is back', async () => {
    await page.clock.runFor(5000);
    const from = await star(page);
    await page.clock.runFor(60_000);
    const half = await star(page);
    expect(Math.sign(half.x - middle.x)).toBe(-Math.sign(from.x - middle.x));
    await page.clock.runFor(60_000);
    expect(apart(from, await star(page))).toBeLessThan(6);
  });

  await test.step('it slows down to a seventh with a Star under the pointer or selected', async () => {
    // From the same place each time, a whole turn later.
    const usual = await after(4);
    await page.clock.runFor(116_000);
    const { x, y } = await star(page);
    await page.mouse.move(x, y);
    await page.clock.runFor(3000);
    const slow = await after(4);
    expect(usual / slow).toBeGreaterThan(5);
    expect(usual / slow).toBeLessThan(9);
    expect(await wordsDrawn(page)).toContain('Fri 12 Mar 2027');

    await page.mouse.down();
    await page.mouse.up();
    await page.mouse.move(20, 200);
    await expect(page.getByRole('region', { name: 'Aurora grant' })).toBeVisible();
    await page.clock.runFor(3000);
    expect(usual / (await after(4))).toBeGreaterThan(5);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('region')).toHaveCount(0);
    await page.clock.runFor(3000);
    expect(usual / (await after(4))).toBeLessThan(2.5);
  });

  await test.step('under a pointer that is still, a Star comes and goes', async () => {
    const { x, y } = await star(page);
    await page.clock.runFor(8000);
    await page.mouse.move(x, y);
    await page.clock.runFor(1000);
    expect(await wordsDrawn(page)).not.toContain('Fri 12 Mar 2027');
    const speaks = async () => (await wordsDrawn(page)).includes('Fri 12 Mar 2027');
    /** In less than a turn. */
    const until = async (wanted: boolean) => {
      for (let seconds = 0; seconds < 120 && (await speaks()) !== wanted; seconds += 2) await page.clock.runFor(2000);
      expect(await speaks()).toBe(wanted);
    };
    await until(true);
    await until(false);
    await page.mouse.move(20, 200);
  });

  await test.step('in a hidden tab nothing runs', async () => {
    const show = (visibility: string) =>
      page.evaluate((state) => {
        Object.defineProperty(document, 'visibilityState', { configurable: true, value: state });
        document.dispatchEvent(new Event('visibilitychange'));
      }, visibility);
    await show('hidden');
    const before = await timesDrawn(page);
    await page.clock.runFor(2000);
    expect(await timesDrawn(page)).toBe(before);
    await show('visible');
    await page.clock.runFor(1000);
    expect(await timesDrawn(page)).toBeGreaterThan(before + 30);
  });

  await test.step('a button stops it, nothing is drawn any more, and the browser remembers it', async () => {
    await button(page, 'Stop the turn').click();
    await page.clock.runFor(4000);
    const before = await timesDrawn(page);
    expect(await after(2)).toBe(0);
    expect(await timesDrawn(page)).toBe(before);

    expect(await (await page.request.get('/galaxy')).text()).toContain('aria-label="Turn again"');
    await page.reload();
    await expect(button(page, 'Turn again')).toBeVisible();
    await expect.poll(async () => (await shapesDrawn(page)).length).toBeGreaterThan(0);
    await page.clock.runFor(3000);
    expect(await after(4)).toBe(0);
    await button(page, 'Turn again').click();
    await page.clock.runFor(2000);
    expect(await after(4)).toBeGreaterThan(20);
  });
});

test('while it turns, every date of the one that is selected stays in sight', async ({ page }) => {
  test.slow();
  await page.clock.install();
  const event = { starts: { date: '2027-04-10' }, ends: null };
  await start(page, 'jocelyn.b@example.com', 'Jocelyn B', [{ ...closing('Aurora grant', '2027-03-12'), event }]);
  await page.clock.pauseAt(new Date(Date.now() + 60_000));
  const { x, y } = await star(page);
  await page.mouse.click(x, y);
  const panel = page.getByRole('region', { name: 'Aurora grant' });
  await expect(panel).toBeVisible();
  await page.clock.runFor(3000);
  const box = (await panel.boundingBox())!;
  const [first, turned] = [await star(page), []] as [Spot, Spot[]];
  // Two thirds of a turn at a seventh of its speed.
  for (let half = 0; half < 18; half++) {
    await page.clock.runFor(30_000);
    const stars = await shapesDrawn(page);
    turned.push(stars.at(-1)!);
    for (const spot of stars.slice(-2)) {
      expect(spot.x > 0 && spot.x < 1280 && spot.y > 60 && spot.y < 800).toBe(true);
      expect(spot.x > box.x && spot.x < box.x + box.width && spot.y > box.y && spot.y < box.y + box.height).toBe(false);
    }
  }
  expect(Math.max(...turned.map((spot) => apart(spot, first)))).toBeGreaterThan(200);
});

/** Two on the same Arm that are close, and one far from both. */
const three = [closing('Aurora grant', '2027-03-11'), closing('Comet course', '2027-03-12'), closing('Lab job', '2027-03-09', 'job')];

test('with a mouse the background turns the Galaxy, and a Star is pulled on its thread', async ({ page }) => {
  await start(page, 'williamina.p@example.com', 'Williamina P', three);
  await stopTheTurn(page);
  await atRest(page);
  const canvas = page.locator('canvas');
  const cursor = () => canvas.evaluate(({ style }) => style.cursor);
  const noneSelected = () => expect(page.getByRole('region')).toHaveCount(0);

  /** From the last drawing, at rest. The names say which is which: the words are next to their Star. */
  const starOf = async (title: string): Promise<Spot> => {
    const words = await placeOf(page, title);
    return (await shapesDrawn(page)).toSorted((one, other) => apart(one, words) - apart(other, words))[0]!;
  };

  await test.step('dragging the background turns it and changes its slant, and selects nothing', async () => {
    const before = await shapesDrawn(page);
    const names = await wordsDrawn(page);
    await page.mouse.move(100, 600);
    expect(await cursor()).toBe('grab');
    await page.mouse.down();
    await page.mouse.move(300, 600, { steps: 5 });
    expect(await cursor()).toBe('grabbing');
    await atRest(page);
    const turned = await shapesDrawn(page);
    expect(apart(before[0]!, turned[0]!)).toBeGreaterThan(40);
    // From higher, the disc is taller.
    const height = (spots: Spot[]) => Math.max(...spots.map(({ y }) => y)) - Math.min(...spots.map(({ y }) => y));
    await page.mouse.move(300, 760, { steps: 5 });
    await atRest(page);
    const higher = await shapesDrawn(page);
    expect(height(higher)).toBeGreaterThan(height(turned) * 1.2);
    await page.mouse.up();
    await atRest(page);
    expect(await shapesDrawn(page)).toEqual(higher);
    expect((await wordsDrawn(page)).slice().sort()).toEqual(names.slice().sort());
    await noneSelected();
  });

  await test.step('changing the size of the window keeps the slant', async () => {
    const before = await shapesDrawn(page);
    await page.setViewportSize({ width: 1240, height: 800 });
    await page.setViewportSize({ width: 1280, height: 800 });
    await atRest(page);
    expect(await shapesDrawn(page)).toEqual(before);
  });

  await test.step('a Star that is pulled goes with the hand, as far as its thread, and pushes the others', async () => {
    const before = await shapesDrawn(page);
    const [held, other] = [await starOf('Aurora grant'), await starOf('Comet course')];
    await page.mouse.move(held.x, held.y);
    await expect.poll(cursor).toBe('pointer');
    await page.mouse.down();
    await page.mouse.move(other.x, other.y, { steps: 12 });
    // The mark in its place, and a Star that is no longer in its own.
    await expect.poll(async () => (await shapesDrawn(page)).length).toBeGreaterThan(3);
    await expect.poll(async () => Math.min(...(await shapesDrawn(page)).map((spot) => apart(spot, other)))).toBeLessThan(8);
    await expect.poll(async () => (await shapesDrawn(page)).filter((spot) => before.every((place) => apart(place, spot) > 6)).length).toBeGreaterThan(0);
    expect(await cursor()).toBe('grabbing');
    // It speaks meanwhile, with the same date as always.
    expect(await wordsDrawn(page)).toContain('Thu 11 Mar 2027');

    // Out of the canvas, over the header.
    await page.mouse.move(640, 10, { steps: 5 });
    await page.waitForTimeout(500);
    const furthest = Math.max(...(await shapesDrawn(page)).map((spot) => Math.min(...before.map((place) => apart(place, spot)))));
    expect(furthest).toBeLessThan(200);

    await page.mouse.up();
    await atRest(page);
    const after = await shapesDrawn(page);
    expect(after).toHaveLength(3);
    for (const [index, spot] of after.entries()) expect(apart(spot, before[index]!)).toBeLessThan(0.01);
    await noneSelected();
  });

  await test.step('a hand that hardly moves selects, and does not pull', async () => {
    const { x, y } = await starOf('Lab job');
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 3, y + 2);
    await page.mouse.up();
    await expect(page.getByRole('region', { name: 'Lab job' })).toBeVisible();
    await page.keyboard.press('Escape');
    await noneSelected();
  });

  await test.step('while the Galaxy turns too', async () => {
    await button(page, 'Turn again').click();
    const { x, y } = await starOf('Lab job');
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 90, y, { steps: 6 });
    await page.waitForTimeout(400);
    await expect.poll(async () => Math.min(...(await shapesDrawn(page)).map((spot) => apart(spot, { x: x + 90, y })))).toBeLessThan(12);
    await page.mouse.up();
    await expect.poll(async () => (await shapesDrawn(page)).length).toBe(3);
    await noneSelected();
    await stopTheTurn(page);
  });
});

test('its options are seen at once, and the browser remembers them', async ({ page }) => {
  const line = tokens.color['line-on-ink'].$value;
  await start(page, 'antonia.maury@example.com', 'Antonia Maury', Array.from({ length: 35 }, (_, index) => closing(`Grant ${index + 1}`, `2027-03-${String(8 + (index % 7)).padStart(2, '0')}`, (['scholarship', 'job', 'hackathon', 'talk'] as const)[index % 4])));
  await stopTheTurn(page);
  await atRest(page);
  const options = page.getByRole('region', { name: 'Galaxy options' });
  const option = (group: string, name: string) => options.getByRole('group', { name: group }).getByRole('button', { name, exact: true });
  const chosen = () => options.locator('[aria-pressed="true"]').allTextContents();
  expect(await shapesDrawn(page)).toHaveLength(35);
  expect(await pixelsOf(page, line)).toBeGreaterThan(100);

  await button(page, 'Galaxy options').click();
  expect(await chosen()).toEqual(['All', '2', 'With lines']);
  await option('How many', 'Next 8').click();
  await expect.poll(async () => (await shapesDrawn(page)).length).toBe(8);
  await option('How many', 'Next 30').click();
  await expect.poll(async () => (await shapesDrawn(page)).length).toBe(30);
  await option('Lines', 'Without lines').click();
  await expect.poll(() => pixelsOf(page, line)).toBe(0);
  await option('Minutes per turn', '10').click();
  await page.keyboard.press('Escape');
  await expect(options).toHaveCount(0);

  await page.reload();
  await expect.poll(async () => (await shapesDrawn(page)).length).toBe(30);
  expect(await pixelsOf(page, line)).toBe(0);
  await expect(button(page, 'Turn again')).toBeVisible();
  await button(page, 'Galaxy options').click();
  expect(await chosen()).toEqual(['Next 30', '10', 'Without lines']);

  await test.step('Escape closes them and does not let go of what is selected', async () => {
    await page.keyboard.press('Escape');
    const { x, y } = (await shapesDrawn(page))[0]!;
    await page.mouse.click(x, y);
    const panel = page.getByRole('region', { name: 'Grant' });
    await expect(panel).toBeVisible();
    await button(page, 'Galaxy options').click();
    await expect(options).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(options).toHaveCount(0);
    await expect(panel).toBeVisible();
  });

  await test.step('where nothing can be kept, they work all the same', async () => {
    await page.addInitScript(() => {
      const no = () => {
        throw new DOMException('Not allowed', 'SecurityError');
      };
      Object.defineProperty(document, 'cookie', { get: no, set: no });
    });
    await page.reload();
    await button(page, 'Galaxy options').click();
    await option('How many', 'Next 8').click();
    await expect.poll(async () => (await shapesDrawn(page)).length).toBe(8);
  });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });

  test('one finger turns, two zoom, a touch selects and no Star is pulled', async ({ page }) => {
    await start(page, 'annie.jump@example.com', 'Annie Jump', three);
    await stopTheTurn(page);
    await atRest(page);
    const client = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...fingers: Spot[]) =>
      client.send('Input.dispatchTouchEvent', { type, touchPoints: fingers.map((finger, id) => ({ ...finger, id })) });
    const { x, y } = (await shapesDrawn(page))[0]!;

    await test.step('one finger, also from a Star, turns all of it', async () => {
      const before = await shapesDrawn(page);
      await touch('touchStart', { x, y });
      for (let moved = 15; moved <= 90; moved += 15) await touch('touchMove', { x: x + moved, y });
      await atRest(page);
      const after = await shapesDrawn(page);
      expect(after).toHaveLength(3);
      for (const [index, spot] of after.entries()) expect(apart(spot, before[index]!)).toBeGreaterThan(5);
      await touch('touchEnd');
      await expect(page.getByRole('region')).toHaveCount(0);
      await expect(pressed(page)).toHaveText('Week');
    });

    await test.step('two fingers zoom without turning, and the one that is left does nothing', async () => {
      const angles = async () => {
        const middle = await page.locator('canvas').evaluate((canvas) => {
          const { left, top, width, height } = canvas.getBoundingClientRect();
          return { x: left + width / 2, y: top + height / 2 };
        });
        return Math.min(...(await shapesDrawn(page)).map((spot) => apart(spot, middle)));
      };
      const before = await angles();
      await touch('touchStart', { x: 30, y: 400 });
      await touch('touchStart', { x: 30, y: 400 }, { x: 330, y: 400 });
      await touch('touchMove', { x: 160, y: 400 }, { x: 200, y: 400 });
      await expect(pressed(page)).toHaveCount(0);
      await atRest(page);
      const zoomed = await shapesDrawn(page);
      expect(await angles()).toBeLessThan(before);
      await touch('touchEnd', { x: 160, y: 400 });
      await touch('touchMove', { x: 60, y: 480 });
      await touch('touchEnd');
      await atRest(page);
      expect(await shapesDrawn(page)).toEqual(zoomed);
      await expect(page.getByRole('region')).toHaveCount(0);
      await button(page, 'Week').click();
      await atRest(page);
    });

    await test.step('a finger that trembles still selects', async () => {
      const place = (await shapesDrawn(page))[0]!;
      await touch('touchStart', place);
      await touch('touchMove', { x: place.x + 5, y: place.y + 5 });
      await touch('touchEnd');
      await expect(page.getByRole('region')).toHaveCount(1);
    });
  });
});

test.describe('with less motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('nothing turns by itself, there is nothing to stop, and a drag from a Star turns it', async ({ page }) => {
    await start(page, 'caroline.h@example.com', 'Caroline H', three);
    await atRest(page);
    await expect(button(page, 'Zoom in')).toBeVisible();
    await expect(button(page, 'Stop the turn')).toHaveCount(0);
    await button(page, 'Galaxy options').click();
    await expect(page.getByRole('group', { name: 'How many' })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Minutes per turn' })).toHaveCount(0);
    await page.keyboard.press('Escape');

    const before = await shapesDrawn(page);
    const { x, y } = before[0]!;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 100, y, { steps: 5 });
    await atRest(page);
    const after = await shapesDrawn(page);
    expect(after).toHaveLength(3);
    for (const [index, spot] of after.entries()) expect(apart(spot, before[index]!)).toBeGreaterThan(5);
    await page.mouse.up();
    await atRest(page);
    expect(await shapesDrawn(page)).toEqual(after);
    await expect(page.getByRole('region')).toHaveCount(0);

    // Without it, it begins to turn at once.
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(button(page, 'Stop the turn')).toBeVisible();
    await expect.poll(async () => apart((await shapesDrawn(page))[0]!, after[0]!)).toBeGreaterThan(5);
  });
});

test('empty, its four curves turn too, and the same button stops them', async ({ page }) => {
  await page.context().addCookies([{ name: 'galaxy', value: '8.2.without.on', url: `http://localhost:${process.env.BROWSER_TEST_PORT}` }]);
  await start(page, 'maria.w@example.com', 'Maria W', []);
  const image = () => page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
  const isStill = async () => {
    await atRest(page);
    const before = await image();
    await page.waitForTimeout(500);
    expect(await image()).toBe(before);
  };

  await test.step('it turns, with its curves even if they were hidden, and has no other control', async () => {
    const line = tokens.color['line-on-ink'].$value;
    expect(await pixelsOf(page, line)).toBeGreaterThan(100);
    const before = await image();
    await page.waitForTimeout(1500);
    expect(await image()).not.toBe(before);
    await expect(page.getByRole('main').getByRole('button')).toHaveCount(1);
    await expect(page.getByRole('main').getByRole('link')).toHaveText(['Add']);
  });

  await test.step('in a hidden tab nothing is drawn', async () => {
    const show = (visibility: string) =>
      page.evaluate((state) => {
        Object.defineProperty(document, 'visibilityState', { configurable: true, value: state });
        document.dispatchEvent(new Event('visibilitychange'));
      }, visibility);
    await show('hidden');
    await isStill();
    await show('visible');
    const before = await timesDrawn(page);
    await expect.poll(() => timesDrawn(page)).toBeGreaterThan(before + 5);
  });

  await test.step('stopped, it is remembered, on a phone too, where the message is beside the button', async () => {
    await page.setViewportSize({ width: 360, height: 740 });
    await stopTheTurn(page);
    await isStill();
    await page.reload();
    await expect(button(page, 'Turn again')).toBeVisible();
    await expect.poll(() => timesDrawn(page)).toBeGreaterThan(0);
    await isStill();
  });

  await test.step('with less motion it is still, with nothing to stop', async () => {
    await button(page, 'Turn again').click();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.getByRole('main').getByRole('button')).toHaveCount(0);
    await isStill();
  });

  await test.step('on a narrow phone the button is not over the message', async () => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize({ width: 320, height: 568 });
    const [stop, add, words] = await Promise.all(
      [button(page, 'Stop the turn'), page.getByRole('main').getByRole('link', { name: 'Add' }), page.getByRole('main').getByText('Nothing here yet.')].map((each) => each.boundingBox()),
    );
    for (const other of [add!, words!]) {
      const isClear = stop!.x >= other.x + other.width || stop!.x + stop!.width <= other.x || stop!.y >= other.y + other.height || stop!.y + stop!.height <= other.y;
      expect(isClear).toBe(true);
    }
  });
});
