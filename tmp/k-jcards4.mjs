import fs from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = 'http://127.0.0.1:3007';
const OUT = 'screenshots/runde-k';
const code = process.argv[2] ?? '359852';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const proof = {};
const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});
async function login(page) {
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await sleep(600);
  for (const digit of '28660') await page.getByRole('button', { name: `Ziffer ${digit}`, exact: true }).click();
  const go = page.getByRole('button', { name: 'Code bestätigen', exact: true });
  if (await go.isEnabled().catch(() => false)) await go.click();
  await page.waitForURL(/neu=1/, { timeout: 15000 });
}
async function state() {
  try {
    return await fetch(`${BASE}/api/spiele/${code}/state?view=tv`, { signal: AbortSignal.timeout(8000) }).then((r) => r.json());
  } catch {
    return null;
  }
}
async function waitForState(predicate, timeout = 25000) {
  const until = Date.now() + timeout;
  while (Date.now() < until) {
    const room = await state();
    if (room && predicate(room)) return room;
    await sleep(250);
  }
  throw new Error('Zustand kam nicht');
}
async function force(game) {
  const data = await fetch(`${BASE}/api/dev/schleuse`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ op: 'force', code, game }),
  }).then((r) => r.json());
  console.log('force', game, data);
}

const nicoContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
const nico = await nicoContext.newPage();
nico.setDefaultTimeout(20000);
await login(nico);
await nico.goto(`${BASE}/spiele/familieparty/${code}`, { waitUntil: 'domcontentloaded' });
const tvContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const tv = await tvContext.newPage();
tv.setDefaultTimeout(20000);
await tv.goto(`${BASE}/familieparty/spiel/tv?code=${code}`, { waitUntil: 'domcontentloaded' });
await sleep(700);
proof.players = (await state())?.players.map((player) => player.name);

await force('karte-01-hafen-blitz');
await waitForState(
  (room) => room.familieparty?.minigame?.status === 'lauf' && Date.now() > room.familieparty.minigame.countdownEndsAt + 100,
  20000,
);
await nico.goto(`${BASE}/spiele/familieparty/${code}`, { waitUntil: 'domcontentloaded' });
await tv.goto(`${BASE}/familieparty/spiel/tv?code=${code}`, { waitUntil: 'domcontentloaded' });
await nico.locator('.fp-pad__task').waitFor({ state: 'visible', timeout: 10000 });
await sleep(300);
await tv.screenshot({ path: `${OUT}/10-j-karte01-task-tv.png`, timeout: 8000 });
await nico.screenshot({ path: `${OUT}/10-j-karte01-task-390.png`, timeout: 8000 });
const buttons = nico.locator('.fp-pad__task button:visible');
const count = await buttons.count();
proof.karte01Buttons = count;
let taps = 0;
for (let tick = 0; tick < 50; tick += 1) {
  const room = await state();
  const cells = room?.familieparty?.minigame?.tv?.cells ?? [];
  const green = cells.findIndex((cell) => cell.tone === 'good');
  if (green >= 0 && green < count) {
    await buttons.nth(green).click({ force: true, timeout: 500 }).catch(() => {});
    taps += 1;
  }
  await sleep(100);
}
proof.karte01Taps = taps;
await waitForState((room) => Boolean(room.familieparty?.minigame?.result), 15000);
await tv.goto(`${BASE}/familieparty/spiel/tv?code=${code}`, { waitUntil: 'domcontentloaded' });
await nico.goto(`${BASE}/spiele/familieparty/${code}`, { waitUntil: 'domcontentloaded' });
await sleep(500);
await tv.screenshot({ path: `${OUT}/11-j-karte01-result-tv.png`, timeout: 8000 });
await nico.screenshot({ path: `${OUT}/11-j-karte01-result-390.png`, timeout: 8000 });
proof.karte01Result = (await state())?.familieparty?.minigame?.result ?? null;
console.log('result01', proof.karte01Result);
await sleep(6500);

await force('karte-04-neckarturm-wie-weit');
await waitForState(
  (room) => room.familieparty?.minigame?.status === 'lauf' && Date.now() > room.familieparty.minigame.countdownEndsAt + 100,
  20000,
);
await nico.goto(`${BASE}/spiele/familieparty/${code}`, { waitUntil: 'domcontentloaded' });
await tv.goto(`${BASE}/familieparty/spiel/tv?code=${code}`, { waitUntil: 'domcontentloaded' });
await nico.locator('input[type=range]').waitFor({ state: 'visible', timeout: 10000 });
await sleep(300);
await tv.screenshot({ path: `${OUT}/12-j-karte04-task-tv.png`, timeout: 8000 });
await nico.screenshot({ path: `${OUT}/12-j-karte04-task-390.png`, timeout: 8000 });
const range = nico.locator('input[type=range]').first();
await range.evaluate((el) => {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(el, '1000');
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
});
await nico.locator('button').filter({ hasText: /Strecke schätzen|Bestätigen/ }).first().click({ force: true });
await waitForState((room) => Boolean(room.familieparty?.minigame?.result), 15000);
await tv.goto(`${BASE}/familieparty/spiel/tv?code=${code}`, { waitUntil: 'domcontentloaded' });
await nico.goto(`${BASE}/spiele/familieparty/${code}`, { waitUntil: 'domcontentloaded' });
await sleep(500);
await tv.screenshot({ path: `${OUT}/13-j-karte04-result-tv.png`, timeout: 8000 });
await nico.screenshot({ path: `${OUT}/13-j-karte04-result-390.png`, timeout: 8000 });
proof.karte04Result = (await state())?.familieparty?.minigame?.result ?? null;
proof.scroll = await tv.evaluate(() => ({ innerHeight, scrollHeight: document.scrollingElement?.scrollHeight }));
fs.writeFileSync('/tmp/k-jcards4-proof.json', JSON.stringify(proof, null, 2));
console.log(JSON.stringify(proof));
await browser.close();
