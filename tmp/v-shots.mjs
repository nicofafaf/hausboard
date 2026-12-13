/** Runde V: Gerichtsbilder, Band-Taktung, Inspektor und TV belegen. */
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const BASE = 'http://127.0.0.1:3008';
const OUT = 'screenshots/runde-v';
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

// 1) Die drei Nachweis-Seiten.
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  page.on('pageerror', (error) => console.log('pageerror', String(error.message).slice(0, 200)));
  for (const [name, path] of [
    ['60-kategorien', '/dev/teller'],
    ['12-gerichte', '/dev/teller/gerichte'],
    ['gleiches-gericht', '/dev/teller/gleich'],
  ]) {
    const response = await page.goto(BASE + path, { waitUntil: 'networkidle' });
    await sleep(500);
    await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
    const info = await page.evaluate(() => ({
      h: document.documentElement.scrollHeight,
      cells: document.querySelectorAll('.dev__cell').length,
      cards: document.querySelectorAll('.dev__card').length,
      same: document.querySelectorAll('.dev__same .dev__art').length,
    }));
    console.log(name, response?.status(), JSON.stringify(info));
  }
  await context.close();
}

// 2) Handy: Pack öffnen, Band messen, Fan, Inspektor.
let sessionCode = null;
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  page.on('pageerror', (error) => console.log('pageerror', String(error.message).slice(0, 200)));
  await login(page);
  await page.goto(BASE + '/packs', { waitUntil: 'domcontentloaded' });
  await sleep(1500);
  await page.screenshot({ path: `${OUT}/390-packs.png` });
  const code = await page.locator('.packs__tv strong').innerText().catch(() => '');
  sessionCode = code.replace(/\D/g, '').slice(0, 4);
  console.log('session', sessionCode);

  await page.locator('.packs__rip').click();
  await page.getByRole('button', { name: 'Sieben Karten ansehen', exact: true }).waitFor({ state: 'visible', timeout: 20000 });
  await sleep(300);

  await page.evaluate(() => {
    window.__snapAt = null;
    const start = performance.now();
    new MutationObserver(() => {
      if (window.__snapAt === null && document.querySelector('.band__slot.is-snapped')) {
        window.__snapAt = Math.round(performance.now() - start);
      }
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });
  });
  const t0 = Date.now();
  await page.getByRole('button', { name: 'Sieben Karten ansehen', exact: true }).click();
  await sleep(1200);
  await page.screenshot({ path: `${OUT}/390-band.png` });
  const bandInfo = await page.evaluate(() => {
    const band = document.querySelector('.band');
    return {
      start: band?.getAttribute('data-band-start'),
      snap: band?.getAttribute('data-band-snap'),
      step: band?.getAttribute('data-band-step'),
      hold: band?.getAttribute('data-band-hold'),
      slots: document.querySelectorAll('.band__slot').length,
      targetWidth: Math.round(document.querySelector('.band__slot.is-target')?.getBoundingClientRect().width ?? 0),
      bandWidth: Math.round(band?.getBoundingClientRect().width ?? 0),
    };
  });
  await page.waitForSelector('.band__slot.is-snapped', { timeout: 10000 });
  const snapElapsed = Date.now() - t0;
  const snapAt = await page.evaluate(() => window.__snapAt);
  console.log('band', JSON.stringify(bandInfo), 'snapElapsed', snapElapsed, 'snapAt', snapAt);

  await page.waitForSelector('.reveal__fan', { timeout: 50000 });
  await sleep(500);
  await page.screenshot({ path: `${OUT}/390-fan.png`, fullPage: true });
  const fanInfo = await page.evaluate(() => ({
    cards: document.querySelectorAll('.reveal__fan > li').length,
    pageH: document.documentElement.scrollHeight,
    viewportH: window.innerHeight,
    scroll: document.documentElement.scrollHeight > window.innerHeight + 1,
    lastWidth: Math.round(document.querySelector('.reveal__fan li.is-final')?.getBoundingClientRect().width ?? 0),
  }));
  console.log('fan', JSON.stringify(fanInfo));

  await page.locator('.reveal__fanbtn').first().click();
  await page.waitForSelector('.dishsheet__panel', { timeout: 5000 });
  await sleep(400);
  await page.screenshot({ path: `${OUT}/390-inspektor.png` });
  const sheetInfo = await page.evaluate(() => {
    const panel = document.querySelector('.dishsheet__panel');
    const r = panel?.getBoundingClientRect();
    return {
      h: Math.round(r?.height ?? 0),
      viewportH: window.innerHeight,
      scroll: panel ? panel.scrollHeight > panel.clientHeight + 1 : null,
      buttons: document.querySelectorAll('.dishsheet__actions button').length,
    };
  });
  console.log('sheet', JSON.stringify(sheetInfo));
  await context.close();
}

