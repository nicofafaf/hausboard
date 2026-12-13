import { chromium } from 'playwright-core';
const BASE = 'http://127.0.0.1:3008';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox','--disable-dev-shm-usage'], env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' } });
async function login(page, pin) {
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Ziffer 1', exact: true }).waitFor({ state: 'visible', timeout: 20000 });
  for (const d of pin) { await page.getByRole('button', { name: `Ziffer ${d}`, exact: true }).first().click(); await sleep(120); }
  await page.getByRole('button', { name: 'Code bestätigen', exact: true }).first().click();
  await sleep(2000);
}
const host = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await login(host, '28660');
await host.goto(`${BASE}/familieparty/spiel`, { waitUntil: 'domcontentloaded' });
await sleep(900);
await host.getByRole('button', { name: /Partie starten/ }).first().click();
await sleep(600);
await host.getByRole('button', { name: '15 Min.', exact: true }).click();
await host.getByRole('button', { name: '2', exact: true }).click();
await host.getByRole('button', { name: 'Weiter zu den Charakteren', exact: true }).click();
await host.waitForURL(/szene=charaktere/, { timeout: 15000 }).catch(() => {});
await sleep(600);
await host.getByRole('button', { name: 'Raum öffnen', exact: true }).first().click();
await sleep(2200);
let code = null;
for (let i = 0; i < 25 && !code; i += 1) { await sleep(300); code = new URL(host.url()).searchParams.get('code') ?? (await host.locator('body').innerText()).match(/\b(\d{6})\b/)?.[1] ?? null; }
console.log('room', code);
const pad = await browser.newPage({ viewport: { width: 390, height: 844 } });
await login(pad, '08162');
await pad.goto(`${BASE}/spiele/familieparty/${code}`, { waitUntil: 'domcontentloaded' });
await sleep(1200);
const tv = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await tv.goto(`${BASE}/familieparty/spiel/tv?code=${code}`, { waitUntil: 'domcontentloaded' });
await sleep(1800);
await host.getByRole('button', { name: /Partie starten/ }).first().click({ force: true });
await sleep(2500);

async function measure(label) {
  const data = await tv.evaluate(() => {
    const q = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), font: cs.fontSize }; };
    return { kicker: q('.fp-tv__kicker'), title: q('.fp-tv__title'), head: q('.fp-tv__head'), kickerText: document.querySelector('.fp-tv__kicker')?.textContent ?? null };
  });
  console.log(label, JSON.stringify(data));
  await tv.screenshot({ path: `screenshots/runde-q/${label}.png` });
}
await measure('head-wurf');

// Minispiel am Handy starten, sobald es angeboten wird.
const state = () => fetch(`${BASE}/api/spiele/${code}/state?view=tv`).then((r) => r.json());
for (let attempt = 0; attempt < 40; attempt += 1) {
  const room = await state().catch(() => null);
  const mini = room?.familieparty?.minigame;
  if (mini) break;
  const turnPad = room?.familieparty?.turnName === 'Selina' ? pad : host;
  const start = turnPad.getByRole('button', { name: /Glücksrunde starten/ }).first();
  if (await start.count().catch(() => 0)) { await start.click({ force: true }).catch(() => {}); }
  await sleep(500);
}
await sleep(2500);
const room = await state().catch(() => null);
console.log('minigame', room?.familieparty?.minigame?.status, room?.familieparty?.minigame?.gameId);
await measure('head-minispiel');
await tv.setViewportSize({ width: 1920, height: 1080 });
await sleep(800);
await measure('head-minispiel-1920');
console.log('code', code);
await browser.close();
