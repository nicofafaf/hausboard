import fs from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = 'http://127.0.0.1:3007';
const OUT = 'screenshots/runde-l';
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const codes = { nico: '28660', selina: '08162', lukas: '65878' };
const ids = { nico: 'p:nico', selina: 'p:selina', lukas: 'p:lukas' };
const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});
async function login(page, code) {
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await sleep(600);
  for (const digit of code) await page.getByRole('button', { name: `Ziffer ${digit}`, exact: true }).click();
  const go = page.getByRole('button', { name: 'Code bestätigen', exact: true });
  if (await go.isEnabled().catch(() => false)) await go.click();
  await page.waitForURL(/neu=1/, { timeout: 15000 });
}
const hostContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const host = await hostContext.newPage();
await login(host, codes.nico);
await host.goto(`${BASE}/familieparty/spiel`, { waitUntil: 'domcontentloaded' });
await sleep(1200);
await host.getByRole('button', { name: /^Partie starten/ }).first().click();
await sleep(1000);
await host.locator('button').filter({ hasText: /^15 Min\.$/ }).first().click();
await host.locator('button').filter({ hasText: /^3$/ }).first().click();
await host.getByRole('button', { name: 'Weiter zu den Charakteren', exact: true }).click();
await sleep(700);
await host.getByRole('button', { name: 'Raum öffnen', exact: true }).click();
let code = null;
for (let i = 0; i < 50 && !code; i += 1) {
  await sleep(250);
  code = new URL(host.url()).searchParams.get('code');
}
if (!code) throw new Error(`Kein Raumcode: ${host.url()}`);
console.log('room', code);
fs.writeFileSync('/tmp/l-room.json', JSON.stringify({ code, at: Date.now() }));

const pads = {};
for (const name of ['selina', 'lukas', 'nico']) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await login(page, codes[name]);
  await page.goto(`${BASE}/spiele/familieparty/${code}`, { waitUntil: 'domcontentloaded' });
  awaiting: await page.waitForTimeout(900);
  pads[name] = page;
}
const tvContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const tv = await tvContext.newPage();
await tv.goto(`${BASE}/familieparty/spiel/tv?code=${code}`, { waitUntil: 'domcontentloaded' });
await sleep(1400);
await host.getByRole('button', { name: /^Partie starten/ }).first().click();
await sleep(2500);

const state = async () => fetch(`${BASE}/api/spiele/${code}/state?view=tv`, { signal: AbortSignal.timeout(8000) }).then((r) => r.json());
let room = await state();
console.log('phase', room.phase, room.players.map((p) => p.name), room.familieparty?.handCounts);
const nicoPad = pads.nico;
await nicoPad.locator('.fp-hand').waitFor({ timeout: 15000 });
await nicoPad.locator('.fp-hand__karte').first().scrollIntoViewIfNeeded();
await sleep(300);
await nicoPad.screenshot({ path: `${OUT}/01-hand-390.png` });
await tv.screenshot({ path: `${OUT}/01-turn-tv.png` });
const cards = await nicoPad.locator('.fp-hand__karte').allInnerTexts();
console.log('cards', cards);
const labels = await nicoPad.locator('.fp-hand__karte').evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')));
console.log('labels', labels);
// Bevorzugt eine Karte mit sichtbarer Punkte- oder Feldwirkung.
let chosen = nicoPad.locator('.fp-hand__karte').filter({ hasText: /Feld weiter|Taler|Feld vor/ }).first();
if (!(await chosen.count())) chosen = nicoPad.locator('.fp-hand__karte').first();
const chosenText = await chosen.innerText();
const chosenLabel = await chosen.getAttribute('aria-label');
console.log('chosen', chosenText, chosenLabel);
const before = await state();
await chosen.click();
const confirm = nicoPad.getByRole('button', { name: 'Du selbst', exact: true });
if (await confirm.count()) await confirm.click();
await sleep(350);
const after = await state();
await tv.locator('.fp-hand-reveal').waitFor({ timeout: 5000 });
await sleep(250);
await tv.screenshot({ path: `${OUT}/02-reveal-tv.png` });
await nicoPad.screenshot({ path: `${OUT}/02-after-card-390.png` });
console.log('before', JSON.stringify({ coins: before.familieparty?.coins, hand: before.familieparty?.handCounts, roll: before.familieparty?.lastRoll }));
console.log('after', JSON.stringify({ coins: after.familieparty?.coins, hand: after.familieparty?.handCounts, roll: after.familieparty?.lastRoll, reveal: after.familieparty?.handReveal }));
fs.writeFileSync('/tmp/l-hand-proof.json', JSON.stringify({ code, chosenText, chosenLabel, before: before.familieparty, after: after.familieparty }, null, 2));

// Nach dem Reveal würfeln, damit der Zug mit der Karte messbar weitergeht.
await sleep(2800);
await nicoPad.getByRole('button', { name: /Würfeln/ }).first().click();
await sleep(1600);
const rolled = await state();
console.log('rolled', JSON.stringify({ phase: rolled.phase, roll: rolled.familieparty?.lastRoll, positions: rolled.familieparty?.positions }));
fs.writeFileSync('/tmp/l-roll-proof.json', JSON.stringify({ code, beforeRoll: after.familieparty, afterRoll: rolled.familieparty }, null, 2));
await tv.screenshot({ path: `${OUT}/03-roll-tv.png` });
await browser.close();
