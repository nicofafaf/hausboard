/** Runde AG: TV sofort aktuell, Maße bei 900x600 / 1280x720 / 1920x1080. */
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const BASE = 'http://127.0.0.1:3008';
const OUT = 'screenshots/runde-ag';
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const phone = await context.newPage();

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
await login(phone);

const setStage = (stage) =>
  phone.evaluate(async (s) => {
    const res = await fetch('/api/tv/buehne', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stage: s }),
    });
    return res.status;
  }, stage);
console.log('SET_HAUSHALT', await setStage('haushalt'));

const tv = await context.newPage();

const metrics = () =>
  tv.evaluate(() => {
    const rect = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
    };
    const scene = document.querySelector('.tvb__scene');
    const stage = document.querySelector('.tvh');
    const sentence = document.querySelector('.tvh__sentence');
    const tasks = Array.from(document.querySelectorAll('.tvh__task'));
    const last = tasks[tasks.length - 1]?.getBoundingClientRect() ?? null;
    return {
      viewport: [window.innerWidth, window.innerHeight],
      stage: rect('.tvh'),
      head: rect('.tvh__head'),
      sentence: rect('.tvh__sentence'),
      sentenceFont: sentence ? getComputedStyle(sentence).fontSize : null,
      people: Array.from(document.querySelectorAll('.tvh__person')).map((el) => {
        const r = el.getBoundingClientRect();
        return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width) };
      }),
      tasks: tasks.length,
      lastTaskBottom: last ? Math.round(last.bottom) : null,
      sceneScroll: scene ? [scene.scrollHeight, scene.clientHeight] : null,
      stageScroll: stage ? [stage.scrollHeight, stage.clientHeight] : null,
      bodyOverflow: getComputedStyle(document.body).overflow,
    };
  });

for (const [w, h] of [[1920, 1080], [1280, 720], [900, 600]]) {
  await tv.setViewportSize({ width: w, height: h });
  await tv.goto(BASE + '/tv/buehne', { waitUntil: 'domcontentloaded' });
  await tv.waitForSelector('.tvh', { timeout: 20000 });
  await sleep(1200);
  console.log(`MASS_${w}x${h}`, JSON.stringify(await metrics()));
  await tv.screenshot({ path: `${OUT}/${w}x${h}-tv.png` });
}

// --- Live: Erledigung auf dem Handy, Zeit bis zur Änderung am TV -------------
await tv.setViewportSize({ width: 1920, height: 1080 });
await tv.goto(BASE + '/tv/buehne', { waitUntil: 'domcontentloaded' });
await tv.waitForSelector('.tvh', { timeout: 20000 });
await sleep(1200);
const timeOrigin = await tv.evaluate(() => performance.timeOrigin);
const before = await tv.evaluate(() =>
  Array.from(document.querySelectorAll('.tvh__person')).map((el) => ({
    name: el.querySelector('.tvh__name')?.textContent?.trim(),
    points: el.querySelector('.tvh__points')?.textContent?.trim(),
  })),
);
console.log('TV_VORHER', JSON.stringify(before));

await phone.goto(BASE + '/haus', { waitUntil: 'domcontentloaded' });
await phone.waitForSelector('.hausrow__main', { timeout: 20000 });
await sleep(600);
const rowTitle = await phone.evaluate(() => document.querySelector('.hausrow__title')?.textContent?.trim());
const rowPoints = await phone.evaluate(() => document.querySelector('.hausrow__points')?.textContent?.trim());
await phone.locator('.hausrow__main').first().click();
await phone.waitForSelector('.tasksheet__panel', { timeout: 10000 });
await sleep(400);
const person = await phone.evaluate(() => document.querySelector('.tasksheet__person.is-on .tasksheet__name')?.textContent?.trim());

const start = Date.now();
await phone.getByRole('button', { name: 'erledigt', exact: true }).click();
// Auf dem TV warten, bis sich die Punkte der Person geändert haben.
await tv.waitForFunction(
  (oldText) => {
    const el = document.querySelector('.tvh__person .tvh__points');
    return el && el.textContent?.trim() !== oldText;
  },
  before[0].points,
  { timeout: 8000 },
);
const ms = Date.now() - start;
const after = await tv.evaluate(() =>
  Array.from(document.querySelectorAll('.tvh__person')).map((el) => ({
    name: el.querySelector('.tvh__name')?.textContent?.trim(),
    points: el.querySelector('.tvh__points')?.textContent?.trim(),
    bump: el.classList.contains('is-bump'),
  })),
);
const timeOriginAfter = await tv.evaluate(() => performance.timeOrigin);
console.log(
  'LIVE',
  JSON.stringify({ rowTitle, rowPoints, person, ms, before, after, reload: timeOrigin !== timeOriginAfter }),
);
await tv.screenshot({ path: `${OUT}/1920-live-nach-erledigung.png` });

// Bleibt es danach still? 3 Sekunden ohne Änderung.
const stillBefore = await tv.evaluate(() => document.querySelector('.tvh__points')?.textContent);
await sleep(3000);
const stillAfter = await tv.evaluate(() => document.querySelector('.tvh__points')?.textContent);
console.log('STILL', JSON.stringify({ stillBefore, stillAfter }));

console.log('SET_ZURUECK', await setStage('heute'));
await browser.close();
