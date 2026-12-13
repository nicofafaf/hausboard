import { chromium } from 'playwright-core';
const BASE = 'http://127.0.0.1:3008';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`${BASE}/familieparty/spiel/tv?code=901250`, { waitUntil: 'domcontentloaded' });
await sleep(2200);
console.log('schalter', await page.locator('.fp-schalter__knopf').count());
console.log('buttons', JSON.stringify((await page.locator('button').allInnerTexts()).slice(0, 30)));
console.log('data-ton', await page.evaluate(() => document.querySelector('.fp-tv')?.getAttribute('data-ton')));
console.log('body', (await page.locator('body').innerText()).slice(0, 400).replace(/\n+/g, ' | '));
await page.screenshot({ path: 'screenshots/runde-p/probe-tv-final.png' });
await browser.close();
