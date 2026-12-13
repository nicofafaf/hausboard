import fs from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = 'http://127.0.0.1:3007';
const OUT = 'screenshots/runde-j';
fs.mkdirSync(OUT, { recursive: true });
const codes = { nico: '28660', selina: '08162', lukas: '65878' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const proof = {};

const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});

async function login(page, code) {
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await sleep(800);
  for (const digit of code) await page.getByRole('button', { name: `Ziffer ${digit}`, exact: true }).click();
  const go = page.getByRole('button', { name: 'Code bestätigen', exact: true });
  if (await go.isEnabled().catch(() => false)) await go.click();
  await page.waitForURL(/neu=1/, { timeout: 15000 });
}
async function contextFor(name, viewport = { width: 390, height: 844 }) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  await login(page, codes[name]);
  return { context, page };
}
const force = async (code, game) => {
  const res = await fetch(`${BASE}/api/dev/schleuse`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ op: 'force', code, game }),
  });
  return res.json();
};

const hostSession = await contextFor('nico', { width: 1280, height: 720 });
const host = hostSession.page;
await host.goto(`${BASE}/familieparty/spiel`, { waitUntil: 'domcontentloaded' });
await sleep(1000);
await host.locator('button').filter({ hasText: 'Partie starten' }).first().click();
await host.getByRole('button', { name: '15 Min.', exact: true }).waitFor({ state: 'visible', timeout: 15000 });
await host.getByRole('button', { name: '15 Min.', exact: true }).click();
await host.getByRole('button', { name: '3', exact: true }).click();
await host.getByRole('button', { name: 'Weiter zu den Charakteren', exact: true }).click();
await sleep(600);
await host.getByRole('button', { name: 'Raum öffnen', exact: true }).click();
let code = null;
for (let i = 0; i < 40 && !code; i += 1) {
  await sleep(250);
  code = new URL(host.url()).searchParams.get('code');
}
if (!code) throw new Error(`Kein Raum: ${host.url()}`);
console.log('room', code);

// Nur Nico bleibt am Handy offen; Selina und Lukas setzen sich und schließen.
for (const name of ['selina', 'lukas']) {
  const session = await contextFor(name);
  await session.page.goto(`${BASE}/spiele/familieparty/${code}`, { waitUntil: 'domcontentloaded' });
  await sleep(800);
  await session.context.close();
}
await hostSession.context.close();
const nicoSession = await contextFor('nico');
await nicoSession.page.goto(`${BASE}/spiele/familieparty/${code}`, { waitUntil: 'domcontentloaded' });
const pads = { nico: nicoSession.page };

const tvContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const tv = await tvContext.newPage();
tv.setDefaultTimeout(15000);
await tv.goto(`${BASE}/familieparty/spiel/tv?code=${code}`, { waitUntil: 'domcontentloaded' });
await sleep(1000);

async function tvHas(text, timeout = 12000) {
  const until = Date.now() + timeout;
  while (Date.now() < until) {
    if ((await tv.locator('body').innerText()).includes(text)) return true;
    await sleep(200);
  }
  throw new Error(`TV ohne "${text}"`);
}
async function resultShot(name, label) {
  await tvHas('Ergebnis');
  await sleep(900);
  const measure = await tv.evaluate(() => {
    const rect = (s) => {
      const el = document.querySelector(s);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom) };
    };
    return {
      scrollHeight: document.scrollingElement?.scrollHeight ?? 0,
      innerHeight,
      game: rect('.fp-game'),
      result: rect('.fp-game__result'),
      record: rect('.fp-game__record'),
    };
  });
  proof[`${name}Result`] = measure;
  console.log(name, JSON.stringify(measure));
  await tv.screenshot({ path: `${OUT}/${name}-result-tv.png`, timeout: 8000 });
  await pads.nico.screenshot({ path: `${OUT}/${name}-result-pad.png`, timeout: 8000 });
}

// Karte 01: grüne Kräne am TV erkennen und am Handy tippen.
console.log('force01', await force(code, 'karte-01-hafen-blitz'));
await sleep(400);
await tv.reload({ waitUntil: 'domcontentloaded' });
await pads.nico.reload({ waitUntil: 'domcontentloaded' });
await tvHas('Grün: tippen');
const task01 = pads.nico.locator('.fp-pad__task');
await task01.locator('button').first().waitFor({ state: 'visible', timeout: 15000 });
await sleep(3400);
await tv.screenshot({ path: `${OUT}/21-karte01-task-tv.png`, timeout: 8000 });
await pads.nico.screenshot({ path: `${OUT}/21-karte01-task-pad.png`, timeout: 8000 });
const buttons = task01.locator('button:visible');
const buttonCount = await buttons.count();
proof.karte01Buttons = buttonCount;
let taps = 0;
for (let tick = 0; tick < 42; tick += 1) {
  const green = await tv.locator('.fp-game__cell.is-good').first().evaluate((el) =>
    el.parentElement ? Array.from(el.parentElement.children).indexOf(el) : -1,
  ).catch(() => -1);
  if (green >= 0 && green < buttonCount) {
    await buttons.nth(green).click({ force: true, timeout: 700 }).catch(() => {});
    taps += 1;
  }
  await sleep(180);
}
proof.karte01Taps = taps;
await resultShot('21-karte01');
await sleep(6000);

// Karte 04: exakte Strecke 350 m schätzen.
console.log('force04', await force(code, 'karte-04-neckarturm-wie-weit'));
await sleep(400);
await tv.reload({ waitUntil: 'domcontentloaded' });
await pads.nico.reload({ waitUntil: 'domcontentloaded' });
await tvHas('Neckarturm: Wie weit?');
const task04 = pads.nico.locator('.fp-pad__task');
const range = task04.locator('input[type=range]').first();
await range.waitFor({ state: 'visible', timeout: 15000 });
await sleep(3400);
await tv.screenshot({ path: `${OUT}/22-karte04-task-tv.png`, timeout: 8000 });
await pads.nico.screenshot({ path: `${OUT}/22-karte04-task-pad.png`, timeout: 8000 });
await range.evaluate((el) => {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(el, '350');
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
});
const confirm = task04.locator('button:visible').filter({ hasText: /Strecke schätzen|Bestätigen|Schätzen/ }).first();
proof.karte04Confirm = await confirm.count();
if (await confirm.count()) await confirm.click({ force: true, timeout: 3000 });
await resultShot('22-karte04');

fs.writeFileSync('/tmp/force-proof.json', JSON.stringify(proof, null, 2));
console.log(JSON.stringify(proof));
await browser.close();
