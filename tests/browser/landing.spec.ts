import { expect, test, type Page } from '@playwright/test';
import tokens from '../../brand/tokens.json' with { type: 'json' };
import { signUp } from './account';
import { rgb } from './colour';
import { visitorAt } from './known-proxy';
import { moved } from './moved';
import { imageAt, previewOf } from './preview';

const red = rgb(tokens.color.edge.$value);
/** The same red and the background of the black block. */
const [redInBlock, ink] = [rgb(tokens.color['edge-on-ink'].$value), rgb(tokens.color.ink.$value)];
const inMadrid = { locale: 'en-GB', timezoneId: 'Europe/Madrid' };
const phone = { viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true };

test.use({ ...inMadrid, viewport: { width: 1280, height: 720 }, ...visitorAt('198.51.100.43') });

const main = (page: Page) => page.getByRole('main');
const example = (page: Page) => main(page).getByRole('region', { name: /^(An example, with invented dates|Un ejemplo, con fechas inventadas)/ });
const title = (page: Page) => page.getByRole('heading', { level: 1 });

const words = {
  en: { line: 'What\'s next, and how long you have.', purpose: 'every date in one place', start: 'Get started', feed: 'See the Feed', signIn: 'Sign in', skip: 'Skip the example Galaxy', note: 'An example, with invented dates.', left: '4 days left' },
  es: { line: 'Lo que viene, y cuánto te queda.', purpose: 'todas las fechas en un solo sitio', start: 'Empezar', feed: 'Ver el Feed', signIn: 'Entrar', skip: 'Saltar la Galaxia de ejemplo', note: 'Un ejemplo, con fechas inventadas.', left: 'Quedan 4 días' },
};

for (const [name, screen] of Object.entries({ 'a small phone': phone, 'a usual phone': { ...phone, viewport: { width: 390, height: 844 } }, 'a laptop': {} })) {
  for (const language of ['en', 'es'] as const) {
    test.describe(`on ${name}, in "${language}"`, () => {
      test.use(screen);

      test('what Techie is, the way in and what is next in the example are in sight without scrolling', async ({ page }) => {
        const { line, purpose, start, feed, signIn, note, left } = words[language];
        await page.goto(`/${language}`);
        await expect(title(page)).toHaveText(line);
        const inSight = [title(page), page.getByText(purpose), page.getByRole('link', { name: signIn }), main(page).getByRole('link', { name: start }).first(), main(page).getByRole('link', { name: feed }).first(), example(page).getByText(note), example(page).getByText(left).first()];
        for (const what of inSight) await expect(what).toBeInViewport({ ratio: 1 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        expect(await moved(page)).toBeLessThan(0.01);
      });
    });
  }
}

test('the example is the Timeline, dated from today, to be pointed at and selected but not opened', async ({ page, context }) => {
  await page.goto('/en');
  const panel = example(page).getByRole('region');
  const spikes = example(page).getByRole('list', { name: 'Opportunities' }).getByRole('button');

  await expect(panel).toContainText('City hackathon');
  await expect(panel).toContainText('Wed 10 Mar 2027');
  await expect(panel.getByText('4 days left')).toHaveCSS('color', redInBlock);
  const [block, { width }] = [(await panel.boundingBox())!, page.viewportSize()!];
  expect(block).toMatchObject({ x: 0, width });
  await expect(panel).toHaveCSS('background-color', ink);
  // It does not answer as something that can be pressed.
  await panel.getByRole('heading', { name: 'City hackathon' }).hover();
  await page.waitForTimeout(200);
  await expect(panel).toHaveCSS('background-color', ink);
  await expect(panel.getByText('See details')).toHaveCount(0);
  await panel.getByRole('heading', { name: 'City hackathon' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page).toHaveURL('/en');
  await expect(spikes).toHaveCount(8);
  await expect(example(page).getByText('Sat 6 Mar 2027')).toBeVisible();

  const robotics = spikes.filter({ hasText: 'Robotics talk' });
  /** How far a spike reaches from the line, and its colour. */
  const drawn = async (name: string) => {
    const id = await spikes.filter({ hasText: name }).getAttribute('data-id');
    const path = example(page).locator(`path[data-spike="${id}"]`);
    return { height: (await path.boundingBox())!.height, colour: await path.evaluate((one) => getComputedStyle(one).stroke) };
  };
  const [first, talkAtRest] = [await drawn('City hackathon'), await drawn('Robotics talk')];
  expect(first.height).toBeGreaterThan(135);
  expect(talkAtRest.height).toBeLessThan(70);
  await robotics.scrollIntoViewIfNeeded();
  const talk = (await robotics.boundingBox())!;
  await page.mouse.click(talk.x + talk.width / 2, talk.y + 20);
  await page.mouse.move(600, 5);
  await expect(panel).toContainText('Starts in 9 days');
  await expect(robotics).toHaveAttribute('aria-pressed', 'true');
  // It answers like the real one: it comes out, and the others go back in and fade.
  await expect.poll(async () => (await drawn('Robotics talk')).height).toBeGreaterThan(135);
  await expect.poll(async () => (await drawn('City hackathon')).height).toBeLessThan(70);
  await expect.poll(async () => (await drawn('City hackathon')).colour).not.toBe(first.colour);
  expect((await drawn('Robotics talk')).colour).toBe(talkAtRest.colour);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page).toHaveURL('/en');
  await expect(panel.getByText('Starts in 9 days')).not.toHaveCSS('color', redInBlock);

  await example(page).getByRole('button', { name: 'Months' }).click();
  await expect(example(page).getByRole('button', { name: 'Months' })).toHaveAttribute('aria-pressed', 'true');

  await expect(example(page).getByRole('link')).toHaveCount(0);
  await expect(example(page).getByRole('textbox')).toHaveCount(0);
  expect(await context.cookies()).toEqual([]);
});

test('the example neither follows nor changes what was chosen in the Timeline', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'timeline', value: 'applied.8', url: baseURL! }]);
  await page.goto('/en');
  await expect(example(page).getByRole('list', { name: 'Opportunities' }).getByRole('button')).toHaveCount(8);
  await example(page).getByRole('button', { name: 'Days', exact: true }).click();
  expect((await context.cookies()).map(({ name, value }) => `${name}=${value}`)).toEqual(['timeline=applied.8']);
});

