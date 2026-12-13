/** Runde W: Startbild, Streifen, sechs Dauern, TV-Namen. */
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const BASE = 'http://127.0.0.1:3008';
const OUT = 'screenshots/runde-w';
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});

const ANIM_INIT = () => {
  window.__anim = {};
  const key = (e) =>
    `${e.animationName}|${e.target.getAttribute?.('data-anim') || e.target.className || e.target.tagName}`;
  document.addEventListener(
    'animationstart',
    (e) => {
      window.__anim[key(e)] = { start: performance.now() };
    },
    true,
  );
  document.addEventListener(
    'animationend',
    (e) => {
      const entry = window.__anim[key(e)];
      if (entry) entry.ms = Math.round(performance.now() - entry.start);
    },
    true,
  );
};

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

const rect = `(el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; }`;

// --- 1) Handy 390x844 ------------------------------------------------------
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.addInitScript(ANIM_INIT);
  page.on('pageerror', (e) => console.log('pageerror', String(e.message).slice(0, 160)));
  await login(page);
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  await sleep(1500);
  await page.screenshot({ path: `${OUT}/390-heute.png` });

  const info = await page.evaluate(() => {
    const r = (el) => {
      const b = el.getBoundingClientRect();
      return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) };
    };
    const q = (s) => document.querySelector(s);
    return {
      scrollH: document.documentElement.scrollHeight,
      viewportH: window.innerHeight,
      hero: q('.start__hero') ? r(q('.start__hero')) : null,
      day: q('.start__day')?.textContent,
      item: q('.start__itemtitle')?.textContent,
      hint: q('.start__itemhint')?.textContent,
      tiles: [...document.querySelectorAll('.start__tile')].map((el) => ({
        label: el.querySelector('.start__label')?.textContent,
        value: el.querySelector('.start__num')?.textContent,
        target: el.querySelector('.start__num')?.getAttribute('data-count-target'),
        active: el.classList.contains('is-active'),
        ...r(el),
      })),
      strips: [...document.querySelectorAll('.strip')].map((el) => ({
        title: el.querySelector('.strip__title')?.textContent,
        cards: el.querySelectorAll('.strip__card').length,
        dots: el.querySelectorAll('.strip__dot').length,
        ...r(el),
      })),
      countMs: [...document.querySelectorAll('.start__num')].map((el) => el.getAttribute('data-count-ms')),
      anim: window.__anim,
      durations: [...document.querySelectorAll('[data-anim]')].map((el) => ({
        anim: el.getAttribute('data-anim'),
        ms: el.getAnimations().map((a) => a.effect.getTiming().duration),
      })),
    };
  });
  console.log('phone', JSON.stringify(info));

  // Wischen: erster Streifen, zweite Karte.
  await page.locator('.strip__track').first().evaluate((el) => el.scrollTo({ left: el.clientWidth, behavior: 'instant' }));
  await sleep(400);
  const swipe = await page.evaluate(() => {
    const strip = document.querySelector('.strip');
    return {
      dots: [...strip.querySelectorAll('.strip__dot')].map((d) => d.classList.contains('is-on')),
      scrollLeft: Math.round(strip.querySelector('.strip__track').scrollLeft),
      width: Math.round(strip.querySelector('.strip__track').clientWidth),
    };
  });
  console.log('swipe', JSON.stringify(swipe));
  await page.screenshot({ path: `${OUT}/390-heute-streifen.png` });
  await context.close();
}

// --- 2) TV 1280 und 1920 ---------------------------------------------------
for (const [w, h] of [[1280, 720], [1920, 1080]]) {
  const context = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await context.newPage();
  await page.addInitScript(ANIM_INIT);
  page.on('pageerror', (e) => console.log('pageerror', String(e.message).slice(0, 160)));
  await login(page);
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  await sleep(1500);
  await page.screenshot({ path: `${OUT}/tv-${w}-heute.png` });
  const info = await page.evaluate(() => {
    const size = (sel) => {
      const el = document.querySelector(sel);
      return el ? Math.round(parseFloat(getComputedStyle(el).fontSize)) : null;
    };
    const r = (el) => {
      const b = el.getBoundingClientRect();
      return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), bottom: Math.round(b.bottom) };
    };
    return {
      viewport: [window.innerWidth, window.innerHeight],
      scrollH: document.documentElement.scrollHeight,
      overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
      overflowY: document.documentElement.scrollHeight > window.innerHeight + 1,
      fonts: {
        brand: size('.start__brand'),
        date: size('.start__date'),
        day: size('.start__day'),
        item: size('.start__itemtitle'),
        hint: size('.start__itemhint'),
        label: size('.start__label'),
        unit: size('.start__unit'),
        num: size('.start__num'),
        stripTitle: size('.strip__title'),
        cardTitle: size('.strip__cardtitle'),
        cardMeta: size('.strip__cardmeta'),
      },
      hero: r(document.querySelector('.start__hero')),
      tiles: [...document.querySelectorAll('.start__tile')].map(r),
      strips: [...document.querySelectorAll('.strip')].map(r),
      anim: window.__anim,
      durations: [...document.querySelectorAll('[data-anim]')].map((el) => ({
        anim: el.getAttribute('data-anim'),
        ms: el.getAnimations().map((a) => a.effect.getTiming().duration),
      })),
    };
  });
  console.log(`tv ${w}`, JSON.stringify(info));
  await context.close();
}

