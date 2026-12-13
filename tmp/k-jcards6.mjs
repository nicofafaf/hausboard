import fs from 'node:fs';
import { chromium } from 'playwright-core';
const BASE = 'http://127.0.0.1:3007';
const OUT = 'screenshots/runde-k';
const code = '359852';
const game = process.argv[2] ?? 'karte-01-hafen-blitz';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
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
  try { return await fetch(`${BASE}/api/spiele/${code}/state?view=tv`, { signal: AbortSignal.timeout(8000) }).then((r) => r.json()); }
  catch { return null; }
}
async function waitForState(predicate, timeout = 25000) {
  const until = Date.now() + timeout;
  while (Date.now() < until) {
    const room = await state();
    if (room && predicate(room)) return room;
    await sleep(150);
  }
  throw new Error('Zustand kam nicht');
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
await sleep(500);
const forced = await fetch(`${BASE}/api/dev/schleuse`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op: 'force', code, game }) }).then((r) => r.json());
console.log('force', forced);
await waitForState(  (room) => room.familieparty?.minigame?.status === 'lauf', 30000);
await nico.goto(`${BASE}/spiele/familieparty/${code}`, { waitUntil: 'domcontentloaded' });
await tv.goto(`${BASE}/familieparty/spiel/tv?code=${code}`, { waitUntil: 'domcontentloaded' });
const taskBox = nico.locator('.fp-pad__task');
await taskBox.waitFor({ state: 'visible', timeout: 10000 });
await taskBox.scrollIntoViewIfNeeded();
await sleep(300);
await tv.screenshot({ path: `${OUT}/${game.startsWith('karte-01') ? '10-j-karte01' : '12-j-karte04'}-task-tv.png`, timeout: 8000 });
await nico.screenshot({ path: `${OUT}/${game.startsWith('karte-01') ? '10-j-karte01' : '12-j-karte04'}-task-390.png`, timeout: 8000 });
await taskBox.screenshot({ path: `${OUT}/${game.startsWith('karte-01') ? '10-j-karte01' : '12-j-karte04'}-task-control.png`, timeout: 8000 });

if (game.startsWith('karte-01')) {
  const buttons = taskBox.locator('button:visible');
  const count = await buttons.count();
  for (let tick = 0; tick < 60; tick += 1) {
    const room = await state();
    const cells = room?.familieparty?.minigame?.tv?.cells ?? [];
    const green = cells.findIndex((cell) => cell.tone === 'good');
    if (green >= 0 && green < count) await buttons.nth(green).click({ force: true, timeout: 500 }).catch(() => {});
    await sleep(100);
  }
} else {
  const range = taskBox.locator('input[type=range]').first();
  await range.evaluate((el) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter?.call(el, '1000');
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await taskBox.locator('button').filter({ hasText: /Strecke schätzen|Bestätigen/ }).first().click({ force: true });
}
const ended = await waitForState((room) => Boolean(room.familieparty?.minigame?.result), 15000);
const result = ended.familieparty?.minigame?.result ?? null;
console.log('result', result);
const prefix = game.startsWith('karte-01') ? '11-j-karte01' : '13-j-karte04';
await tv.locator('.fp-game__kicker').filter({ hasText: 'Auswertung' }).waitFor({ timeout: 6000 });
await sleep(300);
await tv.screenshot({ path: `${OUT}/${prefix}-result-tv.png`, timeout: 8000 });
await nico.screenshot({ path: `${OUT}/${prefix}-result-390.png`, timeout: 8000 });
fs.writeFileSync(`/tmp/${prefix}-proof.json`, JSON.stringify({ result }, null, 2));
await browser.close();
