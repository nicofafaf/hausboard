import fs from 'node:fs';
import { chromium } from 'playwright-core';
const BASE = 'http://127.0.0.1:3008';
const PIN = '28660';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const games = [
  ['karte-01-hafen-blitz', 'Hafen-Blitz'],
  ['karte-02-zahlenjagd-campus', 'Zahlenjagd'],
  ['karte-03-merkfolge-kilianskirche', 'Merkfolge'],
  ['karte-04-neckarturm-wie-weit', 'Neckarturm'],
  ['karte-05-altstadt-wo-war-das', 'Altstadt'],
  ['karte-06-rathaus-sortieren', 'Rathaus sortieren'],
  ['karte-07-stadtgalerie-farbcode', 'Farbcode'],
  ['karte-08-neckarsteg-pegel', 'Pegel'],
  ['karte-09-deutschhof-was-passt-nicht', 'Deutschhof'],
  ['karte-10-wartberg-hoehenblick', 'Höhenblick'],
  ['karte-11-theresienwiese-lueckenlauf', 'Lückenlauf'],
  ['karte-12-schleuse-torpuzzle', 'Torpuzzle'],
];
const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto(BASE, { waitUntil: 'networkidle' });
await sleep(1_200);
for (const digit of PIN) {
  await page.getByRole('button', { name: `Ziffer ${digit}`, exact: true }).click();
  await sleep(80);
}
await page.getByRole('button', { name: 'Code bestätigen', exact: true }).click();
await sleep(1_800);

const rows = [];
for (const [id, name] of games) {
  const errors = [];
  const pageErrors = [];
  const onConsole = (message) => {
    if (message.type() === 'error') errors.push(message.text().slice(0, 180));
  };
  const onPageError = (error) => pageErrors.push(String(error.message).slice(0, 180));
  page.on('console', onConsole);
  page.on('pageerror', onPageError);
  const started = Date.now();
  let ok = false;
  let resultText = '';
  let note = '';
  try {
    await page.goto(`${BASE}/bereich/spiele/einzelspiel/${id}`, { waitUntil: 'networkidle' });
    await page.waitForSelector('.solo', { timeout: 15_000 });
    await page.waitForSelector('.solo__task', { timeout: 18_000 });
    await page.waitForFunction(
      () => [...document.querySelectorAll('.solo__task button')].some((button) => !button.disabled),
      null,
      { timeout: 12_000 },
    );
    await sleep(200);

    const task = page.locator('.solo__task');
    if (await task.locator('input[type=range]').count()) {
      await task.locator('input[type=range]').evaluate((el) => {
        const min = Number(el.min || 0);
        const max = Number(el.max || 100);
        const step = Number(el.step || 1);
        const value = Math.round((((min + max) / 2) / step) * step);
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
        setter.call(el, String(value));
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      });
      await task.locator('input[type=range]').press('ArrowRight').catch(() => {});
      await sleep(100);
      await task.locator('button').last().click({ force: true }).catch(() => {});
    } else if (await task.locator('input[type=number]').count()) {
      const input = task.locator('input[type=number]').first();
      const min = Number((await input.getAttribute('min')) ?? 0);
      const max = Number((await input.getAttribute('max')) ?? 999);
      await input.fill(String(Math.round((min + max) / 2)));
      await task.locator('button[type=submit], button').last().click({ force: true }).catch(() => {});
    } else if (id === 'karte-06-rathaus-sortieren') {
      await sleep(400);
      await task.getByRole('button', { name: 'Abgeben' }).click({ force: true }).catch(() => {});
    } else if (await task.locator('.solo__cellbtn').count()) {
      const cells = task.locator('.solo__cellbtn');
      const count = Math.min(3, await cells.count());
      for (let index = 0; index < count; index += 1) {
        if (await cells.nth(index).isEnabled().catch(() => false)) {
          await cells.nth(index).click({ force: true }).catch(() => {});
          await sleep(220);
        }
      }
    } else {
      const big = task.locator('.solo__big').first();
      const clicks = id === 'karte-11-theresienwiese-lueckenlauf' ? 3 : 1;
      for (let index = 0; index < clicks; index += 1) {
        await big.click({ force: true }).catch(() => {});
        await sleep(350);
      }
    }

    await page.waitForSelector('.solo__result', { timeout: 25_000 });
    resultText = (await page.locator('.solo__result-rows').innerText()).replace(/\n+/g, ' · ');
    ok = true;
  } catch (error) {
    note = String(error.message).slice(0, 160);
  }
  const seconds = Math.round(((Date.now() - started) / 1000) * 10) / 10;
  rows.push({ id, name, ok, seconds, resultText, consoleErrors: errors.length + pageErrors.length, errors: [...new Set([...errors, ...pageErrors])], note });
  console.log(JSON.stringify(rows.at(-1)));
  page.off('console', onConsole);
  page.off('pageerror', onPageError);
}
fs.mkdirSync('screenshots/runde-o', { recursive: true });
fs.writeFileSync('/tmp/o-solo-results.json', JSON.stringify(rows, null, 2));
console.log('\n' + JSON.stringify(rows, null, 2));
await browser.close();
