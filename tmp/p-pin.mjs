import { chromium } from 'playwright-core';
const BASE = 'https://hausnsu.de';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});
const out = {};
for (const [name, pin] of Object.entries({ Nico: '22012', Selina: '22811', Lukas: '14201' })) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await sleep(1500);
  const keys = await page.locator('button').allInnerTexts();
  out[name] = { buttons: keys.slice(0, 20) };
  for (const d of pin) {
    const aria = page.getByRole('button', { name: `Ziffer ${d}`, exact: true });
    const key = (await aria.count()) ? aria.first() : page.locator('button').filter({ hasText: new RegExp(`^${d}$`) }).first();
    await key.click();
    await sleep(110);
  }
  const ok = page.getByRole('button', { name: 'Code bestätigen', exact: true });
  await ((await ok.count()) ? ok.first() : page.locator('button').filter({ hasText: /^(OK|Code bestätigen)$/ }).first()).click();
  await sleep(3000);
  out[name].url = page.url();
  out[name].text = (await page.locator('body').innerText().catch(() => '')).slice(0, 200).replace(/\n+/g, ' | ');
  console.log(name, pin, out[name].url, out[name].text);
  await context.close();
}
await browser.close();
