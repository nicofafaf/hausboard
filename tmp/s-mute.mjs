import { chromium } from 'playwright-core';
const BASE = 'http://127.0.0.1:3008';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox','--disable-dev-shm-usage'], env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' } });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
await ctx.addInitScript(() => localStorage.setItem('fp:feedback:pad', JSON.stringify({ ton: false, bewegung: true })));
const p = await ctx.newPage();
await p.goto(BASE, { waitUntil: 'domcontentloaded' });
await p.getByRole('button', { name: 'Ziffer 1', exact: true }).waitFor({ state: 'visible', timeout: 20000 });
for (const d of '28660') { await p.getByRole('button', { name: `Ziffer ${d}`, exact: true }).first().click(); await sleep(120); }
await p.getByRole('button', { name: 'Code bestätigen', exact: true }).first().click();
await sleep(2200);
await p.goto(`${BASE}/packs`, { waitUntil: 'domcontentloaded' });
await sleep(1500);
const box = await p.locator('.pack').boundingBox();
const sx = box.x + box.width / 2, sy = box.y + box.height * 0.1;
const travel = Math.max(200, Math.round(box.height * 0.5));
await p.mouse.move(sx, sy);
await p.mouse.down();
for (let i = 1; i <= 12; i += 1) { await p.mouse.move(sx, sy + (travel * 0.7 * i) / 12, { steps: 2 }); await sleep(60); }
const rows = [];
for (let i = 0; i < 10; i += 1) { rows.push(await p.evaluate(() => window.__fpKlangState?.() ?? null)); await sleep(40); }
console.log('stumm pegel', JSON.stringify(rows));
console.log('vibration', JSON.stringify(await p.evaluate(() => window.__vib ?? null)));
await p.mouse.up();
await sleep(400);
const sizes = await p.evaluate(() => Array.from(document.querySelectorAll('button, a.btn, .packcard')).map((n) => { const r = n.getBoundingClientRect(); return { text: (n.textContent ?? '').trim().slice(0, 18), h: Math.round(r.height), w: Math.round(r.width) }; }).filter((x) => x.h > 0).slice(0, 12));
console.log('ziele', JSON.stringify(sizes));
await b.close();
