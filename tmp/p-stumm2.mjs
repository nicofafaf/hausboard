import fs from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = 'http://127.0.0.1:3008';
const OUT = 'screenshots/runde-p';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const proof = { base: BASE, at: new Date().toISOString() };

const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});

async function login(page, pin) {
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Ziffer 1', exact: true }).waitFor({ state: 'visible', timeout: 20000 });
  for (const d of pin) {
    await page.getByRole('button', { name: `Ziffer ${d}`, exact: true }).first().click();
    await sleep(110);
  }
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
await sleep(2000);
let code = null;
for (let i = 0; i < 30 && !code; i += 1) {
  await sleep(400);
  code = new URL(host.url()).searchParams.get('code') ?? (await host.locator('body').innerText()).match(/\b(\d{6})\b/)?.[1] ?? null;
}
if (!code) throw new Error('Kein Raum');
proof.code = code;
console.log('room', code);

const pad = await browser.newPage({ viewport: { width: 390, height: 844 } });
await login(pad, '08162');
await pad.goto(`${BASE}/spiele/familieparty/${code}`, { waitUntil: 'domcontentloaded' });
await sleep(1500);

const tv = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await tv.goto(`${BASE}/familieparty/spiel/tv?code=${code}`, { waitUntil: 'domcontentloaded' });
await sleep(1800);
await tv.mouse.click(20, 20);
await sleep(400);
await host.getByRole('button', { name: /Partie starten/ }).first().click({ force: true });
await sleep(2500);

const state = () => fetch(`${BASE}/api/spiele/${code}/state?view=tv`).then((r) => r.json());
let room = await state();
for (let i = 0; i < 40 && room.phase === 'lobby'; i += 1) {
  await sleep(400);
  room = await state();
}
console.log('phase', room.phase, 'turn', room.familieparty?.turnName);
proof.phase = room.phase;

async function pegel(ms = 1500) {
  const rows = [];
  const until = Date.now() + ms;
  while (Date.now() < until) {
    const v = await tv.evaluate(() => window.__fpKlangState?.() ?? null).catch(() => null);
    if (v) rows.push(v);
    await sleep(25);
  }
  return { maxRms: Math.max(0, ...rows.map((r) => r.rms)), states: [...new Set(rows.map((r) => r.state))], samples: rows.length };
}

proof.schalter = await tv.locator('.fp-schalter__knopf').count();
await tv.screenshot({ path: `${OUT}/local-tv-lauf-1280.png` });
const tonKnopf = tv.locator('.fp-schalter__knopf').first();
proof.vorher = await tonKnopf.getAttribute('aria-pressed');

// Würfeln am Handy, Ton am TV messen.
const turnPad = room.familieparty?.turnName === 'Selina' ? pad : host;
const roll = turnPad.getByRole('button', { name: /Würfeln/ }).first();
if (await roll.count().catch(() => 0)) {
  const sampler = pegel(2600);
  await roll.click({ force: true }).catch(() => {});
  proof.wurf = await sampler;
  console.log('wurf', proof.wurf);
}

// Ton aus.
await tonKnopf.click({ force: true });
await sleep(800);
proof.ton = await tv.evaluate(() => document.querySelector('.fp-tv')?.getAttribute('data-ton') ?? null);
proof.store = await tv.evaluate(() => localStorage.getItem('fp:feedback:tv'));
proof.audio = await tv.evaluate(() => window.__fpKlangState?.() ?? null);
proof.pressed = await tonKnopf.getAttribute('aria-pressed');
await tv.screenshot({ path: `${OUT}/local-tv-stumm-1280.png` });

await tv.reload({ waitUntil: 'domcontentloaded' });
await sleep(2500);
await tv.mouse.click(20, 20);
await sleep(300);
proof.tonNachReload = await tv.evaluate(() => document.querySelector('.fp-tv')?.getAttribute('data-ton') ?? null);
proof.storeNachReload = await tv.evaluate(() => localStorage.getItem('fp:feedback:tv'));
proof.pressedNachReload = await tv.locator('.fp-schalter__knopf').first().getAttribute('aria-pressed').catch(() => null);
proof.textNachReload = (await tv.locator('body').innerText()).match(/Ton (aus|an)/g) ?? [];
await tv.screenshot({ path: `${OUT}/local-tv-stumm-reload-1280.png` });

fs.writeFileSync('/tmp/p-stumm.json', JSON.stringify(proof, null, 2));
await browser.close();
console.log(JSON.stringify(proof, null, 2));