test('the wheel over the example moves the page, and not the line', async ({ page }) => {
  await page.goto('/en');
  const line = example(page).getByRole('list', { name: 'Opportunities' });
  const { x, y } = (await line.getByRole('button').first().boundingBox())!;
  await page.mouse.move(x + 200, y + 40);
  await page.mouse.wheel(0, 200);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
  await expect(example(page).getByRole('button', { name: 'Back to today' })).toBeHidden();
});

for (const [name, screen] of Object.entries({ phone, tablet: { viewport: { width: 1024, height: 600 }, hasTouch: true, isMobile: true } })) {
  test.describe(`on a ${name}`, () => {
    test.use(screen);

    test('a vertical finger over the example moves the page', async ({ page, context }) => {
      await page.goto('/en');
      const { x, y } = (await example(page).getByText('4 days left').filter({ visible: true }).first().boundingBox())!;
      const finger = await context.newCDPSession(page);
      const at = (up: number) => [{ x: x + 40, y: y + 20 - up }];
      await finger.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
      for (let up = 20; up <= 200; up += 20) await finger.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(up) });
      await finger.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
    });
  });
}

test.describe('with a finger', () => {
  test.use(phone);

  test('a phone shows the black block and only a few branches, which open in place', async ({ page }) => {
    await page.goto('/en');
    const block = example(page).getByRole('region', { name: 'City hackathon' });
    await expect(block).toHaveCSS('background-color', ink);
    expect(await block.boundingBox()).toMatchObject({ x: 0, width: 360 });
    await expect(block.getByText('4 days left')).toHaveCSS('color', redInBlock);
    await block.getByRole('heading').tap();
    await expect(page).toHaveURL('/en');
    await expect(example(page).getByRole('listitem')).toHaveCount(4);
    const talk = example(page).getByRole('button', { name: 'Robotics talk' });
    await talk.tap();
    await expect(talk).toHaveAttribute('aria-expanded', 'true');
    await expect(example(page).getByText('Córdoba')).toBeVisible();
    await expect(example(page).getByRole('link')).toHaveCount(0);
    await expect(example(page).getByText('See details')).toHaveCount(0);
    await talk.tap();
    await expect(talk).toHaveAttribute('aria-expanded', 'false');
    await expect(example(page).getByText('Córdoba')).toBeHidden();
  });
});

test('only what exists is announced, and both ways in lead to the same screen', async ({ page }) => {
  for (const language of ['en', 'es'] as const) {
    await page.goto(`/${language}`);
    const { start, feed, signIn, skip } = words[language];
    // Only the assistants that have been tried.
    await expect(page.locator('body')).not.toContainText(/ChatGPT|OpenAI|Gemini|Copilot/i);
    await expect(page.getByRole('link')).toHaveText(['', 'Feed', signIn, start, feed, skip, start, feed, language === 'en' ? 'Privacy' : 'Privacidad']);
    for (const way of [signIn, start]) {
      await page.getByRole('link', { name: way }).first().click();
      await expect(page).toHaveURL('/sign-in');
      await expect(page.locator('html')).toHaveAttribute('lang', language);
      await page.goto(`/${language}`);
    }
  }
});

