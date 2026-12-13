import fs from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = 'http://127.0.0.1:3007';
const OUT = 'screenshots/runde-j';
fs.mkdirSync(OUT, { recursive: true });
const codes = { nico: '28660', selina: '08162', lukas: '65878' };
const ids = { nico: 'p:nico', selina: 'p:selina', lukas: 'p:lukas' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const proof = {};

const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});

async function login(page, code) {
  await page.goto(BASE, { waitUntil: 'networkidle' });
  for (const digit of code) await page.getByRole('button', { name: `Ziffer ${digit}`, exact: true }).click();
  const go = page.getByRole('button', { name: 'Code bestätigen', exact: true });
  if (await go.isEnabled().catch(() => false)) await go.click();
  await page.waitForURL(/neu=1/, { timeout: 10000 });
  await page.waitForLoadState('networkidle');
}
async function contextFor(name, viewport = { width: 390, height: 844 }) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  await login(page, codes[name]);
  return { context, page };
}
const state = async (code) =>
  (await fetch(`${BASE}/api/spiele/${code}/state?view=tv`, { signal: AbortSignal.timeout(4000) }).then((r) => r.json())).familieparty;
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
await host.goto(`${BASE}/familieparty/spiel`, { waitUntil: 'networkidle' });
await host.locator('button').filter({ hasText: 'Partie starten' }).first().click();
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

const pads = {};
for (const name of ['selina', 'lukas']) {
  const session = await contextFor(name);
  await session.page.goto(`${BASE}/spiele/familieparty/${code}`, { waitUntil: 'domcontentloaded' });
  pads[name] = session.page;
}
const nicoSession = await contextFor('nico');
await nicoSession.page.goto(`${BASE}/spiele/familieparty/${code}`, { waitUntil: 'domcontentloaded' });
pads.nico = nicoSession.page;

const tvContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const tv = await tvContext.newPage();
tv.setDefaultTimeout(30000);
await tv.goto(`${BASE}/familieparty/spiel/tv?code=${code}`, { waitUntil: 'domcontentloaded' });
await sleep(1200);
// Die lokale Testroute startet die Lobby vor dem erzwungenen Minispiel.
await host.close();
await sleep(800);

const measure = async (label) => {
  const data = await tv.evaluate(() => {
    const rect = (selector) => {
      const el = document.querySelector(selector);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom) };
    };
    return {
      scrollHeight: document.scrollingElement?.scrollHeight ?? 0,
      innerHeight: window.innerHeight,
      result: rect('.fp-game__result'),
      record: rect('.fp-game__record'),
    };
  });
  console.log('measure', label, JSON.stringify(data));
  return data;
};

async function waitStatus(want, limit = 120) {
  for (let i = 0; i < limit; i += 1) {
    const f = await state(code);
    if (f?.minigame?.status === want) return f.minigame;
    await sleep(250);
  }
  throw new Error(`Status ${want} nicht erreicht: ${JSON.stringify((await state(code))?.minigame?.status)}`);
}

async function playKarte01() {
  console.log('force 01', await force(code, 'karte-01-hafen-blitz'));
  const game = await waitStatus('lauf');
  console.log('01 lauf', game.title);
  proof.karte01 = { title: game.title, gameId: game.gameId };
  await sleep(3400);
  console.log('01 nach countdown');
  await tv.screenshot({ path: `${OUT}/21-karte01-tv.png`, timeout: 5000, animations: 'disabled' }).catch((e) => console.log('tv shot', String(e).slice(0, 100)));
  await pads.nico.screenshot({ path: `${OUT}/21-karte01-pad.png`, timeout: 5000, animations: 'disabled' }).catch((e) => console.log('pad shot', String(e).slice(0, 100)));
  const task = pads.nico.locator('.fp-pad__task');
  const buttons = task.locator('button:visible');
  const buttonCount = await buttons.count();
  proof.karte01.phoneButtons = buttonCount;
  for (let tick = 0; tick < 40; tick += 1) {
    const green = await tv.locator('.fp-game__cell.is-good').first().evaluate((el) =>
      el.parentElement ? Array.from(el.parentElement.children).indexOf(el) : -1,
    ).catch(() => -1);
    if (green >= 0 && green < buttonCount) {
      await buttons.nth(green).click({ force: true, timeout: 700 }).catch(() => {});
    }
    await sleep(180);
  }
  const result = await waitStatus('ergebnis', 80);
  console.log('01 ergebnis');
  proof.karte01.result = result.result;
  await sleep(300);
  await tv.screenshot({ path: `${OUT}/21-karte01-result-tv.png`, timeout: 5000, animations: 'disabled' }).catch((e) => console.log('result tv shot', String(e).slice(0, 100)));
  await pads.nico.screenshot({ path: `${OUT}/21-karte01-result-pad.png`, timeout: 5000, animations: 'disabled' }).catch((e) => console.log('result pad shot', String(e).slice(0, 100)));
  proof.karte01.layout1280 = await measure('karte01-1280');
  await tv.setViewportSize({ width: 1920, height: 1080 });
  await sleep(250);
  await tv.screenshot({ path: `${OUT}/21-karte01-result-1920.png` });
  proof.karte01.layout1920 = await measure('karte01-1920');
  await tv.setViewportSize({ width: 1280, height: 720 });
  await sleep(6000);
}

async function playKarte04() {
  console.log('force 04', await force(code, 'karte-04-neckarturm-wie-weit'));
  const game = await waitStatus('lauf');
  proof.karte04 = { title: game.title, gameId: game.gameId };
  await sleep(3400);
  await tv.screenshot({ path: `${OUT}/22-karte04-tv.png`, timeout: 5000, animations: 'disabled' }).catch((e) => console.log('tv04 shot', String(e).slice(0, 100)));
  await pads.nico.screenshot({ path: `${OUT}/22-karte04-pad.png`, timeout: 5000, animations: 'disabled' }).catch((e) => console.log('pad04 shot', String(e).slice(0, 100)));
  const task = pads.nico.locator('.fp-pad__task');
  const range = task.locator('input[type=range]').first();
  if (await range.count()) {
    await range.evaluate((el) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(el, '600');
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }
  const confirm = task.locator('button:visible').filter({ hasText: /Strecke schätzen|Bestätigen|Schätzen/ }).first();
  proof.karte04.confirm = await confirm.count();
  if (await confirm.count()) await confirm.click({ force: true, timeout: 2000 }).catch(() => {});
  const result = await waitStatus('ergebnis', 100);
  proof.karte04.result = result.result;
  await sleep(300);
  await tv.screenshot({ path: `${OUT}/22-karte04-result-tv.png`, timeout: 5000, animations: 'disabled' }).catch((e) => console.log('result04 tv shot', String(e).slice(0, 100)));
  await pads.nico.screenshot({ path: `${OUT}/22-karte04-result-pad.png`, timeout: 5000, animations: 'disabled' }).catch((e) => console.log('result04 pad shot', String(e).slice(0, 100)));
  proof.karte04.layout1280 = await measure('karte04-1280');
  await tv.setViewportSize({ width: 1920, height: 1080 });
  await sleep(250);
  await tv.screenshot({ path: `${OUT}/22-karte04-result-1920.png` });
  proof.karte04.layout1920 = await measure('karte04-1920');
}

await playKarte01();
await playKarte04();
fs.writeFileSync('/tmp/runde-j-force-proof.json', JSON.stringify(proof, null, 2));
console.log('PROOF', JSON.stringify(proof));
console.log('SAVED');
await browser.close();
