import fs from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = 'http://127.0.0.1:3007';
const OUT = 'screenshots/runde-k';
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const proof = {};
const codes = { nico: '28660', selina: '08162', lukas: '65878' };
const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});

async function login(page, code) {
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await sleep(700);
  for (const digit of code) await page.getByRole('button', { name: `Ziffer ${digit}`, exact: true }).click();
  const go = page.getByRole('button', { name: 'Code bestätigen', exact: true });
  if (await go.isEnabled().catch(() => false)) await go.click();
  await page.waitForURL(/neu=1/, { timeout: 15000 });
}
async function joinPhone(name, code) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  await login(page, codes[name]);
  await page.goto(`${BASE}/spiele/familieparty/${code}`, { waitUntil: 'domcontentloaded' });
  await sleep(1300);
  return { context, page };
}
async function state(code) {
  return fetch(`${BASE}/api/spiele/${code}/state?view=tv`, { signal: AbortSignal.timeout(4000) }).then((r) => r.json());
}
async function waitForState(code, predicate, timeout = 20000) {
  const until = Date.now() + timeout;
  while (Date.now() < until) {
    const room = await state(code);
    if (predicate(room)) return room;
    await sleep(150);
  }
  throw new Error('Zustand kam nicht');
}
async function force(code, game) {
  return fetch(`${BASE}/api/dev/schleuse`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ op: 'force', code, game }),
  }).then((r) => r.json());
}

const hostContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const host = await hostContext.newPage();
host.setDefaultTimeout(20000);
await login(host, codes.nico);
await host.goto(`${BASE}/familieparty/spiel`, { waitUntil: 'domcontentloaded' });
await sleep(1200);
await host.locator('button').filter({ hasText: 'Partie starten' }).first().click();
await host.getByRole('button', { name: '15 Min.', exact: true }).waitFor({ state: 'visible' });
await host.getByRole('button', { name: '15 Min.', exact: true }).click();
await host.getByRole('button', { name: '3', exact: true }).click();
await host.getByRole('button', { name: 'Weiter zu den Charakteren', exact: true }).click();
await sleep(500);
await host.getByRole('button', { name: 'Raum öffnen', exact: true }).click();
let code = null;
for (let i = 0; i < 60 && !code; i += 1) {
  await sleep(250);
  code = new URL(host.url()).searchParams.get('code');
}
if (!code) throw new Error(`Kein Raum: ${host.url()}`);
console.log('room', code);
await hostContext.close();

for (const name of ['selina', 'lukas']) {
  const joined = await joinPhone(name, code);
  await joined.context.close();
}
const nico = await joinPhone('nico', code);
const tvContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const tv = await tvContext.newPage();
tv.setDefaultTimeout(20000);
await tv.goto(`${BASE}/familieparty/spiel/tv?code=${code}`, { waitUntil: 'domcontentloaded' });
await sleep(600);
const players = await waitForState(code, (room) => (room.familieparty?.positions ? Object.keys(room.players).length : 0) >= 3, 10000);
proof.players = (await state(code)).players.map((player) => player.name);
console.log('players', proof.players);

await force(code, 'karte-01-hafen-blitz');
const task01 = await waitForState(
  code,
  (room) => room.familieparty?.minigame?.status === 'lauf' && Date.now() > room.familieparty.minigame.countdownEndsAt + 100,
  15000,
);
await nico.page.goto(`${BASE}/spiele/familieparty/${code}`, { waitUntil: 'domcontentloaded' });
await tv.goto(`${BASE}/familieparty/spiel/tv?code=${code}`, { waitUntil: 'domcontentloaded' });
await nico.page.locator('.fp-pad__task').waitFor({ state: 'visible', timeout: 8000 });
await sleep(300);
await tv.screenshot({ path: `${OUT}/10-j-karte01-task-tv.png`, timeout: 8000 });
await nico.page.screenshot({ path: `${OUT}/10-j-karte01-task-390.png`, timeout: 8000 });
const buttons = nico.page.locator('.fp-pad__task button:visible');
const count = await buttons.count();
proof.karte01Buttons = count;
let taps = 0;
for (let tick = 0; tick < 45; tick += 1) {
  const room = await state(code);
  const cells = room.familieparty?.minigame?.tv?.cells ?? [];
  const green = cells.findIndex((cell) => cell.tone === 'good');
  if (green >= 0 && green < count) {
    await buttons.nth(green).click({ force: true, timeout: 500 }).catch(() => {});
    taps += 1;
  }
  await sleep(120);
}
proof.karte01Taps = taps;
await waitForState(code, (room) => Boolean(room.familieparty?.minigame?.result), 15000);
await tv.goto(`${BASE}/familieparty/spiel/tv?code=${code}`, { waitUntil: 'domcontentloaded' });
await nico.page.goto(`${BASE}/spiele/familieparty/${code}`, { waitUntil: 'domcontentloaded' });
await sleep(600);
await tv.screenshot({ path: `${OUT}/11-j-karte01-result-tv.png`, timeout: 8000 });
await nico.page.screenshot({ path: `${OUT}/11-j-karte01-result-390.png`, timeout: 8000 });
proof.karte01Result = (await state(code)).familieparty?.minigame?.result ?? null;
console.log('result01', proof.karte01Result);
await sleep(6000);

await force(code, 'karte-04-neckarturm-wie-weit');
await waitForState(
  code,
  (room) => room.familieparty?.minigame?.status === 'lauf' && Date.now() > room.familieparty.minigame.countdownEndsAt + 100,
  15000,
);
await nico.page.goto(`${BASE}/spiele/familieparty/${code}`, { waitUntil: 'domcontentloaded' });
await tv.goto(`${BASE}/familieparty/spiel/tv?code=${code}`, { waitUntil: 'domcontentloaded' });
await nico.page.locator('input[type=range]').waitFor({ state: 'visible', timeout: 8000 });
await sleep(300);
await tv.screenshot({ path: `${OUT}/12-j-karte04-task-tv.png`, timeout: 8000 });
await nico.page.screenshot({ path: `${OUT}/12-j-karte04-task-390.png`, timeout: 8000 });
const range = nico.page.locator('input[type=range]').first();
await range.evaluate((el) => {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(el, '1000');
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
});
await nico.page.locator('button').filter({ hasText: /Strecke schätzen|Bestätigen/ }).first().click({ force: true });
await waitForState(code, (room) => Boolean(room.familieparty?.minigame?.result), 15000);
await tv.goto(`${BASE}/familieparty/spiel/tv?code=${code}`, { waitUntil: 'domcontentloaded' });
await nico.page.goto(`${BASE}/spiele/familieparty/${code}`, { waitUntil: 'domcontentloaded' });
await sleep(600);
await tv.screenshot({ path: `${OUT}/13-j-karte04-result-tv.png`, timeout: 8000 });
await nico.page.screenshot({ path: `${OUT}/13-j-karte04-result-390.png`, timeout: 8000 });
proof.karte04Result = (await state(code)).familieparty?.minigame?.result ?? null;
proof.scroll = await tv.evaluate(() => ({ innerHeight, scrollHeight: document.scrollingElement?.scrollHeight }));
console.log(JSON.stringify(proof));
fs.writeFileSync('/tmp/k-jcards-proof.json', JSON.stringify(proof, null, 2));
await browser.close();
