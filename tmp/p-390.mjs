import { chromium } from 'playwright-core';
const BASE = 'https://hausnsu.de';
const CODE = process.argv[2] ?? '373834';
const OUT = 'screenshots/runde-p';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 120)); });
page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 120)));
await page.goto(`${BASE}/familieparty/spiel/tv?code=${CODE}`, { waitUntil: 'domcontentloaded' });
await sleep(2500);
await page.screenshot({ path: `${OUT}/live-tv-390.png` });
console.log('text', (await page.locator('body').innerText()).replace(/\n+/g, ' | ').slice(0, 400));
console.log('errors', errors.length, errors.slice(0, 3));
await browser.close();
