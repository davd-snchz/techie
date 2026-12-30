import { expect, test, type Page } from '@playwright/test';
import tokens from '../../brand/tokens.json' with { type: 'json' };
import { atRest, holeDrawn, listenToCanvas, placeOf, ringDrawn, shapesDrawn, stopTheTurn, timesDrawn, wordsDrawn } from './canvas';
import { rgb } from './colour';
import { visitorAt } from './known-proxy';
import { moved } from './moved';

type Spot = { x: number; y: number };

const phone = { viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true };

test.use({ locale: 'en-GB', timezoneId: 'Europe/Madrid', viewport: { width: 1280, height: 720 }, ...visitorAt('198.51.100.57') });

const words = {
  en: { name: /Galaxy/, note: 'An example, with invented dates.', stars: 'Opportunities', first: 'City hackathon', left: '4 days left', arm: 'Compete' },
  es: { name: /Galaxia/, note: 'Un ejemplo, con fechas inventadas.', stars: 'Oportunidades', first: 'Hackathon de la ciudad', left: 'Quedan 4 días', arm: 'Competir' },
};

const galaxy = (page: Page) => page.getByRole('main').getByRole('region', { name: /^The same dates|^Las mismas fechas/ });
const canvas = (page: Page) => galaxy(page).locator('canvas');

/** Goes down to the Galaxy, as a person does, and waits until it is drawn. */
async function goToGalaxy(page: Page) {
  await galaxy(page).getByText(/invented dates|fechas inventadas/).scrollIntoViewIfNeeded();
  await expect(canvas(page)).toBeAttached();
  await galaxy(page).evaluate((section) => section.scrollIntoView({ block: 'end' }));
  await expect.poll(async () => (await wordsDrawn(page)).length).toBeGreaterThan(0);
}

for (const [name, screen] of Object.entries({ phone, laptop: {} })) {
  for (const language of ['en', 'es'] as const) {
    test.describe(`on a ${name}, in "${language}"`, () => {
      test.use(screen);

      test('the example is the Galaxy, at night, with the Opportunities of the example Timeline', async ({ page }) => {
        const { name, note, stars, first, left, arm } = words[language];
        await listenToCanvas(page);
        await page.goto(`/${language}`);
        await expect(galaxy(page).getByRole('heading', { name })).toBeAttached();
        await expect(galaxy(page).getByText(note)).toBeAttached();
        await goToGalaxy(page);

        await expect(galaxy(page)).toHaveCSS('background-color', rgb(tokens.color.ink.$value));
        const { x, width } = (await galaxy(page).boundingBox())!;
        expect({ x, width }).toEqual({ x: 0, width: page.viewportSize()!.width });
        await expect.poll(() => wordsDrawn(page)).toEqual(expect.arrayContaining([first, left, arm]));
        const buttons = galaxy(page).getByRole('list', { name: stars }).getByRole('button');
        await expect(buttons).toHaveCount(8);
        await expect(buttons.first()).toContainText(first);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      });
    });
  }
}

const scrolled = (page: Page) => page.evaluate(() => window.scrollY);
const button = (page: Page, name: string) => galaxy(page).getByRole('button', { name, exact: true });
/** Which of the periods fits just now. */
const fits = (page: Page) => galaxy(page).getByRole('group', { name: 'How much time fits' }).locator('[aria-pressed="true"]');
/** A place of the drawing without Stars, and with room around to move. */
async function background(page: Page) {
  const { x, y, width, height } = (await canvas(page).boundingBox())!;
  return { x: x + width * 0.3, y: y + height * 0.72 };
}

