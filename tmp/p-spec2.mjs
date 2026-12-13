import { chromium } from 'playwright-core';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox','--disable-dev-shm-usage'], env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' } });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 120)); });
page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 120)));
await page.goto('https://hausnsu.de/spiele/familieparty/373834/zuschauer?code=6975', { waitUntil: 'domcontentloaded' });
await sleep(2200);
const tv = page.getByRole('button', { name: /Nur die TV-Bühne öffnen/ }).first();
if (await tv.count()) { await tv.click(); await sleep(2600); }
console.log('url', page.url());
console.log('text', (await page.locator('body').innerText()).replace(/\n+/g, ' | ').slice(0, 400));
console.log('errors', errors.length, errors.slice(0,2));
await page.screenshot({ path: 'screenshots/runde-p/live-zuschauer-390.png' });
await page.screenshot({ path: 'screenshots/runde-p/live-zuschauer-390-full.png', fullPage: true });
await browser.close();
