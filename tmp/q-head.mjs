import { chromium } from 'playwright-core';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox','--disable-dev-shm-usage'], env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' } });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://127.0.0.1:3008/familieparty/spiel/tv?code=036364', { waitUntil: 'domcontentloaded' });
await sleep(2500);
const data = await page.evaluate(() => {
  const q = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), font: cs.fontSize, display: cs.display }; };
  return { kicker: q('.fp-tv__kicker'), title: q('.fp-tv__title'), head: q('.fp-tv__head'), status: q('.fp-tv__status'), phase: document.querySelector('.fp-tv')?.getAttribute('data-ton') };
});
console.log(JSON.stringify(data, null, 1));
await page.screenshot({ path: 'screenshots/runde-q/head-wurf.png' });
await browser.close();
