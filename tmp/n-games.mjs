import fs from 'node:fs';
import { chromium } from 'playwright-core';
const BASE = 'http://127.0.0.1:3008';
const OUT = 'screenshots/runde-n';
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});

async function login(page, pin) {
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await sleep(1_200);
  if (await page.getByRole('button', { name: 'Ziffer 1', exact: true }).count()) {
    for (const digit of pin) {
      await page.getByRole('button', { name: `Ziffer ${digit}`, exact: true }).click();
      await sleep(90);
    }
    const go = page.getByRole('button', { name: 'Code bestätigen', exact: true });
    if (await go.isEnabled().catch(() => false)) await go.click();
    await page.waitForURL(/neu=1/, { timeout: 12_000 }).catch(() => {});
    await sleep(800);
  }
}

const host = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await login(host, '28660');
await host.goto(`${BASE}/familieparty/spiel`, { waitUntil: 'domcontentloaded' });
await sleep(1_400);
await host.getByRole('button', { name: /^Partie starten/ }).first().click();
await sleep(800);
await host.locator('button').filter({ hasText: /^15 Min\.$/ }).first().click();
await host.locator('button').filter({ hasText: /^3$/ }).first().click();
await host.getByRole('button', { name: 'Weiter zu den Charakteren', exact: true }).click();
await sleep(700);
await host.getByRole('button', { name: 'Raum öffnen', exact: true }).click();
let code = null;
for (let i = 0; i < 60 && !code; i += 1) {
  await sleep(250);
  code = new URL(host.url()).searchParams.get('code');
}
if (!code) throw new Error('Kein Raumcode');
console.log('room', code);

const pads = {};
for (const [pin, name] of [['08162', 'Selina'], ['65878', 'Lukas'], ['28660', 'Nico']]) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await login(page, pin);
  await page.goto(`${BASE}/spiele/familieparty/${code}`, { waitUntil: 'domcontentloaded' });
  pads[name] = page;
}
const tv = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await tv.goto(`${BASE}/familieparty/spiel/tv?code=${code}`, { waitUntil: 'domcontentloaded' });
await sleep(1_200);
await host.getByRole('button', { name: /^Partie starten/ }).first().click();
await sleep(1_800);

async function state() {
  return fetch(`${BASE}/api/spiele/${code}/state?view=tv`, {
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  }).then((r) => r.json());
}
async function wait(pred, timeout = 30_000) {
  const until = Date.now() + timeout;
  let last = 0;
  while (Date.now() < until) {
    const room = await state().catch(() => null);
    if (room && pred(room)) return room;
    if (Date.now() - last > 2_000) {
      last = Date.now();
      console.log('wait', room?.phase, room?.familieparty?.minigame?.status, room?.familieparty?.minigame?.gameId);
    }
    await sleep(150);
  }
  throw new Error('timeout');
}
async function force(game) {
  const result = await fetch(`${BASE}/api/dev/schleuse`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ op: 'force', code, game, offsetMs: 8_200 }),
  }).then((r) => r.json());
  console.log('force', game, result);
  return result;
}
async function coins(playerId, value) {
  const result = await fetch(`${BASE}/api/dev/schleuse`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ op: 'coins', code, playerId, coins: value }),
  }).then((r) => r.json());
  console.log('coins', playerId, value, result);
}
async function setRange(page, value) {
  const input = page.locator('.fp-pad__task input[type=range]');
  await input.waitFor({ state: 'visible', timeout: 10_000 });
  await input.evaluate((el, next) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(el, String(next));
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, value);
  await sleep(150);
}
async function clickPhone(name, label) {
  const box = pads[name].locator('.fp-pad__task');
  await box.getByRole('button', { name: label, exact: true }).first().click({ force: true, timeout: 1_200 }).catch(() => {});
}
async function clickPhoneIndex(name, index) {
  const box = pads[name].locator('.fp-pad__task');
  await box.locator('button').nth(index).click({ force: true, timeout: 1_200 }).catch(() => {});
}

const games = [
  { id: 'karte-03-merkfolge-kilianskirche', short: '03', name: 'Merkfolge' },
  { id: 'karte-07-stadtgalerie-farbcode', short: '07', name: 'Farbcode' },
  { id: 'karte-08-neckarsteg-pegel', short: '08', name: 'Pegel' },
  { id: 'karte-10-wartberg-hoehenblick', short: '10', name: 'Höhenblick' },
];

