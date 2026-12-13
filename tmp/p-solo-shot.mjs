import { chromium } from 'playwright-core';
const BASE = 'http://127.0.0.1:3008';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.getByRole('button', { name: 'Ziffer 1', exact: true }).waitFor({ state: 'visible', timeout: 20000 });
for (const d of '28660') {
  await page.getByRole('button', { name: `Ziffer ${d}`, exact: true }).first().click();
  await sleep(130);
}
await page.getByRole('button', { name: 'Code bestätigen', exact: true }).first().click();
await sleep(2400);

await page.goto(`${BASE}/bereich/spiele/einzelspiel/karte-04-neckarturm-wie-weit`, { waitUntil: 'domcontentloaded' });
await sleep(2600);
const pad = page.locator('.solo__pad');
for (const wert of [200, 400, 600, 900, 1200, 1500]) {
  const range = pad.locator('input[type=range]').first();
  await range.waitFor({ state: 'visible', timeout: 15000 });
  await range.evaluate((el, next) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(el, String(next));
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, wert);
  await pad.locator('button.solo__big').first().click();
  await page.locator('.solo__record').first().waitFor({ state: 'visible', timeout: 20000 }).catch(() => {});
  await sleep(600);
  const text = await page.locator('.solo__result').innerText().catch(() => '');
  if (/neu:\s*([1-9]\d*) Punkte/.test(text)) {
    await page.locator('.solo__result').screenshot({ path: 'screenshots/runde-p/solo-result-detail-390.png' });
    console.log('treffer', wert, text.replace(/\n+/g, ' | '));
    break;
  }
  console.log('kein treffer', wert, text.replace(/\n+/g, ' | ').slice(0, 90));
  await page.getByRole('button', { name: 'Nochmal', exact: true }).click().catch(() => {});
  await sleep(2200);
}
await page.goto(`${BASE}/bereich/spiele/einzelspiel`, { waitUntil: 'domcontentloaded' });
await sleep(1600);
await page.locator('.solo-library').screenshot({ path: 'screenshots/runde-p/solo-pool-detail-390.png' });
await page.screenshot({ path: 'screenshots/runde-p/solo-pool-390.png', fullPage: true });
await browser.close();
