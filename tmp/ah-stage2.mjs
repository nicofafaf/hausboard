import { chromium } from 'playwright-core';
const BASE = 'http://127.0.0.1:3008';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'], env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' } });
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const phone = await context.newPage();
await phone.goto(BASE, { waitUntil: 'domcontentloaded' });
await phone.getByRole('button', { name: 'Ziffer 1', exact: true }).waitFor({ state: 'visible', timeout: 15000 });
for (const d of '28660') { await phone.getByRole('button', { name: `Ziffer ${d}`, exact: true }).first().click(); await sleep(300); }
await phone.getByRole('button', { name: 'Code bestätigen', exact: true }).first().click();
await sleep(2000);
await phone.evaluate(async () => { await fetch('/api/tv/buehne', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ stage: 'haushalt' }) }); });
const tv = await context.newPage();
await tv.setViewportSize({ width: 1920, height: 1080 });
await tv.goto(BASE + '/tv/buehne', { waitUntil: 'domcontentloaded' });
await tv.waitForSelector('.tvh', { timeout: 20000 });
await sleep(11000);
const out = await tv.evaluate(() => {
  const rect = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; };
  return {
    moment: Boolean(document.querySelector('.tvh__moment')),
    head: rect('.tvh__head'),
    sentence: rect('.tvh__sentence'),
    people: Array.from(document.querySelectorAll('.tvh__person')).map((el) => { const r = el.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width)]; }),
  };
});
console.log(JSON.stringify(out));
await phone.evaluate(async () => { await fetch('/api/tv/buehne', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ stage: 'heute' }) }); });
await browser.close();
