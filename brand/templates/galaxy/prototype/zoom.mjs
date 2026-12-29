// PROTOTYPE, throwaway. Frame times while the zoom moves, on a phone-sized page. Quality fixed with ?level=0.
import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
for (const f of process.argv.slice(2)) for (const cpu of [1, 6, 12]) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }), page = await ctx.newPage(), cdp = await ctx.newCDPSession(page);
  await page.goto(`file://${f}?data=huge&level=0&variant=C`); await page.waitForTimeout(500); await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu }); await page.waitForTimeout(300);
  const r = await page.evaluate(async () => { const t = []; let last = performance.now(); for (const span of [400, 9, 400, 9]) { document.querySelector(`[data-span="${span}"]`).click(); const end = performance.now() + 1000; while (performance.now() < end) await new Promise((d) => requestAnimationFrame((n) => { t.push(n - last); last = n; d(); })); } t.sort((a, b) => a - b); return [t[t.length >> 1], t[Math.floor(t.length * .95)], t.at(-1)].map(Math.round); });
  console.log(f.includes('old') ? 'before' : 'after ', `cpu/${cpu}`, 'p50 p95 max', r.join(' ')); await ctx.close();
}
await browser.close();
