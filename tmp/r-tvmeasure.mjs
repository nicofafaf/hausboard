import { PrismaClient } from '@prisma/client';
import { chromium } from 'playwright-core';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const p = new PrismaClient();
await p.packSession.deleteMany({ where: { code: '9090' } });
await p.packSession.create({ data: { code: '9090', tier: 'gold', serial: 'GLD-2026-KW50', progress: 0.5, notches: 4, phase: 'riss', cards: [] } });
const b = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox','--disable-dev-shm-usage'], env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' } });
for (const [w, h] of [[1280, 720], [1920, 1080]]) {
  const page = await b.newPage({ viewport: { width: w, height: h } });
  await page.goto('http://127.0.0.1:3008/packs/tv?code=9090', { waitUntil: 'domcontentloaded' });
  await sleep(1500);
  const data = await page.evaluate(() => {
    const q = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { px: parseFloat(getComputedStyle(el).fontSize), w: Math.round(r.width), h: Math.round(r.height), text: (el.textContent ?? '').trim().slice(0, 24) }; };
    return { title: q('.packtv__title'), kicker: q('.packtv__kicker'), percent: q('.packtv__percent'), serial: q('.packtv__serial'), name: q('.packtv__name'), line: q('.packtv__line'), pack: q('.packtv__pack') };
  });
  console.log(w, JSON.stringify(data));
  await page.screenshot({ path: `screenshots/runde-r/tv-${w}.png` });
  await page.close();
}
await p.$disconnect();
await b.close();
