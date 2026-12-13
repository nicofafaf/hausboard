import fs from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = 'http://127.0.0.1:3008';
const OUT = 'screenshots/runde-p';
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});

async function login(page, pin) {
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await sleep(1100);
  for (const d of pin) {
    await page.getByRole('button', { name: `Ziffer ${d}`, exact: true }).click();
    await sleep(80);
  }
  await page.getByRole('button', { name: 'Code bestätigen', exact: true }).click();
  await sleep(1800);
}

const host = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await login(host, '28660');
await host.goto(`${BASE}/familieparty/spiel`, { waitUntil: 'networkidle' });
await sleep(700);
await host.getByRole('button', { name: /^Partie starten/ }).first().click();
await sleep(700);
await host.getByRole('button', { name: '15 Min.', exact: true }).click();
await host.getByRole('button', { name: '2', exact: true }).click();
await host.getByRole('button', { name: 'Weiter zu den Charakteren', exact: true }).click();
await host.waitForURL(/szene=charaktere/, { timeout: 12000 }).catch(() => {});
await sleep(600);
await host.getByRole('button', { name: 'Raum öffnen', exact: true }).click();
await sleep(1800);
let code = null;
for (let i = 0; i < 30 && !code; i += 1) {
  await sleep(300);
  code = new URL(host.url()).searchParams.get('code');
}
console.log('url', host.url(), 'code', code);
if (!code) throw new Error('Kein Raum');

const selina = await browser.newPage({ viewport: { width: 390, height: 844 } });
await login(selina, '08162');
await selina.goto(`${BASE}/spiele/familieparty/${code}`, { waitUntil: 'domcontentloaded' });
const nicoPad = await browser.newPage({ viewport: { width: 390, height: 844 } });
await login(nicoPad, '28660');
await nicoPad.goto(`${BASE}/spiele/familieparty/${code}`, { waitUntil: 'domcontentloaded' });
const tv = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await tv.goto(`${BASE}/familieparty/spiel/tv?code=${code}`, { waitUntil: 'networkidle' });
await sleep(800);
await tv.mouse.click(20, 20);
await host.getByRole('button', { name: /^Partie starten/ }).first().click();
await sleep(1800);

const state = () => fetch(`${BASE}/api/spiele/${code}/state?view=tv`).then((r) => r.json());
async function wait(pred, timeout = 30000) {
  const until = Date.now() + timeout;
  while (Date.now() < until) {
    const room = await state().catch(() => null);
    if (room && pred(room)) return room;
    await sleep(150);
  }
  throw new Error('timeout');
}
async function sample(page, ms = 1500) {
  const rows = [];
  const until = Date.now() + ms;
  while (Date.now() < until) {
    const value = await page.evaluate(() => window.__fpKlangState?.() ?? null).catch(() => null);
    if (value) rows.push(value);
    await sleep(20);
  }
  return {
    maxRms: Math.max(0, ...rows.map((row) => row.rms)),
    states: [...new Set(rows.map((row) => row.state))],
    samples: rows.length,
  };
}

const turnRoom = await wait((room) => room.phase === 'wurf', 30000);
await tv.mouse.click(20, 20);
const before = await tv.evaluate(() => window.__fpKlangState?.() ?? null);
console.log('before roll', before, 'turn', turnRoom.familieparty?.turnName);
const turnPage = turnRoom.familieparty?.turnName === 'Selina' ? selina : nicoPad;
const roll = turnPage.getByRole('button', { name: /Würfeln/ }).first();
if (!(await roll.count())) {
  await turnPage.reload({ waitUntil: 'domcontentloaded' });
  await sleep(1200);
}
await turnPage.getByRole('button', { name: /Würfeln/ }).first().click({ force: true });
const rollSound = await sample(tv, 1800);
console.log('rollSound', rollSound);

await fetch(`${BASE}/api/dev/schleuse`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ op: 'force', code, game: 'karte-07-stadtgalerie-farbcode' }),
});
const result = await wait((room) => room.familieparty?.minigame?.status === 'ergebnis', 35000);
const winSound = await sample(tv, 1200);
console.log('winSound', winSound, 'winner', result.familieparty.minigame.result?.winnerName);

const firstSwitch = tv.locator('.fp-schalter__knopf').first();
const beforeMute = await firstSwitch.getAttribute('aria-pressed');
await firstSwitch.click();
await sleep(300);
const muted = await tv.evaluate(() => ({
  stored: localStorage.getItem('fp:feedback:tv'),
  data: document.querySelector('.fp-tv')?.getAttribute('data-ton'),
  pressed: document.querySelector('.fp-schalter__knopf')?.getAttribute('aria-pressed'),
}));
console.log('mute', { beforeMute, ...muted });
await tv.reload({ waitUntil: 'networkidle' });
await sleep(800);
const persisted = await tv.evaluate(() => ({
  stored: localStorage.getItem('fp:feedback:tv'),
  data: document.querySelector('.fp-tv')?.getAttribute('data-ton'),
  text: document.querySelector('.fp-schalter__knopf')?.innerText,
}));
console.log('persisted', persisted);
await tv.screenshot({ path: `${OUT}/audio-tv-1280.png` });
fs.writeFileSync('/tmp/p-audio-proof.json', JSON.stringify({ code, rollSound, winSound, muted, persisted }, null, 2));
await browser.close();
