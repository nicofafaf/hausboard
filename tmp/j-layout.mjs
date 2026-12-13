import fs from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = 'http://127.0.0.1:3007';
const OUT = 'screenshots/runde-j';
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const GAME = process.argv[2] ?? 'glocken-takt';
const SUFFIX = process.argv[3] ?? 'layout';
const started = await fetch(`${BASE}/api/dev/schleuse`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ op: 'aufbau', game: GAME }),
});
const room = await started.json();
console.log('room', room);
if (!room.code) process.exit(1);

const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});
const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await context.newPage();
page.setDefaultTimeout(30000);
await page.goto(`${BASE}/familieparty/spiel/tv?code=${room.code}`, { waitUntil: 'domcontentloaded' });

let result = null;
for (let tick = 0; tick < 180; tick += 1) {
  const state = await fetch(`${BASE}/api/spiele/${room.code}/state?view=tv`).then((r) => r.json());
  const game = state.familieparty?.minigame;
  if (tick % 20 === 0) console.log('tick', tick, game?.status, game?.title);
  if (game?.status === 'ergebnis') {
    result = game;
    break;
  }
  await sleep(250);
}
console.log('result', result?.title, result?.status);
if (!result) {
  await page.screenshot({ path: `${OUT}/layout-no-result.png` });
  await browser.close();
  process.exit(2);
}

const measure = async (label) => {
  const data = await page.evaluate(() => {
    const rect = (selector) => {
      const el = document.querySelector(selector);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), height: Math.round(r.height) };
    };
    return {
      scrollHeight: document.scrollingElement?.scrollHeight ?? 0,
      innerHeight: window.innerHeight,
      game: rect('.fp-game'),
      stage: rect('.hb-stage'),
      rows: rect('.hb-stage__rows'),
      record: rect('.fp-game__record'),
      result: rect('.fp-game__result'),
      text: document.querySelector('.fp-game')?.textContent?.slice(0, 500),
      stageStyle: (() => {
        const el = document.querySelector('.hb-stage');
        if (!el) return null;
        const s = getComputedStyle(el);
        const p = el.parentElement ? getComputedStyle(el.parentElement) : null;
        return {
          display: s.display,
          position: s.position,
          height: s.height,
          minHeight: s.minHeight,
          alignSelf: s.alignSelf,
          gridRow: s.gridRow,
          flex: s.flex,
          parentDisplay: p?.display,
          parentRows: p?.gridTemplateRows,
          parentHeight: p?.height,
        };
      })(),
    };
  });
  console.log(label, JSON.stringify(data));
  return data;
};

await sleep(900);
await page.screenshot({ path: `${OUT}/${SUFFIX}-result-1280.png` });
const m1280 = await measure('1280');
await page.setViewportSize({ width: 1920, height: 1080 });
await sleep(700);
  await page.screenshot({ path: `${OUT}/${SUFFIX}-result-1920.png` });
const m1920 = await measure('1920');
fs.writeFileSync('/tmp/runde-j-layout.json', JSON.stringify({ code: room.code, m1280, m1920 }, null, 2));
await browser.close();
console.log('SAVED');