test('your AI is shown with a screenshot, a message and the Opportunity, which has the date of the example Timeline', async ({ page }) => {
  for (const [language, { title: send, connect, limits, small, steps, left, name, day }] of Object.entries({
    en: {
      title: 'Send your AI a screenshot.',
      connect: 'Connect your assistant to Techie and send it a screenshot or a link. It reads the dates and adds the Opportunity to your Timeline.',
      limits: 'It can see, create and edit your Opportunities, but not delete or publish them.',
      small: 'Tried with Claude. Works over MCP.',
      steps: [/^Your screenshot.*Research grant.*Applications close on Fri 19 Mar 2027/, /^Your message.*Add it to Techie/, /^Your Timeline.*13 days left.*Research grant.*Fri 19 Mar 2027/],
      left: '13 days left',
      name: 'Research grant',
      day: 'Fri 19 Mar 2027',
    },
    es: {
      title: 'Mándale una captura a tu IA.',
      connect: 'Conecta tu asistente a Techie y pásale una captura o un enlace. Lee las fechas y añade la Oportunidad a tu Timeline.',
      limits: 'Puede ver, crear y editar tus Oportunidades, pero no eliminarlas ni publicarlas.',
      small: 'Probado con Claude. Funciona por MCP.',
      steps: [/^Tu captura.*Beca de investigación.*El plazo cierra el vie 19 mar 2027/, /^Tu mensaje.*Añádela a Techie/, /^Tu Timeline.*Quedan 13 días.*Beca de investigación.*vie 19 mar 2027/],
      left: 'Quedan 13 días',
      name: 'Beca de investigación',
      day: 'vie 19 mar 2027',
    },
  })) {
    await page.goto(`/${language}`);
    const part = main(page).getByRole('region', { name: send });
    for (const said of [connect, limits, small, words[language as 'en' | 'es'].note]) await expect(part.getByText(said, { exact: true })).toBeVisible();
    // Whoever does not see the drawing is told the same, in the same order.
    await expect(part.getByRole('listitem')).toHaveText(steps);
    await expect(part.getByText(left)).not.toHaveCSS('color', red);
    // It is only a drawing.
    for (const role of ['link', 'button', 'textbox', 'img'] as const) await expect(part.getByRole(role)).toHaveCount(0);

    const ofTheTimeline = example(page).getByRole('list').getByRole('button', { name });
    await ofTheTimeline.focus();
    await page.keyboard.press('Enter');
    await expect(example(page).getByRole('region')).toContainText(day);
  }
});

test('the Feed is found from the header and from both buttons, and its part shows invented Posts that nobody signs', async ({ page }) => {
  for (const [language, { title: found, text }] of Object.entries({
    en: { title: 'Found something good?', text: 'Publish it, so others hear about it in time.' },
    es: { title: '¿Has encontrado algo bueno?', text: 'Publícalo, para que otros se enteren a tiempo.' },
  })) {
    await page.goto(`/${language}`);
    const { note, feed } = words[language as 'en' | 'es'];
    const part = main(page).getByRole('region', { name: found });
    await expect(part).toContainText(text);
    await expect(part).toContainText(note);
    await expect(part.getByRole('listitem')).toHaveCount(3);
    await expect(part.getByRole('listitem').first()).toContainText(language === 'en' ? /Robotics talk.*Starts in 9 days/ : /Charla de robótica.*Empieza en 9 días/);
    // Only the date that closes this week is red, and it is in the example Timeline.
    for (const left of await part.getByText(/\d+ (days|días)/).all()) await expect(left).not.toHaveCSS('color', red);
    // What is invented leads nowhere, and says neither who published it nor how many like it.
    await expect(part.getByRole('link')).toHaveCount(0);
    await expect(part.getByRole('button')).toHaveCount(0);
    await expect(part).not.toContainText(/Upvote|voto/i);

    for (const way of [page.getByRole('navigation').getByRole('link', { name: 'Feed' }), main(page).getByRole('link', { name: feed }).first(), main(page).getByRole('link', { name: feed }).last()]) {
      await way.click();
      await expect(page).toHaveURL('/feed');
      await expect(page.locator('html')).toHaveAttribute('lang', language);
      await page.goto(`/${language}`);
    }
  }
});

