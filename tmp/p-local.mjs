import fs from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = 'http://127.0.0.1:3008';
const OUT = 'screenshots/runde-p';
fs.mkdirSync(OUT, { recursive: true });
const PIN = { Nico: '28660', Selina: '08162', Lukas: '65878' };
const PLAYERS = ['Nico', 'Selina', 'Lukas'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const proof = { base: BASE, startedAt: new Date().toISOString(), errors: {}, rounds: [], minigames: [], screenshots: [] };

const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});

function watch(page, label) {
  proof.errors[label] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') proof.errors[label].push(`console: ${message.text().slice(0, 200)}`);
  });
  page.on('pageerror', (error) => proof.errors[label].push(`pageerror: ${String(error.message).slice(0, 200)}`));
  page.on('response', (response) => {
    if (response.status() >= 500) proof.errors[label].push(`http ${response.status()}: ${response.url()}`);
  });
}

async function login(page, pin) {
  for (let versuch = 0; versuch < 3; versuch += 1) {
    await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    const keypad = page.getByRole('button', { name: 'Ziffer 1', exact: true });
    const sichtbar = await keypad.waitFor({ state: 'visible', timeout: 20_000 }).then(() => true).catch(() => false);
    if (!sichtbar) continue;
    for (const d of pin) {
      const aria = page.getByRole('button', { name: `Ziffer ${d}`, exact: true }).first();
      await aria.click({ timeout: 8000 });
      await sleep(120);
    }
    const ok = page.getByRole('button', { name: 'Code bestätigen', exact: true });
    const okKnopf = (await ok.count()) ? ok.first() : page.locator('button').filter({ hasText: /^(OK|Code bestätigen)$/ }).first();
    await okKnopf.click({ timeout: 8000 });
    await page.waitForURL((url) => !url.search.includes('fehler=code'), { timeout: 20_000 }).catch(() => {});
    await sleep(1200);
    if (!page.url().includes('fehler=code')) break;
  }
  console.log('login', pin, page.url());
}

async function state(code) {
  const response = await fetch(`${BASE}/api/spiele/${code}/state?view=tv`, {
    cache: 'no-store',
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error(`state ${response.status}`);
  return response.json();
}

async function waitState(code, predicate, timeout = 45_000, label = '') {
  const until = Date.now() + timeout;
  let last = '';
  while (Date.now() < until) {
    const room = await state(code).catch(() => null);
    if (room) {
      const tag = `${room.phase} r${room.familieparty?.round}/${room.familieparty?.totalRounds} ${room.familieparty?.turnName ?? ''} mini=${room.familieparty?.minigame?.status ?? '-'}`;
      if (tag !== last) {
        console.log('state', label, tag);
        last = tag;
      }
      if (predicate(room)) return room;
    }
    await sleep(220);
  }
  throw new Error(`timeout ${label}`);
}

async function clickOn(page, names, timeout = 2500) {
  for (const name of names) {
    const locator = page.getByRole('button', { name, exact: true }).first();
    if (await locator.count().catch(() => 0)) {
      try {
        await locator.click({ force: true, timeout });
        return true;
      } catch {}
    }
  }
  return false;
}

async function reloadPad(page, url) {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45_000 });
  await sleep(900);
}

function playerFor(room, id) {
  return room.players.find((player) => player.id === id)?.name ?? null;
}

async function sampleAudio(page, ms = 2200) {
  const rows = [];
  const until = Date.now() + ms;
  while (Date.now() < until) {
    const value = await page.evaluate(() => window.__fpKlangState?.() ?? null).catch(() => null);
    if (value) rows.push(value);
    await sleep(25);
  }
  return {
    maxRms: Math.max(0, ...rows.map((row) => row.rms)),
    states: [...new Set(rows.map((row) => row.state))],
    samples: rows.length,
  };
}

async function startMinigameIfPossible(code, room, pads, round) {
  if (proof.rounds.find((entry) => entry.round === round)?.minigame) return false;
  const turnName = room.familieparty?.turnName;
  const pad = pads[turnName];
  if (!pad) return false;
  const candidate = pad.getByRole('button', { name: /Glücksrunde starten/ }).first();
  if (!(await candidate.count().catch(() => 0))) return false;
  try {
    await candidate.click({ force: true, timeout: 3000 });
    console.log('clicked Glücksrunde', round, turnName);
    return true;
  } catch {
    return false;
  }
}

