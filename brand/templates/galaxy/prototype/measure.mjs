// PROTOTYPE, throwaway. Frame times of the Galaxy in a phone-sized page with the CPU slowed down.
import { chromium } from 'playwright';
import path from 'node:path';
const file = 'file://' + path.resolve('out/galaxy/prototype.html');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
for (const [data, span] of [['normal', 9], ['many', 9], ['many', 400], ['huge', 9], ['huge', 400]]) for (const cpu of [1, 6, 12]) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(); const cdp = await ctx.newCDPSession(page);
  await page.goto(`${file}?variant=C&data=${data}&span=${span}`); await page.waitForTimeout(800);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  await page.waitForTimeout(500);
  const r = await page.evaluate(() => new Promise((done) => { const t = []; let last = performance.now(); const f = (n) => { t.push(n - last); last = n; if (t.length < 180) requestAnimationFrame(f); else { t.shift(); t.sort((a, b) => a - b); done({ p50: t[89], p95: t[170], state: document.getElementById('state').textContent }); } }; requestAnimationFrame(f); }));
  console.log(data.padEnd(7), String(span).padEnd(4), `cpu/${cpu}`.padEnd(7), `p50 ${r.p50.toFixed(1)}  p95 ${r.p95.toFixed(1)}  |`, r.state);
  await ctx.close();
}
await browser.close();
