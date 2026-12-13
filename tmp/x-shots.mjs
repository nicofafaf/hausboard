/** Runde X: TV-Bühne, fünf Zustände, Wechselzeit, Handy-Streifen. */
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const BASE = 'http://127.0.0.1:3008';
const OUT = 'screenshots/runde-x';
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

const STAGES = [
  ['heute', 'Heute'],
  ['essen', 'Essen'],
  ['haushalt', 'Haushalt'],
  ['spiele', 'Spiele'],
  ['pause', 'Pause'],
];

// --- Handy 390x844 ---------------------------------------------------------
const phoneCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const phone = await phoneCtx.newPage();
phone.on('pageerror', (e) => console.log('phone pageerror', String(e.message).slice(0, 160)));
await login(phone);
await phone.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
await sleep(1600);
await phone.screenshot({ path: `${OUT}/390-heute.png` });

const phoneInfo = await phone.evaluate(() => {
  const r = (el) => {
    const b = el.getBoundingClientRect();
    return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) };
  };
  const q = (s) => document.querySelector(s);
  return {
    scrollH: document.documentElement.scrollHeight,
    viewportH: window.innerHeight,
    hero: q('.start__hero') ? r(q('.start__hero')) : null,
    item: q('.start__itemtitle')?.textContent,
    hint: q('.start__itemhint')?.textContent,
    tv: q('.start__tv') ? r(q('.start__tv')) : null,
    buttons: [...document.querySelectorAll('.start__tvbtn')].map((el) => ({
      text: el.textContent,
      ...r(el),
    })),
    strips: [...document.querySelectorAll('.strip')].map((el) => ({
      title: el.querySelector('.strip__title')?.textContent,
      cards: [...el.querySelectorAll('.strip__card')].map((c) => ({
        title: c.querySelector('.strip__cardtitle')?.textContent,
        meta: c.querySelector('.strip__cardmeta')?.textContent,
        h: Math.round(c.getBoundingClientRect().height),
      })),
      ...r(el),
    })),
    tiles: [...document.querySelectorAll('.start__tile')].map((el) => ({
      label: el.querySelector('.start__label')?.textContent,
      value: el.querySelector('.start__num')?.textContent,
    })),
  };
});
console.log('phone', JSON.stringify(phoneInfo));

// --- TV 1280x720 -----------------------------------------------------------
const tvCtx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const tv = await tvCtx.newPage();
tv.on('pageerror', (e) => console.log('tv pageerror', String(e.message).slice(0, 160)));
await login(tv);
await tv.goto(BASE + '/tv/buehne', { waitUntil: 'domcontentloaded' });
await tv.waitForSelector('.tvb', { timeout: 20000 });
await sleep(900);

const initial = await tv.evaluate(() => document.querySelector('.tvb')?.dataset.stage);
console.log('tv initial', initial);

const timings = [];
for (const [stage, label] of STAGES) {
  const t0 = Date.now();
  await phone.getByRole('button', { name: label, exact: true }).click();
  await tv.waitForFunction(
    (s) => document.querySelector('.tvb')?.dataset.stage === s,
    stage,
    { polling: 10, timeout: 5000 },
  );
  const ms = Date.now() - t0;
  const anim = await tv.evaluate(() => {
    const el = document.querySelector('.tvb__scene');
    const a = el?.getAnimations?.() ?? [];
    return a.map((x) => Math.round(x.effect.getTiming().duration));
  });
  await sleep(800);
  await tv.screenshot({ path: `${OUT}/tv-1280-${stage}.png` });
  await tv.setViewportSize({ width: 1920, height: 1080 });
  await sleep(400);
  await tv.screenshot({ path: `${OUT}/tv-1920-${stage}.png` });
  const layout = await tv.evaluate(() => {
    const size = (sel) => {
      const el = document.querySelector(sel);
      return el ? Math.round(parseFloat(getComputedStyle(el).fontSize)) : null;
    };
    const q = (s) => document.querySelector(s);
    return {
      stage: q('.tvb')?.dataset.stage,
      kicker: q('.tvb__kicker')?.textContent,
      title: q('.tvb__title')?.textContent,
      hint: q('.tvb__hint')?.textContent,
      fonts: {
        kicker: size('.tvb__kicker'),
        title: size('.tvb__title'),
        hint: size('.tvb__hint'),
        list: size('.tvb__list'),
        clock: size('.tvb__clock'),
      },
      overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
      overflowY: document.documentElement.scrollHeight > window.innerHeight + 1,
      art: q('.tvb__art') ? Math.round(q('.tvb__art').getBoundingClientRect().width) : null,
    };
  });
  await tv.setViewportSize({ width: 1280, height: 720 });
  await sleep(300);
  timings.push({ stage, ms, anim });
  console.log('stage', stage, JSON.stringify({ ms, anim, layout }));
}

// Handy-Streifen mit gesetztem Zustand.
await phone.screenshot({ path: `${OUT}/390-heute-tv.png` });
console.log('timings', JSON.stringify(timings));

// --- Neustart: Zustand muss bleiben ---------------------------------------
const before = await tv.evaluate(async () => {
  const res = await fetch('/api/tv/buehne', { cache: 'no-store' });
  return res.json();
});
console.log('before restart', JSON.stringify(before));

await browser.close();
