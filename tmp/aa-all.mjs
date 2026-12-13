/** Runde AA: ein Lauf je Zustand. TAG 1830 | 1905 | leer */
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const BASE = 'http://127.0.0.1:3008';
const OUT = 'screenshots/runde-aa';
const TAG = process.argv[2] ?? '1830';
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
page.on('pageerror', (e) => console.log('pageerror', String(e.message).slice(0, 160)));
await login(page);

const start = await page.evaluate(() => {
  const q = (s) => document.querySelector(s);
  const grid = q('.start__grid');
  return {
    scrollH: document.documentElement.scrollHeight,
    viewportH: window.innerHeight,
    tiles: [...document.querySelectorAll('.start__tile')].map((el) => el.innerText.replace(/\n/g, ' ')),
    columns: grid ? getComputedStyle(grid).gridTemplateColumns : null,
    tileH: q('.start__tile') ? Math.round(q('.start__tile').getBoundingClientRect().height) : null,
  };
});
console.log('START', TAG, JSON.stringify(start));
await page.screenshot({ path: `${OUT}/390-start-${TAG}.png` });

await page.goto(BASE + '/abend', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.abend', { timeout: 20000 });
await sleep(700);
const abend = await page.evaluate(() => {
  const q = (s) => document.querySelector(s);
  const rows = q('.abend__rows');
  return {
    scrollH: document.documentElement.scrollHeight,
    viewportH: window.innerHeight,
    sentence: q('.abend__sentence')?.textContent.trim(),
    count: document.querySelectorAll('.abendrow').length,
    rowH: q('.abendrow') ? Math.round(q('.abendrow').getBoundingClientRect().height) : null,
    list: rows ? { client: rows.clientHeight, scroll: rows.scrollHeight } : null,
    buttons: [...document.querySelectorAll('.abend__actions > *')].map((el) => ({
      t: el.textContent.trim(),
      h: Math.round(el.getBoundingClientRect().height),
      main: el.className.includes('btn') && !el.className.includes('quiet'),
    })),
  };
});
console.log('ABEND', TAG, JSON.stringify(abend, null, 1));
await page.screenshot({ path: `${OUT}/390-abend-${TAG}.png` });

if (TAG === 'leer' || TAG === '1905') {
  await page.goto(BASE + '/haus', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.haus', { timeout: 20000 });
  await sleep(600);
  const zero = await page.evaluate(() => {
    const q = (s) => document.querySelector(s);
    const list = q('.haus__list');
    const zero = document.querySelector('.haus__zero');
    const main = document.querySelector('.detail__main');
    if (main) main.scrollTop = 0;
    if (zero) list.scrollTop = list.scrollTop + zero.getBoundingClientRect().top - list.getBoundingClientRect().top - 8;
    else list.scrollTop = list.scrollHeight;
    return {
      zeroTitle: q('.haus__zerotitle')?.textContent.trim() ?? null,
      zeroRows: document.querySelectorAll('.haus__zero .hausrow').length,
      scoredRows: document.querySelectorAll('.haus__rows')[0]?.children.length ?? null,
    };
  });
  await sleep(400);
  await page.screenshot({ path: `${OUT}/390-haus-ohne-punkte-${TAG}.png` });
  console.log('HAUS', JSON.stringify(zero));
}

await browser.close();