async function playMinigame(pads, tv, code, round) {
  const startedAt = Date.now();
  let room = await waitState(code, (r) => Boolean(r.familieparty?.minigame), 25_000, `mini-start-${round}`);
  let mini = room.familieparty.minigame;
  console.log('minigame', round, mini.gameId, mini.status);
  const entry = {
    round,
    gameId: mini.gameId,
    mode: mini.mode,
    startedAt: new Date().toISOString(),
    coinsBefore: { ...room.familieparty.coins },
    taskText: {},
  };
  let screenshotDone = false;
  let lastAnswer = 0;

  while (Date.now() - startedAt < 70_000) {
    room = await state(code).catch(() => null);
    if (!room) {
      await sleep(300);
      continue;
    }
    mini = room.familieparty?.minigame;
    if (!mini) break;
    if (mini.status === 'ergebnis') {
      entry.result = mini.result ?? null;
      entry.coinsAfter = { ...room.familieparty.coins };
      entry.endedAt = new Date().toISOString();
      const klang = await sampleAudio(tv, 1800);
      proof.audio = { ...(proof.audio ?? {}), minispiel: { ...klang, spur: await tv.evaluate(() => (window.__fpKlang ?? []).map((s) => s.art).slice(-3)).catch(() => null) } };
      console.log('audio minispiel', proof.audio.minispiel);
      await sleep(150);
      await tv.screenshot({ path: `${OUT}/live-minigame-result-tv.png` });
      await pads.Nico.screenshot({ path: `${OUT}/live-minigame-result-390.png` });
      proof.screenshots.push(`${OUT}/live-minigame-result-tv.png`, `${OUT}/live-minigame-result-390.png`);
      break;
    }
    if (['wetten', 'angebot', 'auswahl'].includes(mini.status)) {
      await sleep(500);
      continue;
    }
    if (mini.status === 'lauf') {
      for (const [name, pad] of Object.entries(pads)) {
        const task = pad.locator('.fp-pad__task');
        if (!(await task.count().catch(() => 0))) continue;
        if (!(await task.isVisible().catch(() => false))) continue;
        if (!screenshotDone) {
          entry.taskText[name] = (await task.innerText().catch(() => '')).slice(0, 500);
          try {
            await pad.screenshot({ path: `${OUT}/live-minigame-task-390.png` });
            await tv.screenshot({ path: `${OUT}/live-minigame-task-tv.png` });
            proof.screenshots.push(`${OUT}/live-minigame-task-390.png`, `${OUT}/live-minigame-task-tv.png`);
            screenshotDone = true;
          } catch {}
        }
        if (Date.now() - lastAnswer < 350) continue;
        lastAnswer = Date.now();
        // Numbers and ranges first.
        const number = task.locator('input[type=number]:visible').first();
        if (await number.count().catch(() => 0)) {
          const min = Number((await number.getAttribute('min')) ?? 0);
          const max = Number((await number.getAttribute('max')) ?? 999);
          await number.fill(String(Math.round((min + max) / 2))).catch(() => {});
          await clickOn(pad, [/Tippen/, /Schätzen/, /Bestätigen/, /Abgeben/]);
          continue;
        }
        const range = task.locator('input[type=range]:visible').first();
        if (await range.count().catch(() => 0)) {
          const min = Number((await range.getAttribute('min')) ?? 0);
          const max = Number((await range.getAttribute('max')) ?? 100);
          const step = Number((await range.getAttribute('step')) ?? 1);
          const value = Math.round((((min + max) / 2) / step) * step);
          await range.evaluate((el, next) => {
            const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
            setter.call(el, String(next));
            el.dispatchEvent(new Event('input', { bubbles: true }));
            el.dispatchEvent(new Event('change', { bubbles: true }));
          }, value).catch(() => {});
          await clickOn(pad, [/Bestätigen/, /Schätzen/, /Tippen/]);
          continue;
        }
        // Tap and choice: a visible enabled button, prefer a task button.
        const submit = task.getByRole('button', { name: /^(Abgeben|Fertig|Richtig|Bestätigen)$/ }).first();
        if (await submit.count().catch(() => 0)) {
          await submit.click({ force: true, timeout: 1200 }).catch(() => {});
          continue;
        }
        const buttons = task.locator('button:visible:not([disabled])');
        const count = await buttons.count().catch(() => 0);
        if (count > 0) {
          await buttons.nth(Math.min(count - 1, 1)).click({ force: true, timeout: 1200 }).catch(() => {});
        }
      }
    }
    await sleep(260);
  }

  if (!entry.result) throw new Error(`minigame ${round} did not finish`);
  console.log('minigame result', round, entry.gameId, entry.result.winnerName, entry.result.ranking?.map((r) => `${r.name}:${r.award}`).join(','));
  proof.minigames.push(entry);
  const roundEntry = proof.rounds.find((r) => r.round === round);
  if (roundEntry) roundEntry.minigame = { gameId: entry.gameId, winner: entry.result.winnerName, ranking: entry.result.ranking };
  fs.writeFileSync('/tmp/p-live-proof.json', JSON.stringify(proof, null, 2));
  return room;
}

