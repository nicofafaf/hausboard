import { chromium } from 'playwright-core';
const BASE = 'http://127.0.0.1:3008';
const OUT = 'screenshots/runde-z';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox', '--disable-dev-shm-usage'], env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' } });
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await context.newPage();
page.on('pageerror', (e) => console.log('pageerror', String(e.message).slice(0, 160)));
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.getByRole('button', { name: 'Ziffer 1', exact: true }).waitFor({ state: 'visible', timeout: 20000 });
for (const d of '28660') { await page.getByRole('button', { name: `Ziffer ${d}`, exact: true }).first().click(); await sleep(120); }
await page.getByRole('button', { name: 'Code bestätigen', exact: true }).first().click();
await sleep(2200);
await page.goto(BASE + '/haus', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.haus', { timeout: 20000 });
await sleep(600);
await page.screenshot({ path: `${OUT}/390-haus-final.png` });
await page.locator('.hausrow__main').first().click();
await page.waitForSelector('.tasksheet__panel');
await sleep(400);
const b = await page.evaluate(() => {
  const q = (s) => document.querySelector(s);
  const btn = q('.tasksheet__done');
  const cs = getComputedStyle(btn);
  return { doneH: Math.round(btn.getBoundingClientRect().height), bg: cs.backgroundColor, color: cs.color, panelBg: getComputedStyle(q('.tasksheet__panel')).backgroundColor };
});
console.log('SHEET', JSON.stringify(b));
await page.screenshot({ path: `${OUT}/390-blatt-final.png` });
await browser.close();
