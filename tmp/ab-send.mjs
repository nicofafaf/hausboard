/** Runde AB: „Am TV zeigen“ von /abend, Zeit bis zum Wechsel auf dem TV. */
import { chromium } from 'playwright-core';

const BASE = 'http://127.0.0.1:3008';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});

async function login(page) {
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Ziffer 1', exact: true }).waitFor({ state: 'visible', timeout: 20000 });
  for (const d of '28660') {
    await page.getByRole('button', { name: `Ziffer ${d}`, exact: true }).first().click();
    await sleep(110);
  }
  await page.getByRole('button', { name: 'Code bestätigen', exact: true }).first().click();
  await sleep(2200);
}

// Erst den TV auf einen anderen Zustand stellen, damit der Wechsel sichtbar ist.
const tvContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const tv = await tvContext.newPage();
await login(tv);
await tv.evaluate(async () => {
  await fetch('/api/tv/buehne', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ stage: 'pause' }),
  });
});
await tv.goto(BASE + '/tv/buehne', { waitUntil: 'domcontentloaded' });
await tv.waitForSelector('.tvb', { timeout: 20000 });
await sleep(600);

const phoneContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
const phone = await phoneContext.newPage();
await login(phone);

let sent = null;
phone.on('response', async (res) => {
  if (!res.url().includes('/api/tv/buehne') || res.request().method() !== 'POST') return;
  try {
    sent = { status: res.status(), body: await res.json() };
  } catch {
    sent = { status: res.status(), body: null };
  }
});

await phone.goto(BASE + '/abend', { waitUntil: 'domcontentloaded' });
await phone.waitForSelector('.abend', { timeout: 20000 });
await sleep(500);
const text = await phone.evaluate(() => document.querySelector('.abend__sentence')?.textContent.trim());
console.log('ABEND', text);

const t0 = Date.now();
const wait = tv.waitForFunction(
  () => document.querySelector('.tvb')?.getAttribute('data-stage') === 'haushalt',
  { timeout: 5000, polling: 'raf' },
);
await phone.getByRole('button', { name: 'Am TV zeigen' }).click();
await wait;
const ms = Date.now() - t0;
console.log('WECHSEL_MS', ms);
await sleep(900);
console.log('GESENDET', JSON.stringify(sent));
console.log(
  'TV_STAND',
  await tv.evaluate(() => ({
    stage: document.querySelector('.tvb')?.getAttribute('data-stage'),
    sentence: document.querySelector('.tvh__sentence')?.textContent.trim() ?? null,
  })),
);

await browser.close();
