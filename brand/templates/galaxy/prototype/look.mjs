// PROTOTYPE, throwaway. Pictures and checks of the access rules.
import { chromium } from 'playwright';
import path from 'node:path';
const file = 'file://' + path.resolve('out/galaxy/prototype.html'), out = path.resolve('out/galaxy') + '/';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const run = async (name, search, phone, act) => {
  const ctx = await browser.newContext(phone ? { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage(); page.on('pageerror', (e) => console.log(name, 'ERROR', e.message));
  await page.goto(file + '?' + search); await page.waitForTimeout(700);
  const r = await act?.(page); await page.waitForTimeout(900); await page.screenshot({ path: `${out}${name}.png` }); if (r !== undefined) console.log(name, JSON.stringify(r)); await ctx.close();
};
const focus = (p) => p.evaluate(() => ({ text: document.activeElement.textContent.trim().slice(0, 90), id: document.activeElement.id || document.activeElement.dataset.k || '' }));
await Promise.all([
  run('keys', 'data=many', false, async (p) => { await p.locator('#keys button').first().focus(); for (let i = 0; i < 25; i++) await p.keyboard.press('ArrowRight'); const a = await focus(p); await p.keyboard.press('Tab'); const b = await focus(p); await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Enter'); await p.waitForTimeout(300); const say = await p.textContent('#say'); await p.keyboard.press('Tab'); return { a, b, say, c: await focus(p) }; }),
  run('keys-phone', 'data=many', true, async (p) => { await p.locator('#keys button').first().focus(); for (let i = 0; i < 20; i++) await p.keyboard.press('ArrowRight'); return focus(p); }),
  run('still', 'data=week&still=1', false, async (p) => { for (let i = 0; i < 2; i++) await p.click('#day'); await p.waitForTimeout(3200); return p.textContent('#state'); }),
  run('still-phone', 'data=week&still=1', true, async (p) => { await p.click('#day'); await p.click('#day'); }),
  run('over', 'data=over&span=400', false, (p) => p.evaluate(() => ({ more: document.getElementById('more').textContent, buttons: document.querySelectorAll('#keys button').length }))),
  run('over-phone', 'data=over', true),
  run('landing', 'landing=1', false, async (p) => { await p.waitForTimeout(500); const a = await p.textContent('#state'); await p.keyboard.press('Tab'); const skip = await focus(p); await p.mouse.move(600, 400); await p.mouse.wheel(0, 700); await p.waitForTimeout(2500); return { a, skip, y: await p.evaluate(() => scrollY), b: await p.textContent('#state') }; }),
  run('landing-phone', 'landing=1', true, (p) => p.evaluate(() => document.getElementById('stage').scrollIntoView())),
  run('stopped', 'data=many', false, async (p) => { await p.click('#stop'); await p.mouse.move(5, 5); await p.waitForTimeout(4500); return p.textContent('#state'); }),
]);
await browser.close();
