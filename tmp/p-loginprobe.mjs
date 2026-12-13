import { chromium } from 'playwright-core';
const BASE = process.argv[2] ?? 'http://127.0.0.1:3008';
const PIN = process.argv[3] ?? '28660';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.getByRole('button', { name: 'Ziffer 1', exact: true }).waitFor({ state: 'visible', timeout: 20000 });
for (const d of PIN) {
  await page.getByRole('button', { name: `Ziffer ${d}`, exact: true }).first().click();
  await sleep(120);
}
console.log('vor OK', page.url());
await page.getByRole('button', { name: 'Code bestätigen', exact: true }).first().click();
await sleep(3500);
console.log('nach OK', page.url());
console.log('cookies', (await page.context().cookies()).map((c) => `${c.name}=${c.value.slice(0, 8)}…`));
console.log('body', (await page.locator('body').innerText()).slice(0, 300).replace(/\n+/g, ' | '));
await page.screenshot({ path: 'screenshots/runde-p/probe-login-1280.png' });
await browser.close();