// 3) TV: dieselben sieben Karten, 1280 und 1920.
if (sessionCode) {
  const names = [
    'Bohnensuppe',
    'Lasagne',
    'Griechischer Salat',
    'Forelle Müllerin',
    'Pfannkuchen',
    'Pilzrahmschnitzel',
    'Kartoffelgratin',
  ];
  const kinds = [
    ['Suppe', 'suppe'],
    ['Lasagne', 'lasagne'],
    ['Salat', 'salat'],
    ['Fisch', 'fisch'],
    ['Pfannkuchen', 'pfannkuchen'],
    ['Schnitzel', 'schnitzel'],
    ['Gratin', 'gratin'],
  ];
  const tiers = ['bronze', 'silber', 'gold', 'prisma', 'gold', 'silber', 'prisma'];
  const accents = ['#c9a227', '#e2c04d', '#a8831a', '#f2efe9', '#7a3f2a', '#5f6b3a', '#d8d2c4'];
  const cards = names.map((name, index) => ({
    recipeId: `tv-${index + 1}`,
    name,
    stage: 'alltag',
    tier: tiers[index],
    isNew: true,
    duplicate: false,
    timeMinutes: 30 + index * 5,
    category: kinds[index][0],
    categoryId: kinds[index][1],
    accent: accents[index],
    garnishIndex: index % 5,
    hash: index + 1,
    ingredients: [
      { name: 'Zutat A', quantity: '500 g' },
      { name: 'Zutat B', quantity: '2' },
    ],
    portions: 4,
    serial: `TV-2026-KW50-${String(index + 1).padStart(2, '0')}`,
  }));

  const post = await fetch(`${BASE}/api/packs/session/${sessionCode}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ phase: 'offen', progress: 1, cards }),
  });
  console.log('tv post', post.status, (await post.text()).slice(0, 200));

  for (const [w, h] of [[1280, 720], [1920, 1080]]) {
    const context = await browser.newContext({ viewport: { width: w, height: h } });
    const page = await context.newPage();
    page.on('pageerror', (error) => console.log('tv pageerror', String(error.message).slice(0, 200)));
    await page.goto(`${BASE}/packs/tv?code=${sessionCode}`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.packtv__fan', { timeout: 20000 });
    await sleep(800);
    await page.screenshot({ path: `${OUT}/tv-${w}.png` });
    const info = await page.evaluate(() => {
      const cards = [...document.querySelectorAll('.packtv__fan > li')].map((el) => {
        const r = el.getBoundingClientRect();
        return {
          x: Math.round(r.x),
          y: Math.round(r.y),
          w: Math.round(r.width),
          h: Math.round(r.height),
          right: Math.round(r.right),
          bottom: Math.round(r.bottom),
        };
      });
      const overlaps = [];
      for (let i = 0; i < cards.length; i += 1) {
        for (let j = i + 1; j < cards.length; j += 1) {
          const a = cards[i];
          const b = cards[j];
          if (a.x < b.right && b.x < a.right && a.y < b.bottom && b.y < a.bottom) {
            overlaps.push([i, j]);
          }
        }
      }
      return {
        viewport: [window.innerWidth, window.innerHeight],
        cards,
        overlaps,
        overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
        overflowY: document.documentElement.scrollHeight > window.innerHeight + 1,
      };
    });
    console.log(`tv ${w}`, JSON.stringify(info));
    await context.close();
  }
}

await browser.close();