async function handleTurn(code, room, pads) {
  const fp = room.familieparty;
  const name = fp.turnName;
  const pad = pads[name];
  if (!pad) return;
  if (room.phase === 'wurf') {
    const ok = await clickOn(pad, [/Würfeln/]);
    if (!ok) await reloadPad(pad, `${BASE}/spiele/familieparty/${code}`);
    else await sleep(700);
    return;
  }
  if (room.phase === 'gabelung') {
    const target = pad.locator('.fp-junction__targets button, .fp-pad__junction button').first();
    if (await target.count().catch(() => 0)) await target.click({ force: true, timeout: 1500 }).catch(() => {});
    else {
      // generic fallback: any visible button in the junction panel
      const generic = pad.locator('section.fp-junction button:visible').first();
      if (await generic.count().catch(() => 0)) await generic.click({ force: true }).catch(() => {});
    }
    await sleep(500);
    return;
  }
  if (room.phase === 'feld') {
    const ok = await clickOn(pad, ['Weiter', /Weiter/]);
    if (!ok) await reloadPad(pad, `${BASE}/spiele/familieparty/${code}`);
    else await sleep(600);
    return;
  }
  if (room.phase === 'duell') {
    await clickOn(pad, ['Bereit', /Bereit/], 1000);
    await clickOn(pad, [/JETZT/, /Halten/, /Loslassen/], 1000);
    return;
  }
}

const hostContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const host = await hostContext.newPage();
watch(host, 'NicoStage');
await login(host, PIN.Nico);
await host.goto(`${BASE}/familieparty/spiel`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
await sleep(1400);
await host.getByRole('button', { name: /Partie starten/ }).first().click();
await sleep(500);
await host.getByRole('button', { name: '15 Min.', exact: true }).click();
await host.getByRole('button', { name: '3', exact: true }).click();
await host.getByRole('button', { name: 'Weiter zu den Charakteren', exact: true }).click();
await host.waitForURL(/szene=charaktere/, { timeout: 15_000 }).catch(() => {});
await sleep(700);
const open = host.getByRole('button', { name: 'Raum öffnen', exact: true }).first();
console.log('open button', await open.count(), await open.isEnabled().catch(() => false), await open.innerText().catch(() => ''));
await open.click({ force: true });
await sleep(2200);
console.log('after open', host.url(), (await host.locator('body').innerText().catch(() => '')).slice(0, 500));
await host.screenshot({ path: `${OUT}/live-after-open.png` });
let code = null;
for (let i = 0; i < 120 && !code; i += 1) {
  await sleep(500);
  code = new URL(host.url()).searchParams.get('code');
  if (!code) {
    const bodyText = await host.locator('body').innerText().catch(() => '');
    code = bodyText.match(/\b(\d{6})\b/)?.[1] ?? null;
  }
  if (!code && i % 10 === 0) console.log('wait room', host.url());
}
if (!code) throw new Error('Kein Raumcode');
proof.code = code;
console.log('room', code);

const pads = {};
for (const name of PLAYERS) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  watch(page, name);
  await login(page, PIN[name]);
  await page.goto(`${BASE}/spiele/familieparty/${code}`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await sleep(1400);
  pads[name] = page;
  console.log('pad', name, page.url(), (await page.locator('body').innerText().catch(() => '')).slice(0, 90).replace(/\n+/g, ' | '));
}
const tv = await browser.newPage({ viewport: { width: 1280, height: 720 } });
watch(tv, 'TV');
await tv.goto(`${BASE}/familieparty/spiel/tv?code=${code}`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
await sleep(1600);
await tv.screenshot({ path: `${OUT}/live-lobby-tv.png` });
proof.screenshots.push(`${OUT}/live-lobby-tv.png`);

// Wait until all three are in the lobby, then start.
await waitState(code, (r) => r.players?.length === 3, 40_000, 'three-players');
let started = false;
for (let i = 0; i < 6 && !started; i += 1) {
  const button = host.getByRole('button', { name: /Partie starten/ }).first();
  if (await button.count().catch(() => 0) && await button.isEnabled().catch(() => false)) {
    await button.click({ force: true }).catch(() => {});
    started = true;
  } else {
    await sleep(1000);
  }
}
if (!started) throw new Error('Partie startet nicht');
console.log('started');
await waitState(code, (r) => r.phase !== 'lobby', 30_000, 'running');

const until = Date.now() + 22 * 60_000;
let lastRound = 0;
let step = 0;
while (Date.now() < until) {
  const room = await state(code);
  const fp = room.familieparty;
  step += 1;
  if (step % 15 === 0) console.log('loop', step, room.phase, fp?.round, fp?.turnName, fp?.minigame?.status ?? '-');
  if (room.phase === 'ergebnis') {
    proof.finalState = {
      round: fp?.round,
      coins: fp?.coins,
      winnerIds: fp?.winnerIds,
      result: fp?.result ?? fp?.finale?.result ?? null,
      at: new Date().toISOString(),
    };
    break;
  }
  if (!fp) {
    await sleep(400);
    continue;
  }
  if (fp.round !== lastRound) {
    lastRound = fp.round;
    proof.rounds.push({ round: fp.round, at: new Date().toISOString(), coins: { ...fp.coins }, minigame: null });
    await tv.screenshot({ path: `${OUT}/live-round-${fp.round}-tv.png` }).catch(() => {});
    const wer = pads[fp.turnName] ?? pads.Nico;
    await wer.screenshot({ path: `${OUT}/live-round-${fp.round}-390.png` }).catch(() => {});
    proof.screenshots.push(`${OUT}/live-round-${fp.round}-tv.png`, `${OUT}/live-round-${fp.round}-390.png`);
  }

  if (fp.minigame) {
    if (proof.minigames.some((entry) => entry.round === fp.round)) {
      await sleep(400);
      continue;
    }
    const status = fp.minigame.status;
    if (status === 'ergebnis' || status === 'lauf') {
      await playMinigame(pads, tv, code, fp.round);
    } else {
      // angebot/auswahl/wetten: advance by waiting or choosing a card
      if (status === 'auswahl') {
        const chooser = playerFor(room, fp.minigame.chooserId);
        await clickOn(pads[chooser] ?? pads.Nico, [/./], 1000).catch(() => {});
      }
      await sleep(700);
    }
    continue;
  }

  if (fp.zoll && fp.zoll.offen === null) {
    const owner = playerFor(room, fp.zoll.playerId);
    await clickOn(pads[owner] ?? pads.Nico, [/Brücke öffnen/], 1500);
    await sleep(700);
    continue;
  }

  if (room.phase === 'finale') {
    const finale = fp.finale;
    if (finale?.status === 'lauf' && finale.window) {
      const now = Date.now();
      if (now >= finale.window.start + 30 && now <= finale.window.end - 30) {
        const who = playerFor(room, finale.currentPlayerId);
        await clickOn(pads[who] ?? pads.Nico, [/JETZT TIPPEN/], 500);
      }
    }
    await sleep(120);
    continue;
  }

  // Start one minigame per round when a pad offers it, before or after the roll.
  if (!proof.rounds.find((r) => r.round === fp.round)?.minigame) {
    if (await startMinigameIfPossible(code, room, pads, fp.round)) {
      await sleep(400);
      continue;
    }
  }

  if (room.phase === 'wurf' && !proof.audio?.wurf) {
    const sampler = sampleAudio(tv, 2800);
    await handleTurn(code, room, pads);
    const klang = await sampler;
    proof.audio = { ...(proof.audio ?? {}), wurf: { ...klang, spur: await tv.evaluate(() => (window.__fpKlang ?? []).map((s) => s.art).slice(-3)).catch(() => null) } };
    console.log('audio wurf', proof.audio.wurf);
    await tv.screenshot({ path: `${OUT}/local-tv-wurf-1280.png` });
    await sleep(250);
    continue;
  }

  if (room.phase === 'wurf' || room.phase === 'gabelung' || room.phase === 'feld' || room.phase === 'duell') {
    await handleTurn(code, room, pads);
    await sleep(250);
    continue;
  }

  await sleep(350);
}

fs.writeFileSync('/tmp/p-live-proof.json', JSON.stringify(proof, null, 2));
console.log('loop done', (await state(code)).phase);

// Hold the result screen and check /verlauf from the host session.
const final = await state(code);
proof.finalState = proof.finalState ?? { phase: final.phase, coins: final.familieparty?.coins, round: final.familieparty?.round, result: final.familieparty?.result };
await sleep(1200);
await tv.screenshot({ path: `${OUT}/live-final-tv.png` });
await pads.Nico.screenshot({ path: `${OUT}/live-final-390.png` });
proof.screenshots.push(`${OUT}/live-final-tv.png`, `${OUT}/live-final-390.png`);

// TV-Stummtaste: aus, Neuladen, weiter aus.
{
  const oeffnen = tv.getByRole('button', { name: /^♪?\s*Ton/ }).first();
  await oeffnen.click({ force: true, timeout: 3000 }).catch(() => {});
  await sleep(500);
  const schalter = tv.locator('.fp-schalter__knopf').first();
  proof.stumm = { vorher: await schalter.getAttribute('aria-pressed').catch(() => null) };
  await schalter.click({ force: true, timeout: 3000 }).catch(() => {});
  await sleep(700);
  proof.stumm.store = await tv.evaluate(() => localStorage.getItem('fp:feedback:tv')).catch(() => null);
  proof.stumm.ton = await tv.evaluate(() => document.querySelector('[data-ton]')?.getAttribute('data-ton') ?? null).catch(() => null);
  proof.stumm.audio = await tv.evaluate(() => window.__fpKlangState?.() ?? null).catch(() => null);
  await tv.screenshot({ path: `${OUT}/local-tv-stumm-1280.png` });
  proof.screenshots.push(`${OUT}/local-tv-stumm-1280.png`);
  await tv.reload({ waitUntil: 'domcontentloaded', timeout: 60_000 });
  await sleep(1800);
  proof.stumm.storeNachReload = await tv.evaluate(() => localStorage.getItem('fp:feedback:tv')).catch(() => null);
  proof.stumm.tonNachReload = await tv.evaluate(() => document.querySelector('[data-ton]')?.getAttribute('data-ton') ?? null).catch(() => null);
  proof.stumm.textNachReload = (await tv.locator('body').innerText().catch(() => '')).match(/Ton (aus|an)/g) ?? [];
  await tv.screenshot({ path: `${OUT}/local-tv-stumm-reload-1280.png` });
  proof.screenshots.push(`${OUT}/local-tv-stumm-reload-1280.png`);
  console.log('stumm', proof.stumm);
}

await host.goto(`${BASE}/verlauf`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
await sleep(1400);
const historyText = await host.locator('body').innerText();
proof.verlauf = {
  hasRoom: historyText.includes(code),
  text: historyText.slice(0, 3000),
};
await host.screenshot({ path: `${OUT}/live-verlauf-1280.png`, fullPage: false });
proof.screenshots.push(`${OUT}/live-verlauf-1280.png`);

proof.finishedAt = new Date().toISOString();
fs.writeFileSync('/tmp/p-live-proof.json', JSON.stringify(proof, null, 2));
console.log(JSON.stringify({
  code: proof.code,
  rounds: proof.rounds,
  minigames: proof.minigames,
  finalState: proof.finalState,
  verlaufHasRoom: proof.verlauf?.hasRoom,
  errors: Object.fromEntries(Object.entries(proof.errors).map(([k, v]) => [k, v.length])),
  screenshots: proof.screenshots,
}, null, 2));
await browser.close();