test('the wheel moves the page over the Galaxy, which only zooms with its buttons', async ({ page }) => {
  await listenToCanvas(page);
  await page.goto('/en');
  await goToGalaxy(page);
  const { x, y } = await background(page);
  await page.mouse.move(x, y);
  const before = await scrolled(page);
  await page.mouse.wheel(0, -150);
  await expect.poll(() => scrolled(page)).toBeLessThan(before - 100);
  await expect(fits(page)).toHaveText('Week');

  await button(page, 'Zoom out').click();
  await expect(fits(page)).toHaveCount(0);
  await galaxy(page).getByRole('button', { name: 'Month' }).click();
  await expect(fits(page)).toHaveText('Month');
  await expect.poll(() => wordsDrawn(page)).toContain('30 days');
});

test('with a mouse it turns, a Star is selected, and there is nothing to open, to edit or to save', async ({ page, context }) => {
  await listenToCanvas(page);
  await page.goto('/en');
  const sent: string[] = [];
  page.on('request', (request) => request.method() !== 'GET' && sent.push(request.url()));
  await goToGalaxy(page);
  await stopTheTurn(page);
  await atRest(page);

  const { x, y } = await background(page);
  const star = async () => (await shapesDrawn(page))[0]!;
  const before = await star();
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 120, y, { steps: 6 });
  await page.mouse.up();
  await atRest(page);
  const after = await star();
  expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeGreaterThan(10);

  const name = await placeOf(page, 'City hackathon');
  await page.mouse.click(name.x + 5, name.y);
  const panel = galaxy(page).getByRole('region', { name: 'City hackathon' });
  await expect(panel).toContainText('4 days left');
  await expect(panel).toContainText('Valencia');

  await test.step('the Black Hole says what it holds, and opens nothing', async () => {
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
    await atRest(page);
    const hole = await holeDrawn(page);
    await page.mouse.move(hole.x, hole.y);
    await expect.poll(() => wordsDrawn(page)).toContain('Nothing has passed');
    await expect(canvas(page)).toHaveCSS('cursor', 'grab');
    await page.mouse.click(hole.x, hole.y);
    await expect(galaxy(page).getByRole('listitem').last()).toHaveText('Black Hole. Nothing has passed');
  });

  await expect(page).toHaveURL('/en');
  await expect(galaxy(page).getByRole('link')).toHaveText(['Skip the example Galaxy']);
  await expect(galaxy(page).getByRole('textbox')).toHaveCount(0);
  await expect(button(page, 'Galaxy options')).toHaveCount(0);
  expect(await context.cookies()).toEqual([]);
  expect(sent).toEqual([]);
});

test('it neither follows nor changes what was chosen in the Galaxy', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'galaxy', value: '8.2.without.off', url: baseURL! }]);
  await listenToCanvas(page);
  await page.goto('/en');
  await goToGalaxy(page);
  await expect.poll(() => wordsDrawn(page)).toContain('Compete');
  await stopTheTurn(page);
  await expect(button(page, 'Turn again')).toBeVisible();
  expect((await context.cookies()).map(({ name, value }) => `${name}=${value}`)).toEqual(['galaxy=8.2.without.off']);
});

