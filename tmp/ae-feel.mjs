/** Runde AE: Gefühl bei jeder Aktion auf /haus, /verwalten, Start. */
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const BASE = 'http://127.0.0.1:3008';
const OUT = 'screenshots/runde-ae';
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

const anims = (selector) =>
  page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    return el.getAnimations().map((a) => ({
      name: a.animationName ?? a.transitionProperty ?? "?",
      duration: Math.round(Number(a.effect?.getTiming().duration ?? 0)),
      state: a.playState,
    }));
  }, selector);

const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const page = await context.newPage();
await login(page);

// --- /haus: Zählung und Balken vorher -------------------------------------
await page.goto(BASE + '/haus', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.haus__fairpoints', { timeout: 20000 });
await sleep(900);
const before = await page.evaluate(() => {
  const points = Array.from(document.querySelectorAll('.haus__fairpoints')).map((el) => ({
    text: el.textContent,
    target: el.getAttribute('data-count-target'),
    ms: el.getAttribute('data-count-ms'),
  }));
  const bars = Array.from(document.querySelectorAll('.haus__fairbar span')).map((el) => ({
    person: el.getAttribute('data-bar'),
    width: Math.round(el.getBoundingClientRect().width),
  }));
  return { points, bars };
});
console.log('VORHER', JSON.stringify(before));
await page.screenshot({ path: `${OUT}/390-haus-vorher.png` });

// --- Blatt öffnen ---------------------------------------------------------
const firstRow = page.locator('.hausrow__main').first();
const rowId = await page.evaluate(() => document.querySelector('.hausrow')?.getAttribute('data-row'));
await firstRow.click();
await page.waitForSelector('.tasksheet__panel', { timeout: 10000 });
await sleep(120);
console.log('BLATT_ANIM', JSON.stringify(await anims('.tasksheet__panel')));
console.log('BLATT_FADE', JSON.stringify(await anims('.tasksheet')));
await page.screenshot({ path: `${OUT}/390-blatt.png` });

// --- Erledigen ------------------------------------------------------------
const personId = await page.evaluate(() => document.querySelector('.tasksheet__person.is-on')?.textContent?.trim());
const pointsText = await page.evaluate(() => document.querySelector('.tasksheet__meta')?.textContent?.replace(/\s+/g, ' ').trim());
await page.getByRole('button', { name: 'erledigt', exact: true }).click();
await page.waitForSelector('.haus__fly', { timeout: 8000 });
const during = await page.evaluate(() => ({
  fly: document.querySelector('.haus__fly')?.textContent,
  flyAnim: document.querySelector('.haus__fly')?.getAnimations().map((a) => ({
    name: a.animationName,
    duration: Math.round(Number(a.effect?.getTiming().duration ?? 0)),
  })),
  leaving: document.querySelector('.hausrow.is-leaving')?.getAnimations().map((a) => ({
    name: a.animationName,
    duration: Math.round(Number(a.effect?.getTiming().duration ?? 0)),
  })),
}));
console.log('WAEHREND', JSON.stringify(during));
await page.screenshot({ path: `${OUT}/390-haus-fliegt.png` });

await sleep(700);
const after = await page.evaluate((id) => {
  const points = Array.from(document.querySelectorAll('.haus__fairpoints')).map((el) => el.textContent);
  const bars = Array.from(document.querySelectorAll('.haus__fairbar span')).map((el) => ({
    person: el.getAttribute('data-bar'),
    width: Math.round(el.getBoundingClientRect().width),
  }));
  return {
    points,
    bars,
    rowGone: !document.querySelector(`[data-row="${id}"]`),
    flyGone: !document.querySelector('.haus__fly'),
    bump: document.querySelectorAll('.is-bump').length,
  };
}, rowId);
console.log('NACHHER', JSON.stringify(after));
console.log('ERLEDIGT', JSON.stringify({ personId, pointsText, rowId }));
await page.screenshot({ path: `${OUT}/390-haus-nachher.png` });

// --- /verwalten: Punkt 8 px, Schalter Ton --------------------------------
await page.goto(BASE + '/verwalten', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.vw', { timeout: 20000 });
await sleep(500);
const dots = await page.evaluate(() => {
  const list = Array.from(document.querySelectorAll('.vw__dot'));
  return list.map((el) => ({
    on: el.classList.contains('is-on'),
    w: Math.round(el.getBoundingClientRect().width),
  }));
});
console.log('PUNKTE', JSON.stringify(dots));
await page.locator('.vw__track').evaluate((el) => el.scrollTo({ left: el.clientWidth * 3, behavior: 'instant' }));
await sleep(400);
const sound = await page.evaluate(() => {
  const sw = document.querySelector('.vwswitch');
  return {
    exists: Boolean(sw),
    checked: sw?.getAttribute('aria-checked'),
    h: sw ? Math.round(sw.getBoundingClientRect().height) : null,
    text: sw?.textContent?.trim(),
  };
});
console.log('TON', JSON.stringify(sound));
await page.screenshot({ path: `${OUT}/390-verwalten-zugang.png` });
await page.locator('.vwswitch').click();
await sleep(900);
console.log(
  'TON_NACH',
  JSON.stringify(await page.evaluate(() => document.querySelector('.vwswitch')?.getAttribute('aria-checked'))),
);
await page.locator('.vwswitch').click();
await sleep(700);

// --- Start: aktiver Punkt 8 px -------------------------------------------
await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.strip__dot', { timeout: 20000 });
await sleep(600);
console.log(
  'START_PUNKTE',
  JSON.stringify(
    await page.evaluate(() =>
      Array.from(document.querySelectorAll('.strip__dot')).slice(0, 4).map((el) => ({
        on: el.classList.contains('is-on'),
        w: Math.round(el.querySelector('span')?.getBoundingClientRect().width ?? 0),
      })),
    ),
  ),
);
await page.screenshot({ path: `${OUT}/390-start.png` });

// --- Reduzierte Bewegung --------------------------------------------------
const calm = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  reducedMotion: 'reduce',
});
const calmPage = await calm.newPage();
await login(calmPage);
await calmPage.goto(BASE + '/haus', { waitUntil: 'domcontentloaded' });
await calmPage.waitForSelector('.haus__fairpoints', { timeout: 20000 });
await sleep(500);
console.log(
  'RUHE_ZAHL',
  JSON.stringify(
    await calmPage.evaluate(() => {
      const el = document.querySelector('.haus__fairpoints');
      return {
        text: el?.textContent,
        ms: el?.getAttribute('data-count-ms'),
        anims: el?.getAnimations().length,
      };
    }),
  ),
);
const calmRow = await calmPage.evaluate(() => document.querySelector('.hausrow')?.getAttribute('data-row'));
await calmPage.locator('.hausrow__main').first().click();
await calmPage.waitForSelector('.tasksheet__panel', { timeout: 10000 });
await sleep(100);
console.log(
  'RUHE_BLATT',
  JSON.stringify(
    await calmPage.evaluate(() => ({
      panel: document.querySelector('.tasksheet__panel')?.getAnimations().length,
      sheet: document.querySelector('.tasksheet')?.getAnimations().length,
    })),
  ),
);
await calmPage.screenshot({ path: `${OUT}/390-ruhe-blatt.png` });
await calmPage.getByRole('button', { name: 'erledigt', exact: true }).click();
await sleep(900);
console.log(
  'RUHE_NACH',
  JSON.stringify(
    await calmPage.evaluate((id) => ({
      rowGone: !document.querySelector(`[data-row="${id}"]`),
      fly: Boolean(document.querySelector('.haus__fly')),
      leaving: Boolean(document.querySelector('.hausrow.is-leaving')),
    }), calmRow),
  ),
);
await calmPage.screenshot({ path: `${OUT}/390-ruhe-nachher.png` });

// --- TV: Bühne haushalt, Spalte leuchtet 200 ms --------------------------
await page.goto(BASE + '/tv/buehne', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.tvb', { timeout: 20000 });
await sleep(800);
const tv = await page.evaluate(async () => {
  const el = document.querySelector('.tvh__person');
  if (!el) return { stage: document.querySelector('.tvb')?.getAttribute('data-stage'), anims: null };
  el.classList.add('is-bump');
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  return {
    stage: document.querySelector('.tvb')?.getAttribute('data-stage'),
    anims: el.getAnimations().map((a) => ({
      name: a.animationName,
      duration: Math.round(Number(a.effect?.getTiming().duration ?? 0)),
    })),
  };
});
console.log('TV', JSON.stringify(tv));
await page.screenshot({ path: `${OUT}/390-tv-haushalt.png` });

await browser.close();
