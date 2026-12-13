/** Runde Y: Kochbuch bei 390x844, drei Filter, fehlende Zutaten, Inspektor. */
import { chromium } from 'playwright-core';
import { PrismaClient } from '@prisma/client';
import fs from 'node:fs';

const BASE = 'http://127.0.0.1:3008';
const OUT = 'screenshots/runde-y';
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const prisma = new PrismaClient();
const countItems = async () => prisma.shoppingItem.count({ where: { deletedAt: null } });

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
await page.goto(BASE + '/essen/sammlung', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.koch', { timeout: 20000 });
await sleep(700);
await page.screenshot({ path: `${OUT}/390-kann.png` });

const measure = () =>
  page.evaluate(() => {
    const r = (el) => {
      const b = el.getBoundingClientRect();
      return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) };
    };
    const q = (s) => document.querySelector(s);
    const size = (s) => {
      const el = q(s);
      return el ? Math.round(parseFloat(getComputedStyle(el).fontSize)) : null;
    };
    const list = q('.koch__listwrap');
    return {
      scrollH: document.documentElement.scrollHeight,
      viewportH: window.innerHeight,
      listScroll: list ? { client: list.clientHeight, scroll: list.scrollHeight } : null,
      rows: document.querySelectorAll('.kochrow').length,
      tabs: document.querySelectorAll('.koch__tab').length,
      chips: [...document.querySelectorAll('.koch__chip')].map((el) => el.textContent.trim()),
      activeChip: q('.koch__chip.is-active')?.textContent.trim(),
      firstRow: q('.kochrow') ? r(q('.kochrow')) : null,
      firstMark: q('.kochrow__mark') ? { text: q('.kochrow__mark').textContent.trim(), ...r(q('.kochrow__mark')) } : null,
      tab: q('.koch__tab') ? r(q('.koch__tab')) : null,
      fonts: {
        title: size('.koch__title'),
        name: size('.kochrow__name'),
        meta: size('.kochrow__meta'),
        mark: size('.kochrow__mark'),
        chip: size('.koch__chip'),
        tab: size('.koch__tab'),
      },
      hint: q('.koch__hint')?.textContent.trim(),
      count: q('.koch__count')?.textContent.trim(),
    };
  });

console.log('kann', JSON.stringify(await measure()));

// Filter „Fehlt was“
await page.locator('.koch__chip').nth(1).click();
await page.waitForLoadState('domcontentloaded');
await sleep(600);
await page.screenshot({ path: `${OUT}/390-fehlt.png` });
console.log('fehlt', JSON.stringify(await measure()));

// Erste fehlende Zutaten öffnen.
const before = await countItems();
await page.locator('.kochrow__mark.is-fehlt').first().click();
await page.waitForSelector('.kochsheet', { timeout: 10000 });
await sleep(400);
const sheet = await page.evaluate(() => ({
  name: document.querySelector('.kochsheet__name')?.textContent,
  missing: [...document.querySelectorAll('.kochsheet__list li')].map((li) => li.textContent),
  button: document.querySelector('.kochsheet__btn')?.textContent,
}));
console.log('sheet', JSON.stringify(sheet));
await page.screenshot({ path: `${OUT}/390-fehlt-blatt.png` });

await page.locator('.kochsheet__btn').click();
await page.waitForSelector('.kochsheet__msg', { timeout: 15000 });
await sleep(600);
const after = await countItems();
const msg1 = await page.locator('.kochsheet__msg').innerText();
console.log('add1', JSON.stringify({ before, after, msg: msg1 }));
await page.screenshot({ path: `${OUT}/390-fehlt-eingetragen.png` });

// Zweiter Tipp: nichts doppelt.
await page.locator('.kochsheet__btn').click();
await sleep(1200);
const after2 = await countItems();
const msg2 = await page.locator('.kochsheet__msg').innerText();
console.log('add2', JSON.stringify({ after2, msg: msg2 }));

await page.keyboard.press('Escape');
await sleep(300);

// Filter „Alles“
await page.locator('.koch__chip').nth(2).click();
await page.waitForLoadState('domcontentloaded');
await sleep(600);
await page.screenshot({ path: `${OUT}/390-alles.png` });
console.log('alles', JSON.stringify(await measure()));

// Inspektor: erste Zeile.
await page.locator('.kochrow__main').first().click();
await page.waitForSelector('.dishsheet', { timeout: 10000 });
await sleep(500);
const inspector = await page.evaluate(() => ({
  name: document.querySelector('.dishsheet__name')?.textContent,
  avail: document.querySelector('.dishsheet__avail')?.textContent,
}));
console.log('inspector', JSON.stringify(inspector));
await page.screenshot({ path: `${OUT}/390-inspektor.png` });
await page.keyboard.press('Escape');
await sleep(300);

// Kategorie-Reiter: erste Kategorie nach „Alle“.
await page.locator('.koch__tab').nth(1).click();
await page.waitForLoadState('domcontentloaded');
await sleep(600);
await page.screenshot({ path: `${OUT}/390-kategorie.png` });
console.log('kategorie', JSON.stringify(await measure()));

// 1280 und 1920.
for (const [w, h] of [[1280, 720], [1920, 1080]]) {
  await page.setViewportSize({ width: w, height: h });
  await sleep(500);
  await page.screenshot({ path: `${OUT}/tv-${w}-kochbuch.png` });
  const wide = await page.evaluate(() => ({
    overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
    overflowY: document.documentElement.scrollHeight > window.innerHeight + 1,
    rows: document.querySelectorAll('.kochrow').length,
  }));
  console.log('wide', w, JSON.stringify(wide));
}

await browser.close();
await prisma.$disconnect();