for (const [name, screen] of Object.entries({ phone, tablet: { viewport: { width: 1024, height: 600 }, hasTouch: true, isMobile: true } })) {
  test.describe(`with fingers on a ${name}`, () => {
    test.use(screen);

    test('a vertical or slanted finger and a pinch are for the page, and a horizontal one turns the Galaxy', async ({ page, context }) => {
      await listenToCanvas(page);
      await page.goto('/en');
      await goToGalaxy(page);
      await stopTheTurn(page);
      await atRest(page);
      const hand = await context.newCDPSession(page);
      /** Goes from where the fingers are to where they end, and lifts them. */
      const drag = async (fingers: { from: Spot; by: Spot }[]) => {
        const at = (part: number) => fingers.map(({ from, by }, id) => ({ x: from.x + by.x * part, y: from.y + by.y * part, id }));
        await hand.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
        for (let step = 1; step <= 10; step += 1) await hand.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(step / 10) });
        await hand.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      };
      /** Where the first Star is from the Black Hole, wherever the page is. */
      const star = async () => {
        const [{ x, y }, hole] = [(await shapesDrawn(page))[0]!, await holeDrawn(page)];
        return { x: Math.round(x - hole.x), y: Math.round(y - hole.y) };
      };
      const start = await star();

      await test.step('vertical', async () => {
        const before = await scrolled(page);
        await drag([{ from: await background(page), by: { x: 0, y: 150 } }]);
        await expect.poll(() => scrolled(page)).toBeLessThan(before - 80);
      });
      await test.step('slanted, more down than across', async () => {
        await page.waitForTimeout(500);
        const before = await scrolled(page);
        await drag([{ from: await background(page), by: { x: 60, y: -110 } }]);
        await expect.poll(() => scrolled(page)).toBeGreaterThan(before + 50);
      });
      await atRest(page);
      expect(await star()).toEqual(start);

      await test.step('horizontal', async () => {
        await page.waitForTimeout(500);
        const before = await scrolled(page);
        await drag([{ from: await background(page), by: { x: 120, y: 8 } }]);
        await atRest(page);
        expect(await scrolled(page)).toBe(before);
        const now = await star();
        expect(Math.hypot(now.x - start.x, now.y - start.y)).toBeGreaterThan(8);
      });

      await test.step('a pinch makes the page larger, as anywhere else', async () => {
        const { x, y } = await background(page);
        await drag([{ from: { x: x - 20, y }, by: { x: -70, y: 0 } }, { from: { x: x + 20, y }, by: { x: 70, y: 0 } }]);
        await expect.poll(() => page.evaluate(() => visualViewport!.scale)).toBeGreaterThan(1.3);
        await expect(fits(page)).toHaveText('Week');
      });
    });
  });
}

