/** Nur messen: Höhen der Pack-Seite bei 390 und 360. */
import { chromium } from 'playwright-core';
const BASE = 'http://127.0.0.1:3008';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});
for (const [w, h] of [[390, 844], [360, 800]]) {
  const context = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await context.newPage();
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Ziffer 1', exact: true }).waitFor({ state: 'visible', timeout: 20000 });
  for (const d of '28660') {
    await page.getByRole('button', { name: `Ziffer ${d}`, exact: true }).first().click();
    await sleep(120);
  }
  await page.getByRole('button', { name: 'Code bestätigen', exact: true }).first().click();
  await sleep(2000);
  await page.goto(`${BASE}/packs`, { waitUntil: 'domcontentloaded' });
  await sleep(1200);
  const info = await page.evaluate(() => {
    const box = (sel) => {
      const node = document.querySelector(sel);
      if (!node) return null;
      const r = node.getBoundingClientRect();
      return Math.round(r.height);
    };
    const main = document.querySelector('.detail__main') ?? document.querySelector('main');
    return {
      main: main ? { client: main.clientHeight, scroll: main.scrollHeight } : null,
      head: box('.packs__head'),
      row: box('.packs__row'),
      stage: box('.packs__stage'),
      pack: box('.pack'),
      side: box('.packs__side'),
      hint: box('.packs__hint'),
      btn: box('.packs__rip'),
      tv: box('.packs__tv'),
      title: box('.packs__title'),
    };
  });
  console.log(w, JSON.stringify(info));
  await page.screenshot({ path: `screenshots/runde-q/${w}-bibliothek.png` });
  await context.close();
}
await browser.close();
