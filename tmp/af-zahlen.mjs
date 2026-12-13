/** Runde AF: dieselben Zahlen in /haus, /abend, /woche, Start und TV. */
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const BASE = 'http://127.0.0.1:3008';
const OUT = 'screenshots/runde-af';
mkdirSync(OUT, { recursive: true });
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

const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const page = await context.newPage();
await login(page);

// --- /haus ---------------------------------------------------------------
await page.goto(BASE + '/haus', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.haus__fairpoints', { timeout: 20000 });
await sleep(900);
const haus = await page.evaluate(() => ({
  truth: document.querySelector('.haus__truthline')?.textContent?.trim(),
  people: Array.from(document.querySelectorAll('.haus__fairrow')).map((row) => ({
    name: row.querySelector('.haus__fairhead span')?.textContent?.trim(),
    points: row.querySelector('.haus__fairpoints')?.textContent?.trim(),
    of: row.querySelector('.haus__fairhead span:last-child')?.textContent?.replace(/\s+/g, ' ').trim(),
  })),
  open: document.querySelector('.stage__day')?.textContent?.trim(),
  sentence: document.querySelector('.haus__sentence')?.textContent?.trim(),
}));
console.log('HAUS', JSON.stringify(haus));
await page.screenshot({ path: `${OUT}/390-haus.png` });

// --- /abend --------------------------------------------------------------
await page.goto(BASE + '/abend', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.abend', { timeout: 20000 });
await sleep(400);
const abend = await page.evaluate(() => ({
  open: document.querySelector('.stage__day')?.textContent?.trim(),
  sentence: document.querySelector('.abend__sentence')?.textContent?.trim(),
  rows: document.querySelectorAll('.abendrow').length,
  points: document.querySelector('.abend__points')?.textContent?.trim() ?? null,
}));
console.log('ABEND', JSON.stringify(abend));
await page.screenshot({ path: `${OUT}/390-abend.png` });

// --- /woche --------------------------------------------------------------
await page.goto(BASE + '/woche', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.weekwin', { timeout: 20000 });
await sleep(400);
const woche = await page.evaluate(() => ({
  winner: document.querySelector('.weekwin__name')?.textContent?.trim(),
  rows: Array.from(document.querySelectorAll('.weekrank__row')).map((row) => ({
    name: row.querySelector('.weekrank__name')?.textContent?.trim(),
    points: row.querySelector('.weekrank__points')?.textContent?.trim(),
  })),
}));
console.log('WOCHE', JSON.stringify(woche));
await page.screenshot({ path: `${OUT}/390-woche.png` });

// --- Start: Abend-Kachel -------------------------------------------------
await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.start', { timeout: 20000 });
await sleep(700);
const start = await page.evaluate(() => {
  const tile = document.querySelector('.start__tile--abend');
  if (!tile) return null;
  return {
    value: tile.querySelector('.start__num')?.textContent?.trim(),
    label: tile.querySelector('.start__label')?.textContent?.trim(),
    unit: tile.querySelector('.start__unit')?.textContent?.trim(),
  };
});
console.log('START', JSON.stringify(start));
await page.screenshot({ path: `${OUT}/390-start.png` });

// --- TV: 1920x1080, 1280x720, 900x600 --------------------------------
const setStage = (stage) =>
  page.evaluate(async (s) => {
    const res = await fetch('/api/tv/buehne', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stage: s }),
    });
    return res.status;
  }, stage);

console.log('SET_HAUSHALT', await setStage('haushalt'));

for (const [w, h] of [[1920, 1080], [1280, 720], [900, 600]]) {
  await page.setViewportSize({ width: w, height: h });
  await page.goto(BASE + '/tv/buehne', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.tvh', { timeout: 20000 });
  await sleep(900);
  const tv = await page.evaluate(() => ({
    stage: document.querySelector('.tvb')?.getAttribute('data-stage'),
    sentence: document.querySelector('.tvh__sentence')?.textContent?.trim(),
    people: Array.from(document.querySelectorAll('.tvh__person')).map((row) => ({
      name: row.querySelector('.tvh__name')?.textContent?.trim(),
      points: row.querySelector('.tvh__points')?.textContent?.trim(),
      of: row.querySelector('.tvh__expect')?.textContent?.trim(),
      x: Math.round(row.getBoundingClientRect().left),
      y: Math.round(row.getBoundingClientRect().top),
      w: Math.round(row.getBoundingClientRect().width),
    })),
  }));
  console.log(`TV_${w}x${h}`, JSON.stringify(tv));
  await page.screenshot({ path: `${OUT}/${w}x${h}-tv.png` });
}

console.log('SET_ZURUECK', await setStage('heute'));
await browser.close();
