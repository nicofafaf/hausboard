import { chromium } from 'playwright-core';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox','--disable-dev-shm-usage'], env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' } });
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
await p.goto('https://hausnsu.de', { waitUntil: 'domcontentloaded' });
await p.getByRole('button', { name: 'Ziffer 1', exact: true }).waitFor({ state: 'visible', timeout: 20000 });
for (const d of '22012') {
  await p.getByRole('button', { name: `Ziffer ${d}`, exact: true }).first().click();
  await sleep(200);
}
const value = await p.evaluate(() => Array.from(document.querySelectorAll('input')).map((i) => ({ type: i.type, value: i.value, name: i.name })));
console.log('felder', JSON.stringify(value));
await p.screenshot({ path: 'screenshots/runde-r/00-login-fertig.png' });
await p.getByRole('button', { name: 'Code bestätigen', exact: true }).first().click();
await sleep(3000);
console.log('url', p.url());
console.log((await p.locator('body').innerText()).slice(0, 300));
await p.screenshot({ path: 'screenshots/runde-r/00-nach-login.png' });
await b.close();
