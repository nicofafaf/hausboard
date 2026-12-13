import fs from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = 'http://127.0.0.1:3007';
const OUT = 'screenshots/runde-l';
const code = '146250';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const codes = { nico: '28660', selina: '08162', lukas: '65878' };
const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});
async function login(page, pin) {
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await sleep(1200);
  if (await page.getByRole('button', { name: 'Ziffer 1', exact: true }).count()) {
    for (const digit of pin) await page.getByRole('button', { name: `Ziffer ${digit}`, exact: true }).click();
    const go = page.getByRole('button', { name: 'Code bestätigen', exact: true });
    if (await go.isEnabled().catch(() => false)) await go.click();
    await page.waitForURL(/neu=1/, { timeout: 12000 }).catch(() => {});
  }
  console.log('login', page.url());
}
async function state() {
  try {
    return await fetch(`${BASE}/api/spiele/${code}/state?view=tv`, { signal: AbortSignal.timeout(8000) }).then((r) => r.json());
  } catch {
    return null;
  }
}
async function waitFor(predicate, timeout = 30000) {
  const until = Date.now() + timeout;
  while (Date.now() < until) {
    const room = await state();
    if (room && predicate(room)) return room;
    await sleep(180);
  }
  throw new Error('Zustand kam nicht');
}
async function force(game) {
  const response = await fetch(`${BASE}/api/dev/schleuse`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ op: 'force', code, game }),
  }).then((r) => r.json());
  console.log('force', game, response);
  return response;
}
async function answer(game, pad, room) {
  const box = pad.locator('.fp-pad__task');
  await box.waitFor({ state: 'visible', timeout: 12000 });
  await box.scrollIntoViewIfNeeded();
  const text = await box.innerText();
  console.log('task text', text.slice(0, 240).replaceAll('\n', ' | '));
  if (game === 'karte-02-zahlenjagd-campus') {
    const buttons = box.locator('button:visible');
    const labels = await buttons.allInnerTexts();
    let answerValue = null;
    let match = text.match(/Suche die Zahl (\d+)/);
    if (match) answerValue = Number(match[1]);
    match = text.match(/Wie viel ist (\d+)\s*[−-]\s*(\d+)/);
    if (match) answerValue = Number(match[1]) - Number(match[2]);
    match = text.match(/Wie viel ist (\d+)\s*[×x]\s*(\d+)/);
    if (match) answerValue = Number(match[1]) * Number(match[2]);
    console.log('answer', answerValue, labels.slice(0, 8));
    const target = labels.find((label) => label.trim() === String(answerValue));
    if (target) await buttons.filter({ hasText: new RegExp(`^${target.trim()}$`) }).first().click({ force: true });
  } else if (game === 'karte-05-altstadt-wo-war-das') {
    const buttons = box.locator('button:visible');
    console.log('altstadt options', (await buttons.allInnerTexts()).slice(0, 8));
    await buttons.first().click({ force: true });
  } else if (game === 'karte-06-rathaus-sortieren') {
    const done = box.locator('button:visible').filter({ hasText: /Fertig/ }).first();
    console.log('fertig?', await done.count());
    if (await done.count()) await done.click({ force: true });
  } else if (game === 'karte-09-deutschhof-was-passt-nicht') {
    const detail = room.familieparty?.minigame?.tv?.detail ?? '';
    const category = detail.split('Thema: ')[1] ?? '';
    const odd = {
      'Flüsse': 'Kilianskirche',
      'Museen': 'Neckarsteg',
      'Bauwerke in Heilbronn': 'Brezel',
      'Stadtteile': 'Lauffen',
    }[category];
    console.log('category', category, 'odd', odd);
    const button = box.getByRole('button', { name: odd, exact: true });
    if (await button.count()) await button.click({ force: true });
  }
  await sleep(200);
}

const pads = {};
for (const name of ['selina', 'lukas', 'nico']) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  await login(page, codes[name]);
  await page.goto(`${BASE}/spiele/familieparty/${code}`, { waitUntil: 'domcontentloaded' });
  pads[name] = page;
}
const tv = await browser.newPage({ viewport: { width: 1280, height: 720 } });
tv.setDefaultTimeout(20000);
await tv.goto(`${BASE}/familieparty/spiel/tv?code=${code}`, { waitUntil: 'domcontentloaded' });
await sleep(1200);

const games = ['karte-02-zahlenjagd-campus', 'karte-05-altstadt-wo-war-das', 'karte-06-rathaus-sortieren', 'karte-09-deutschhof-was-passt-nicht'];
const proof = { players: (await state())?.players?.map((p) => p.name), games: {} };
for (let index = 0; index < games.length; index += 1) {
  const game = games[index];
  const short = game.split('-')[1];
  console.log('--- start', game);
  const current = await state();
  const currentGame = current?.familieparty?.minigame?.gameId;
  if (currentGame !== game) {
    if (current?.familieparty?.minigame) {
      await waitFor((r) => !r.familieparty?.minigame, 20000).catch(() => {});
    }
    await force(game);
  }
  let room = await waitFor((r) => r.familieparty?.minigame?.status === 'lauf', 35000);
  const pad = pads.nico;
  const box = pad.locator('.fp-pad__task');
  await box.waitFor({ state: 'visible', timeout: 15000 });
  await box.scrollIntoViewIfNeeded();
  await sleep(250);
  await tv.screenshot({ path: `${OUT}/${short}-task-tv.png` });
  await pad.screenshot({ path: `${OUT}/${short}-task-390.png` });
  await box.screenshot({ path: `${OUT}/${short}-task-control.png` });
  await answer(game, pad, room);

  // Weitere Eingaben, bis die Auswertung da ist (Karte 02/09 haben mehrere Aufgaben).
  let ended = null;
  const until = Date.now() + 35000;
  while (Date.now() < until) {
    room = await state();
    if (room?.familieparty?.minigame?.result) {
      ended = room;
      break;
    }
    if (game === 'karte-02-zahlenjagd-campus' || game === 'karte-09-deutschhof-was-passt-nicht') {
      const current = room?.familieparty?.minigame;
      if (current?.status === 'lauf') await answer(game, pad, room).catch(() => {});
    }
    await sleep(450);
  }
  if (!ended) throw new Error(`Kein Ergebnis für ${game}`);
  const result = ended.familieparty.minigame.result;
  console.log('RESULT', game, result.winnerName, result.ranking);
  await tv.locator('.fp-game__kicker').filter({ hasText: 'Auswertung' }).waitFor({ timeout: 8000 });
  await sleep(300);
  await tv.screenshot({ path: `${OUT}/${short}-result-tv.png` });
  proof.games[game] = {
    winnerId: result.winnerId,
    winnerName: result.winnerName,
    ranking: result.ranking,
    taskScreenshot: `${OUT}/${short}-task-390.png`,
    resultScreenshot: `${OUT}/${short}-result-tv.png`,
  };
  fs.writeFileSync('/tmp/l-games-proof.json', JSON.stringify(proof, null, 2));
  await waitFor((r) => !r.familieparty?.minigame, 20000).catch(() => {});
  await sleep(700);
}
fs.writeFileSync('/tmp/l-games-proof.json', JSON.stringify(proof, null, 2));
console.log(JSON.stringify(proof, null, 2));
await browser.close();