test('with a keyboard a link skips it, the arrows move the page, and inside they go from one Star to the next', async ({ page }) => {
  await listenToCanvas(page);
  await page.goto('/en');
  await goToGalaxy(page);
  await stopTheTurn(page);
  const skip = page.getByRole('link', { name: 'Skip the example Galaxy' });
  const list = galaxy(page).getByRole('list', { name: 'Opportunities' }).getByRole('button');
  const { x, y } = await background(page);
  await page.mouse.click(x, y);

  await test.step('without the focus, the arrows are for the page', async () => {
    const before = await scrolled(page);
    await page.keyboard.press('ArrowUp');
    await expect.poll(() => scrolled(page)).toBeLessThan(before);
  });

  await test.step('the link is seen only with the focus, and moves nothing', async () => {
    const tall = () => page.evaluate(() => document.documentElement.scrollHeight);
    const before = await tall();
    await expect(skip).toHaveCSS('clip-path', 'inset(50%)');
    // From the last button of the example Timeline.
    await page.getByRole('region', { name: 'An example' }).getByRole('button').last().focus();
    for (let presses = 0; presses < 5 && !(await skip.evaluate((link) => link === document.activeElement)); presses += 1) await page.keyboard.press('Tab');
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport({ ratio: 1 });
    expect((await skip.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await expect(skip).toHaveCSS('outline-color', rgb(tokens.color.paper.$value));
    expect(await tall()).toBe(before);
  });

  await test.step('it leads to what comes after', async () => {
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('main').getByRole('link', { name: 'Get started' }).last()).toBeFocused();
  });

  await test.step('the Stars are one stop, seen whole, and the arrows stay in them', async () => {
    await skip.focus();
    await page.evaluate(() => document.querySelector('canvas')!.scrollIntoView({ block: 'start' }));
    await page.mouse.wheel(0, -500);
    for (let presses = 0; presses < 6 && !(await list.first().evaluate((one) => one === document.activeElement)); presses += 1) await page.keyboard.press('Tab');
    await expect(list.first()).toBeFocused();
    await expect(canvas(page)).toBeInViewport({ ratio: 0.99 });
    const before = await scrolled(page);
    await page.keyboard.press('ArrowDown');
    await expect(list.nth(1)).toBeFocused();
    await expect.poll(() => ringDrawn(page)).not.toBeNull();
    await page.keyboard.press('End');
    await expect(list.nth(7)).toBeFocused();
    expect(await scrolled(page)).toBe(before);
    await page.keyboard.press('Enter');
    await expect(list.nth(7)).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Escape');
    await expect(list.nth(7)).toHaveAttribute('aria-pressed', 'false');
    await page.keyboard.press('Tab');
    await expect(button(page, 'Turn again')).toBeFocused();
  });
});

test('it is asked for when it is about to be seen, nothing moves then, and it turns only while in sight', async ({ page }) => {
  await listenToCanvas(page);
  const scripts: string[] = [];
  page.on('request', (request) => request.resourceType() === 'script' && scripts.push(request.url()));
  await page.goto('/en');
  await page.waitForLoadState('networkidle');
  await expect(canvas(page)).toHaveCount(0);
  const [atFirst, tall] = [scripts.length, await page.evaluate(() => document.documentElement.scrollHeight)];

  await goToGalaxy(page);
  expect(scripts.length).toBeGreaterThan(atFirst);
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(tall);
  expect(await moved(page)).toBeLessThan(0.01);

  /** How many times it is drawn in a while. */
  const drawn = async () => {
    const before = await timesDrawn(page);
    await page.waitForTimeout(500);
    return (await timesDrawn(page)) - before;
  };
  expect(await drawn()).toBeGreaterThan(5);
  await page.evaluate(() => scrollTo(0, 0));
  await expect(canvas(page)).not.toBeInViewport();
  await expect.poll(drawn).toBe(0);
  await goToGalaxy(page);
  await expect.poll(drawn).toBeGreaterThan(5);

  await test.step('nor in a hidden tab', async () => {
    const show = (visibility: string) =>
      page.evaluate((state) => {
        Object.defineProperty(document, 'visibilityState', { configurable: true, value: state });
        document.dispatchEvent(new Event('visibilitychange'));
      }, visibility);
    await show('hidden');
    expect(await drawn()).toBe(0);
    await show('visible');
    expect(await drawn()).toBeGreaterThan(5);
  });

  await stopTheTurn(page);
  await atRest(page);
});

test('if its code does not arrive the page goes on, and it is asked for again', async ({ page }) => {
  await listenToCanvas(page);
  await page.goto('/en');
  await page.waitForLoadState('networkidle');
  await page.route('**/*.js', (route) => route.abort());
  await galaxy(page).getByText('An example').scrollIntoViewIfNeeded();
  await galaxy(page).evaluate((section) => section.scrollIntoView({ block: 'end' }));
  await page.waitForTimeout(300);
  await expect(canvas(page)).toHaveCount(0);
  await expect(page.getByRole('main').getByRole('link', { name: 'Get started' }).last()).toBeVisible();
  await page.unroute('**/*.js');
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(300);
  await goToGalaxy(page);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the page goes from the example Timeline to the buttons, with no place for what cannot be drawn', async ({ page }) => {
    await page.goto('/en');
    await expect(page.getByText('4 days left').first()).toBeAttached();
    await expect(galaxy(page)).toBeHidden();
    await expect(page.getByRole('main').getByRole('link', { name: 'Get started' })).toHaveCount(2);
  });
});

test.describe('with less motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' }, ...phone });

  test('on a small phone nothing turns by itself, and what a touch selects is seen whole', async ({ page }) => {
    await listenToCanvas(page);
    await page.goto('/en');
    await goToGalaxy(page);
    await atRest(page);
    await expect(button(page, 'Stop the turn')).toBeHidden();
    const { x, y } = await placeOf(page, 'City hackathon');
    await page.touchscreen.tap(x + 5, y);
    const panel = galaxy(page).getByRole('region', { name: 'City hackathon' });
    await expect(panel).toBeInViewport({ ratio: 1 });
    await expect(button(page, 'Zoom in')).toBeInViewport({ ratio: 1 });
    await atRest(page);
  });
});
