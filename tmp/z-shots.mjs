/** Runde Z: Haus bei 390x844, Aufgabe erledigen, /woche-Rückblick. */
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const BASE = 'http://127.0.0.1:3008';
const OUT = 'screenshots/runde-z';
fs.mkdirSync(OUT, { recursive: true });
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
    await sleep(120);
  }
  await page.getByRole('button', { name: 'Code bestätigen', exact: true }).first().click();
  await sleep(2200);
}

const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await context.newPage();
page.on('pageerror', (e) => console.log('pageerror', String(e.message).slice(0, 200)));
await login(page);

const readHaus = () =>
  page.evaluate(() => {
    const r = (el) => {
      const b = el.getBoundingClientRect();
      return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) };
    };
    const q = (s) => document.querySelector(s);
    const list = q('.haus__list');
    return {
      scrollH: document.documentElement.scrollHeight,
      bodyScroll: document.body.scrollHeight,
      viewportH: window.innerHeight,
      truth: q('.haus__truthline')?.textContent.trim(),
      bars: [...document.querySelectorAll('.haus__bar')].map((el) => ({
        h: Math.round(el.getBoundingClientRect().height),
        top: el.classList.contains('is-top'),
      })),
      fair: [...document.querySelectorAll('.haus__fairrow')].map((el) => el.textContent.trim()),
      fairWidths: [...document.querySelectorAll('.haus__fairbar span')].map((el) => Math.round(el.getBoundingClientRect().width)),
      sentence: q('.haus__sentence')?.textContent.trim(),
      rows: [...document.querySelectorAll('.hausrow')].map((el) => el.textContent.trim().slice(0, 80)),
      rowH: q('.hausrow__main') ? r(q('.hausrow__main')).h : null,
      list: list ? { client: list.clientHeight, scroll: list.scrollHeight, overflow: getComputedStyle(list).overflowY } : null,
      mainOverflow: q('.detail__main') ? getComputedStyle(q('.detail__main')).overflowY : null,
      footerBottom: q('.shellbar') ? Math.round(q('.shellbar').getBoundingClientRect().bottom) : null,
    };
  });

await page.goto(BASE + '/haus', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.haus', { timeout: 20000 });
await sleep(800);
const before = await readHaus();
console.log('VORHER', JSON.stringify(before, null, 1));
await page.screenshot({ path: `${OUT}/390-haus.png` });

await page.locator('.hausrow__main').first().click();
await page.waitForSelector('.tasksheet__panel', { timeout: 10000 });
await sleep(400);
const sheet = await page.evaluate(() => {
  const q = (s) => document.querySelector(s);
  const btn = q('.tasksheet__done');
  const b = btn.getBoundingClientRect();
  return {
    title: q('.tasksheet__title')?.textContent.trim(),
    meta: q('.tasksheet__meta')?.textContent.trim(),
    people: [...document.querySelectorAll('.tasksheet__person')].map((el) => el.textContent.trim()),
    doneH: Math.round(b.height),
    doneW: Math.round(b.width),
    panelBottom: Math.round(q('.tasksheet__panel').getBoundingClientRect().bottom),
    personMinH: Math.round(q('.tasksheet__person').getBoundingClientRect().height),
    pageScroll: document.documentElement.scrollHeight,
  };
});
console.log('BLATT', JSON.stringify(sheet, null, 1));
await page.screenshot({ path: `${OUT}/390-blatt.png` });

// Lukas wählen und erledigen.
await page.getByRole('button', { name: /Lukas/ }).click();
await sleep(200);
await page.locator('.tasksheet__done').click();
await page.waitForSelector('.tasksheet__msg', { timeout: 15000 });
await sleep(300);
const msg = await page.locator('.tasksheet__msg').textContent();
console.log('MELDUNG', msg);
await page.screenshot({ path: `${OUT}/390-erledigt.png` });

await page.keyboard.press('Escape');
await sleep(1800);
const after = await readHaus();
console.log('NACHHER', JSON.stringify(after, null, 1));
await page.screenshot({ path: `${OUT}/390-haus-nachher.png` });

await page.goto(BASE + '/woche', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.wreview', { timeout: 20000 });
await sleep(800);
const week = await page.evaluate(() => {
  const q = (s) => document.querySelector(s);
  return {
    scrollH: document.documentElement.scrollHeight,
    review: q('.wreview')?.innerText.slice(0, 500),
    toggleH: Math.round(q('.wreview__toggle').getBoundingClientRect().height),
  };
});
console.log('WOCHE', JSON.stringify(week, null, 1));
await page.screenshot({ path: `${OUT}/390-woche.png` });

await page.locator('.wreview__toggle').click();
await sleep(500);
const weeks = await page.evaluate(() => ({
  blocks: document.querySelectorAll('.wreview__week').length,
  bars: document.querySelectorAll('.wreview__bar').length,
  text: document.querySelector('.wreview__weeks')?.innerText.slice(0, 400),
}));
console.log('VIER WOCHEN', JSON.stringify(weeks, null, 1));
await page.screenshot({ path: `${OUT}/390-woche-vier.png`, fullPage: true });

await browser.close();
