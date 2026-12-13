import { chromium } from 'playwright-core';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const code = process.argv[2] ?? '604938';
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox', '--disable-dev-shm-usage'], env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' } });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto(`http://127.0.0.1:3008/familieparty/spiel/tv?code=${code}`, { waitUntil: 'domcontentloaded' });
await sleep(2500);
const data = await page.evaluate(() => {
  const out = [];
  document.querySelectorAll('body *').forEach((el) => {
    const text = (el.textContent || '').trim();
    if (!/^familieparty$/i.test(text)) return;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const cs = getComputedStyle(el);
    out.push({ tag: el.tagName, cls: el.className, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), font: cs.fontSize });
  });
  return out;
});
console.log(JSON.stringify(data, null, 1));
await browser.close();
