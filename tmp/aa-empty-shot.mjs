import { chromium } from 'playwright-core';
const BASE = 'http://127.0.0.1:3008';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox', '--disable-dev-shm-usage'], env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' } });
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await context.newPage();
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.getByRole('button', { name: 'Ziffer 1', exact: true }).waitFor({ state: 'visible', timeout: 20000 });
for (const d of '28660') { await page.getByRole('button', { name: `Ziffer ${d}`, exact: true }).first().click(); await sleep(120); }
await page.getByRole('button', { name: 'Code bestätigen', exact: true }).first().click();
await sleep(2200);
await page.goto(BASE + '/abend', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.abend', { timeout: 20000 });
await sleep(600);
const info = await page.evaluate(() => {
  const btn = document.querySelector('.abend__actions .btn');
  const cs = getComputedStyle(btn);
  return { cls: btn.className, bg: cs.backgroundImage.slice(0, 60), bgc: cs.backgroundColor, color: cs.color, h: Math.round(btn.getBoundingClientRect().height) };
});
console.log(JSON.stringify(info));
await page.screenshot({ path: 'screenshots/runde-aa/390-abend-leer.png' });
await browser.close();