test('search engines find each language at its own address', async ({ request, baseURL }) => {
  const asked = async (address: string, language?: string) => (await request.get(address, { headers: language ? { 'accept-language': language } : {} })).text();
  for (const [language, { line }] of Object.entries(words)) {
    const page = await asked(`/${language}`, 'fr');
    expect(page).toContain(`<html lang="${language}"`);
    expect(page).toContain(`<link rel="canonical" href="${baseURL}/${language}"/>`);
    for (const [one, path] of [['en', '/en'], ['es', '/es'], ['x-default', '/']]) expect(page).toContain(`<link rel="alternate" hrefLang="${one}" href="${baseURL}${path}"/>`);
    expect(page.replaceAll('&#x27;', "'")).toContain(`<title>Techie · ${line}</title>`);
  }
  const { status, headers } = await request.get('/', { headers: { 'accept-language': 'es' }, maxRedirects: 0 }).then((answer) => ({ status: answer.status(), headers: answer.headers() }));
  expect([status, headers.location]).toEqual([307, '/es']);
  expect((await request.get('/fr')).status()).toBe(404);
});

test('a shared link has a preview in the language of its address, or of whoever asks if it has none', async ({ request, baseURL }) => {
  const images = new Set<string>();
  for (const [language, { line, alt, feed }] of Object.entries({
    en: { line: words.en.line, alt: /Stars around a Black Hole/, feed: /others hear about it in time/ },
    es: { line: words.es.line, alt: /Estrellas alrededor de un Agujero negro/, feed: /otros se enteren a tiempo/ },
  })) {
    const { says } = await previewOf(request, `/${language}`, 'fr');
    expect(says).toMatchObject({ 'og:title': `Techie · ${line}`, 'og:url': `${baseURL}/${language}`, 'og:locale': language, 'og:site_name': 'Techie', 'og:type': 'website', 'twitter:card': 'summary_large_image' });
    expect(says['og:image:alt']).toMatch(alt);
    expect([says['og:image:width'], says['og:image:height']]).toEqual(['1200', '630']);
    // Whoever shows it asks for it from outside, so its address is whole.
    const image = says['og:image']!;
    expect(image).toMatch(new RegExp(`^${baseURL}/`));
    const { bytes, ...file } = await imageAt(request, image);
    expect(file).toEqual({ status: 200, type: 'image/png', format: 'PNG', width: 1200, height: 630 });
    // Some programs leave out the ones that weigh more.
    expect(bytes).toBeLessThan(300_000);
    images.add(image);

    const { says: ofTheFeed } = await previewOf(request, '/feed?order=most-voted', language);
    expect(ofTheFeed).toMatchObject({ 'og:title': 'Feed · Techie', 'og:url': `${baseURL}/feed`, 'og:image': image });
    expect(ofTheFeed['og:description']).toMatch(feed);
    const { says: ofAnother } = await previewOf(request, '/privacy', language);
    expect(ofAnother).toMatchObject({ 'og:title': 'Techie', 'og:image': image });
  }
  expect(images.size).toBe(2);
});

test('a visitor who opens the landing in another language goes on in it, and can change it', async ({ page }) => {
  await page.goto('/es');
  await page.getByRole('link', { name: 'Entrar' }).click();
  await expect(title(page)).toHaveText('Entrar');
  await expect(page.getByLabel('Correo')).toBeVisible();

  await page.getByRole('link', { name: 'Techie' }).click();
  await expect(page).toHaveURL('/es');
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page).toHaveURL('/en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(title(page)).toHaveText(words.en.line);
  await expect(example(page).getByText('City hackathon').first()).toBeVisible();
  await page.goto('/');
  await expect(page).toHaveURL('/en');
});

test('what a visitor chose with the switch stays, also after opening the landing in another language', async ({ page }) => {
  await page.goto('/es');
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page).toHaveURL('/en');
  await page.goto('/es');
  await expect(title(page)).toHaveText(words.es.line);
  await page.goto('/feed');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.goto('/');
  await expect(page).toHaveURL('/en');
});

test('with a session the front page is the Timeline, and Settings leads to the landing', async ({ page }) => {
  await page.goto('/en');
  await main(page).getByRole('link', { name: 'Get started' }).first().click();
  await signUp(page, 'lovisa@example.com', 'Lovisa');
  await expect(page).toHaveURL('/');
  await expect(main(page).getByText('Nothing here yet.')).toBeVisible();

  await page.getByRole('navigation').getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('link', { name: 'What Techie is' }).click();
  await expect(page).toHaveURL('/en');
  await expect(title(page)).toHaveText(words.en.line);
  await expect(page.getByRole('link', { name: /Sign in|Get started/ })).toHaveCount(0);

  await test.step('it is in the language of the account, also at the address of the other one', async () => {
    await page.goto('/es');
    await expect(page).toHaveURL('/en');
    await page.getByRole('button', { name: 'Español' }).click();
    await expect(page).toHaveURL('/es');
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  });

  await main(page).getByRole('link', { name: 'Ir a tu Timeline' }).first().click();
  await expect(page).toHaveURL('/');
  await expect(main(page).getByText('Aquí no hay nada todavía.')).toBeVisible();
});
