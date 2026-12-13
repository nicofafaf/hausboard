import fs from 'node:fs';
import { chromium } from 'playwright-core';
const BASE = 'http://127.0.0.1:3008';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});
async function login(page, pin) {
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await sleep(1_000);
  for (const digit of pin) {
    await page.getByRole('button', { name: `Ziffer ${digit}`, exact: true }).click();
    await sleep(70);
  }
  await page.getByRole('button', { name: 'Code bestätigen', exact: true }).click();
  await sleep(1_500);
}
const host = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await login(host, '28660');
const nicoPad = await browser.newPage({ viewport: { width: 390, height: 844 } });
await login(nicoPad, '28660');
const selina = await browser.newPage({ viewport: { width: 390, height: 844 } });
await login(selina, '08162');
const lukas = await browser.newPage({ viewport: { width: 390, height: 844 } });
await login(lukas, '65878');
const tv = await browser.newPage({ viewport: { width: 1280, height: 720 } });

const created = await fetch(`${BASE}/api/dev/schleuse`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ op: 'aufbau', game: 'karte-07-stadtgalerie-farbcode', offsetMs: 0 }),
}).then((r) => r.json());
console.log('created', created);
const code = created.code;
if (!code) throw new Error('Kein Raum');
const state = () => fetch(`${BASE}/api/spiele/${code}/state?view=tv`, { cache: 'no-store' }).then((r) => r.json());
await host.goto(`${BASE}/familieparty/spiel?code=${code}`, { waitUntil: 'domcontentloaded' });
await nicoPad.goto(`${BASE}/spiele/familieparty/${code}`, { waitUntil: 'domcontentloaded' });
await selina.goto(`${BASE}/spiele/familieparty/${code}`, { waitUntil: 'domcontentloaded' });
await lukas.goto(`${BASE}/spiele/familieparty/${code}`, { waitUntil: 'domcontentloaded' });
await tv.goto(`${BASE}/familieparty/spiel/tv?code=${code}`, { waitUntil: 'domcontentloaded' });
await sleep(1_200);
await fetch(`${BASE}/api/dev/schleuse`, {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ op: 'coins', code, coins: 6 }),
});
async function wait(pred, timeout = 30_000) {
  const until = Date.now() + timeout;
  while (Date.now() < until) {
    const room = await state().catch(() => null);
    if (room && pred(room)) return room;
    await sleep(150);
  }
  throw new Error('timeout');
}
async function setRange(page, value) {
  const input = page.locator('.fp-pad__task input[type=range]').last();
  await input.waitFor({ state: 'attached', timeout: 12_000 });
  await input.scrollIntoViewIfNeeded().catch(() => {});
  await input.evaluate((el, next) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(el, String(next));
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, value);
  await page.locator('.fp-pad__task input[type=range]').press('ArrowRight').catch(() => {});
  await sleep(120);
}
async function clickPhone(page, label) {
  await page.locator('.fp-pad__task').getByRole('button', { name: label, exact: true }).first().click({ force: true, timeout: 1_500 }).catch(() => {});
}
const proof = [];
// Spiel 1: card07, Selina antwortet richtig, Nico und Lukas falsch.
await wait((room) => room.familieparty?.minigame?.status === 'lauf', 20_000);
await sleep(8_200);
await clickPhone(selina, 'Raute grün');
await clickPhone(nicoPad, 'Kreis rot');
await clickPhone(lukas, 'Dreieck blau');
let room = await wait((r) => r.familieparty?.minigame?.status === 'ergebnis', 25_000);
await sleep(400);
await tv.screenshot({ path: 'screenshots/runde-o/selina-farbcode-tv.png' });
await selina.screenshot({ path: 'screenshots/runde-o/selina-farbcode-390.png' });
proof.push({
  game: room.familieparty.minigame.gameId,
  winner: room.familieparty.minigame.result?.winnerName,
  ranking: room.familieparty.minigame.result?.ranking,
  coins: room.familieparty.coins,
});
console.log('proof1', proof.at(-1));

await wait((r) => !r.familieparty?.minigame, 20_000);
// Spiel 2: card10, Selina schätzt 23 m, die anderen 100 und 200 m.
await fetch(`${BASE}/api/dev/schleuse`, {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ op: 'coins', code, coins: 6 }),
});
await fetch(`${BASE}/api/dev/schleuse`, {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ op: 'force', code, game: 'karte-10-wartberg-hoehenblick', offsetMs: 8_200 }),
});
await wait((r) => r.familieparty?.minigame?.status === 'lauf', 25_000);
await sleep(1_200);
await setRange(selina, 23);
await setRange(nicoPad, 100);
await setRange(lukas, 200);
await selina.getByRole('button', { name: 'Höhe schätzen', exact: true }).click({ force: true }).catch(() => {});
await nicoPad.getByRole('button', { name: 'Höhe schätzen', exact: true }).click({ force: true }).catch(() => {});
await lukas.getByRole('button', { name: 'Höhe schätzen', exact: true }).click({ force: true }).catch(() => {});
room = await wait((r) => r.familieparty?.minigame?.status === 'ergebnis', 25_000);
await sleep(400);
await tv.screenshot({ path: 'screenshots/runde-o/selina-hoehenblick-tv.png' });
await selina.screenshot({ path: 'screenshots/runde-o/selina-hoehenblick-390.png' });
proof.push({
  game: room.familieparty.minigame.gameId,
  winner: room.familieparty.minigame.result?.winnerName,
  ranking: room.familieparty.minigame.result?.ranking,
  coins: room.familieparty.coins,
});
console.log('proof2', proof.at(-1));
fs.writeFileSync('/tmp/o-party-proof.json', JSON.stringify({ code, proof }, null, 2));
console.log(JSON.stringify({ code, proof }, null, 2));
await browser.close();