// --- 3) Band und TV-Namen --------------------------------------------------
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await login(page);
  await page.goto(BASE + '/packs', { waitUntil: 'domcontentloaded' });
  await sleep(1500);
  const code = (await page.locator('.packs__tv strong').innerText().catch(() => '')).replace(/\D/g, '').slice(0, 4);
  await page.locator('.packs__rip').click();
  await page.getByRole('button', { name: 'Sieben Karten ansehen', exact: true }).waitFor({ state: 'visible', timeout: 20000 });
  await page.evaluate(() => {
    window.__snapAt = null;
    const start = performance.now();
    new MutationObserver(() => {
      if (window.__snapAt === null && document.querySelector('.band__slot.is-snapped')) {
        window.__snapAt = Math.round(performance.now() - start);
      }
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });
  });
  await page.getByRole('button', { name: 'Sieben Karten ansehen', exact: true }).click();
  await page.waitForSelector('.band__slot.is-snapped', { timeout: 12000 });
  const band = await page.evaluate(() => {
    const el = document.querySelector('.band');
    return {
      start: el?.getAttribute('data-band-start'),
      snap: el?.getAttribute('data-band-snap'),
      hold: el?.getAttribute('data-band-hold'),
      snapAt: window.__snapAt,
      ingredients: [...document.querySelectorAll('.band__slot.is-target .dishcard__ingredients li')].map((li) => li.textContent),
    };
  });
  console.log('band', JSON.stringify(band));
  await page.screenshot({ path: `${OUT}/390-band.png` });

  // Sieben Karten mit langen Namen an den TV.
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
  const cards = names.map((name, index) => ({
    recipeId: `w-${index + 1}`,
    name,
    stage: 'alltag',
    tier: ['bronze', 'silber', 'gold', 'prisma', 'gold', 'silber', 'prisma'][index],
    isNew: true,
    duplicate: false,
    timeMinutes: 30 + index * 5,
    category: kinds[index][0],
    categoryId: kinds[index][1],
    accent: ['#c9a227', '#e2c04d', '#a8831a', '#f2efe9', '#7a3f2a', '#5f6b3a', '#d8d2c4'][index],
    garnishIndex: index % 5,
    hash: index + 1,
    ingredients: [],
    portions: 4,
    serial: `TV-2026-KW50-${String(index + 1).padStart(2, '0')}`,
  }));
  const post = await fetch(`${BASE}/api/packs/session/${code}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ phase: 'offen', progress: 1, cards }),
  });
  console.log('tv post', post.status);
  await context.close();

  const tvContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const tvPage = await tvContext.newPage();
  await tvPage.goto(`${BASE}/packs/tv?code=${code}`, { waitUntil: 'domcontentloaded' });
  await tvPage.waitForSelector('.packtv__fan', { timeout: 20000 });
  await sleep(900);
  await tvPage.screenshot({ path: `${OUT}/tv-1280-karten.png` });
  const tvInfo = await tvPage.evaluate(() => {
    const names = [...document.querySelectorAll('.packtv__fan .dishcard__name')].map((el) => ({
      text: el.textContent,
      clamped: el.scrollHeight > el.clientHeight + 1,
      h: Math.round(el.getBoundingClientRect().height),
      font: Math.round(parseFloat(getComputedStyle(el).fontSize)),
    }));
    const ing = [...document.querySelectorAll('.packtv__fan .dishcard__ingredients li')].length;
    return {
      names,
      ingredients: ing,
      overflowY: document.documentElement.scrollHeight > window.innerHeight + 1,
      overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
    };
  });
  console.log('tv cards', JSON.stringify(tvInfo));
  await tvContext.close();
}

await browser.close();
