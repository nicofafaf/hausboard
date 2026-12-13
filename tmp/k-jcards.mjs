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
async function phone(name) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  await login(page, codes[name]);
  return page;
}
async function waitText(page, text, timeout = 15000) {
  const until = Date.now() + timeout;
  while (Date.now() < until) {
    if ((await page.locator('body').innerText()).includes(text)) return;
    await sleep(250);
  }
  throw new Error(`Text fehlt: ${text}`);
}
async function force(code, game) {
  const data = await fetch(`${BASE}/api/dev/schleuse`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ op: 'force', code, game }),
  }).then((r) => r.json());
  console.log('force', game, data);
  return data;
}
async function state(code) {
  return fetch(`${BASE}/api/spiele/${code}/state?view=tv`).then((r) => r.json());
}

const hostContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const host = await hostContext.newPage();
host.setDefaultTimeout(15000);
await login(host, codes.nico);
await host.goto(`${BASE}/familieparty/spiel`, { waitUntil: 'domcontentloaded' });
await sleep(900);
await host.locator('button').filter({ hasText: 'Partie starten' }).first().click();
await host.getByRole('button', { name: '15 Min.', exact: true }).waitFor({ state: 'visible' });
await host.getByRole('button', { name: '15 Min.', exact: true }).click();
await host.getByRole('button', { name: '3', exact: true }).click();
await host.getByRole('button', { name: 'Weiter zu den Charakteren', exact: true }).click();
await sleep(500);
await host.getByRole('button', { name: 'Raum öffnen', exact: true }).click();
let code = null;
for (let i = 0; i < 50 && !code; i += 1) {
  await sleep(250);
  code = new URL(host.url()).searchParams.get('code');
}
if (!code) throw new Error(`Kein Raum: ${host.url()}`);
console.log('room', code);
await hostContext.close();

const pads = {};
for (const name of ['selina', 'lukas', 'nico']) {
  pads[name] = await phone(name);
  await pads[name].goto(`${BASE}/spiele/familieparty/${code}`, { waitUntil: 'domcontentloaded' });
  await sleep(900);
}
const tvContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const tv = await tvContext.newPage();
tv.setDefaultTimeout(15000);
await tv.goto(`${BASE}/familieparty/spiel/tv?code=${code}`, { waitUntil: 'domcontentloaded' });
await sleep(800);

await waitText(tv, 'Selina', 15000);
await waitText(tv, 'Lukas', 15000);

await force(code, 'karte-01-hafen-blitz');
await waitText(tv, 'Hafen-Blitz', 12000);
await pads.nico.locator('.fp-pad__task button').first().waitFor({ state: 'visible', timeout: 15000 });
await sleep(500);
await tv.screenshot({ path: `${OUT}/10-j-karte01-task-tv.png`, timeout: 8000 });
await pads.nico.screenshot({ path: `${OUT}/10-j-karte01-task-390.png`, timeout: 8000 });
const buttons = pads.nico.locator('.fp-pad__task button:visible');
const count = await buttons.count();
proof.karte01Buttons = count;
let taps = 0;
for (let tick = 0; tick < 42; tick += 1) {
  const green = await tv.locator('.fp-game__cell.is-good').first().evaluate((el) =>
    el.parentElement ? Array.from(el.parentElement.children).indexOf(el) : -1,
  ).catch(() => -1);
  if (green >= 0 && green < count) {
    await buttons.nth(green).click({ force: true, timeout: 600 }).catch(() => {});
    taps += 1;
  }
  await sleep(180);
}
proof.karte01Taps = taps;
await waitText(tv, 'Ergebnis', 20000);
await sleep(700);
await tv.screenshot({ path: `${OUT}/11-j-karte01-result-tv.png`, timeout: 8000 });
await pads.nico.screenshot({ path: `${OUT}/11-j-karte01-result-390.png`, timeout: 8000 });
proof.karte01Result = (await state(code)).familieparty?.minigame?.result ?? null;
console.log('result01', proof.karte01Result);
await sleep(6000);

await force(code, 'karte-04-neckarturm-wie-weit');
await waitText(tv, 'Neckarturm: Wie weit?', 12000);
await pads.nico.locator('input[type=range]').waitFor({ state: 'visible', timeout: 15000 });
await sleep(500);
await tv.screenshot({ path: `${OUT}/12-j-karte04-task-tv.png`, timeout: 8000 });
await pads.nico.screenshot({ path: `${OUT}/12-j-karte04-task-390.png`, timeout: 8000 });
const range = pads.nico.locator('input[type=range]').first();
await range.evaluate((el) => {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(el, '1000');
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
});
await pads.nico.locator('button').filter({ hasText: /Strecke schätzen|Bestätigen/ }).first().click({ force: true });
await waitText(tv, 'Ergebnis', 20000);
await sleep(700);
await tv.screenshot({ path: `${OUT}/13-j-karte04-result-tv.png`, timeout: 8000 });
await pads.nico.screenshot({ path: `${OUT}/13-j-karte04-result-390.png`, timeout: 8000 });
proof.karte04Result = (await state(code)).familieparty?.minigame?.result ?? null;
console.log('result04', proof.karte04Result);
proof.scroll = await tv.evaluate(() => ({ innerHeight, scrollHeight: document.scrollingElement?.scrollHeight }));

fs.writeFileSync('/tmp/k-jcards-proof.json', JSON.stringify(proof, null, 2));
console.log(JSON.stringify(proof));
await browser.close();