const proof = [];
const initial = await wait((room) => Boolean(room.familieparty) && room.phase !== 'lobby', 25_000);
const nicoId = initial.players.find((player) => player.name === 'Nico')?.id;
await coins(nicoId, 6);

for (const game of games) {
  await wait((room) => !room.familieparty?.minigame, 25_000).catch(() => {});
  await force(game.id);
  await pads.Nico.locator('.fp-pad__task').waitFor({ state: 'visible', timeout: 25_000 });
  await pads.Nico.locator('.fp-pad__task').scrollIntoViewIfNeeded();
  await sleep(350);
  await tv.screenshot({ path: `${OUT}/${game.short}-${game.name}-task-tv.png` });
  await pads.Nico.screenshot({ path: `${OUT}/${game.short}-${game.name}-task-390.png` });

  if (game.short === '03') {
    await sleep(1_400);
    await clickPhoneIndex('Nico', 1);
    await sleep(220);
    await clickPhoneIndex('Nico', 1);
    await clickPhoneIndex('Selina', 0);
    await clickPhoneIndex('Lukas', 2);
  } else if (game.short === '07') {
    await sleep(500);
    await clickPhone('Nico', 'Raute grün');
    await clickPhone('Selina', 'Kreis rot');
    await clickPhone('Lukas', 'Dreieck blau');
  } else if (game.short === '08') {
    await setRange(pads.Nico, 272);
    await setRange(pads.Selina, 100);
    await setRange(pads.Lukas, 200);
    await pads.Nico.getByRole('button', { name: 'Pegel schätzen', exact: true }).click({ force: true });
    await pads.Selina.getByRole('button', { name: 'Pegel schätzen', exact: true }).click({ force: true });
    await pads.Lukas.getByRole('button', { name: 'Pegel schätzen', exact: true }).click({ force: true });
  } else {
    await setRange(pads.Nico, 20);
    await setRange(pads.Selina, 100);
    await setRange(pads.Lukas, 200);
    await pads.Nico.getByRole('button', { name: 'Höhe schätzen', exact: true }).click({ force: true });
    await pads.Selina.getByRole('button', { name: 'Höhe schätzen', exact: true }).click({ force: true });
    await pads.Lukas.getByRole('button', { name: 'Höhe schätzen', exact: true }).click({ force: true });
  }

  const result = await wait((room) => room.familieparty?.minigame?.status === 'ergebnis', 25_000);
  await sleep(350);
  await tv.screenshot({ path: `${OUT}/${game.short}-${game.name}-result-tv.png` });
  await pads.Nico.screenshot({ path: `${OUT}/${game.short}-${game.name}-result-390.png` });
  const mini = result.familieparty.minigame;
  proof.push({
    game: game.id,
    winnerNames: mini.result?.winnerName ? [mini.result.winnerName] : [],
    ranking: mini.result?.ranking?.map((row) => ({ name: row.name, award: row.award })),
    coins: result.familieparty.coins,
    gummibandAudit: mini.gummibandAudit ?? null,
  });
  console.log(game.id, 'winner', mini.result?.winnerName, mini.result?.ranking);
  await wait((room) => !room.familieparty?.minigame, 20_000);
}

// Pool and Sofort selection at 1280x720.
await host.goto(`${BASE}/bereich/spiele/einzelspiel`, { waitUntil: 'networkidle' });
await sleep(1_000);
const poolLayout = await host.evaluate(() => ({
  scrollHeight: document.scrollingElement?.scrollHeight,
  innerHeight,
  bodyScroll: document.body.scrollHeight,
}));
await host.screenshot({ path: `${OUT}/pool-1280.png` });

await host.goto(`${BASE}/familieparty/spiel/sofort`, { waitUntil: 'networkidle' });
await sleep(1_000);
const sofortLayout = await host.evaluate(() => ({
  scrollHeight: document.scrollingElement?.scrollHeight,
  innerHeight,
  bodyScroll: document.body.scrollHeight,
}));
await host.screenshot({ path: `${OUT}/sofort-1280.png` });

fs.writeFileSync('/tmp/n-games-proof.json', JSON.stringify({ code, proof, poolLayout, sofortLayout }, null, 2));
console.log(JSON.stringify({ proof, poolLayout, sofortLayout }, null, 2));
await browser.close();
