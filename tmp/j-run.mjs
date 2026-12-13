import fs from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = 'http://127.0.0.1:3006';
const OUT = 'screenshots/runde-j';
fs.mkdirSync(OUT, { recursive: true });
const codes = { nico: '28660', selina: '08162', lukas: '65878' };
const ids = { nico: 'p:nico', selina: 'p:selina', lukas: 'p:lukas' };
const nameOf = (id) => Object.entries(ids).find(([, v]) => v === id)?.[0] ?? 'nico';
const logLines = [];
const proof = { startedAt: new Date().toISOString(), notes: [], practice: null, event: null, shop: [], bets: [], duel: null };
const log = (...args) => {
  const line = args.map((v) => (typeof v === 'string' ? v : JSON.stringify(v))).join(' ');
  console.log(line);
  logLines.push(line);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});
async function login(page, code) {
  await page.goto(BASE, { waitUntil: 'networkidle' });
  for (const digit of code) {
    await page.getByRole('button', { name: `Ziffer ${digit}`, exact: true }).click();
  }
  await page.getByRole('button', { name: 'Code bestätigen', exact: true }).click();
  await page.waitForURL(/neu=1/, { timeout: 10000 });
  await page.waitForLoadState('networkidle');
}

const contextFor = async (name, viewport) => {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  await login(page, codes[name]);
  return { context, page };
};

const hostSession = await contextFor('nico', { width: 1280, height: 720 });
const host = hostSession.page;
await host.goto(`${BASE}/familieparty/spiel`, { waitUntil: 'networkidle' });
await host.screenshot({ path: `${OUT}/01-stage-start.png` });
log('stage start', await host.locator('body').innerText().then((t) => t.slice(0, 180)));

await host.locator('button').filter({ hasText: 'Partie starten' }).first().click();
await host.getByRole('button', { name: '15 Min.', exact: true }).click();
await host.getByRole('button', { name: '3', exact: true }).click();
await host.getByRole('button', { name: 'Weiter zu den Charakteren', exact: true }).click();
await sleep(800);
await host.screenshot({ path: `${OUT}/02-characters.png` });
await host.getByRole('button', { name: 'Raum öffnen', exact: true }).click();
let code = null;
for (let i = 0; i < 40 && !code; i += 1) {
  await sleep(250);
  code = new URL(host.url()).searchParams.get('code');
}
if (!code) {
  await host.screenshot({ path: `${OUT}/99-create-failed.png` });
  throw new Error(`Kein Raumcode: ${host.url()}`);
}
log('room', code, host.url());
fs.writeFileSync('/tmp/runde-i3-room.json', JSON.stringify({ code, at: Date.now() }));
await sleep(1000);
await host.screenshot({ path: `${OUT}/03-lobby-host.png` });

const padContexts = {};
const pads = {};
for (const name of ['selina', 'lukas']) {
  const session = await contextFor(name, { width: 390, height: 844 });
  padContexts[name] = session.context;
  const page = session.page;
  await page.goto(`${BASE}/spiele/familieparty/${code}`, { waitUntil: 'networkidle' });
  pads[name] = page;
  await sleep(1200);
  await page.screenshot({ path: `${OUT}/04-join-${name}.png` });
}
const nicoSession = await contextFor('nico', { width: 390, height: 844 });
const nicoPad = nicoSession.page;
await nicoPad.goto(`${BASE}/spiele/familieparty/${code}`, { waitUntil: 'networkidle' });
pads.nico = nicoPad;
await sleep(1500);

const tvContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const tv = await tvContext.newPage();
tv.setDefaultTimeout(30000);
await tv.goto(`${BASE}/familieparty/spiel/tv?code=${code}`, { waitUntil: 'networkidle' });
await sleep(1500);
await tv.screenshot({ path: `${OUT}/05-lobby-tv.png` });
await host.screenshot({ path: `${OUT}/05-lobby-host3.png` });

await host.locator('button').filter({ hasText: 'Partie starten' }).first().click();
log('party started');
await host.close();
await sleep(3500);
await tv.screenshot({ path: `${OUT}/06-board-tv.png` });
for (const [name, page] of Object.entries(pads)) {
  await page.screenshot({ path: `${OUT}/06-board-${name}.png` });
}

const state = async () => (await fetch(`${BASE}/api/spiele/${code}/state?view=tv`)).json();
let lastTag = '';
let offerSeen = 0;
let practice = null;
let practiceBefore = null;
let practiceDone = false;
let shopKeyBought = false;
let shopItemBought = false;
let eventShot = false;
let minigameShot = false;
let minigameResultShot = false;
let betTaken = false;
let duelShot = false;
let lastRound = 0;
const gamesSeen = [];

async function playTask(page, m) {
  const task = page.locator('.fp-pad__task');
  if (!(await task.count())) return;
  await task.scrollIntoViewIfNeeded().catch(() => {});
  const input = task.locator('input[type=number]:visible').first();
  if (await input.count()) {
    await input.fill('5').catch(() => {});
    const submit = task.locator('button:visible').filter({ hasText: /Tippen|Schätzen|Bestätigen/ }).first();
    if (await submit.count()) await submit.click({ timeout: 1500, force: true }).catch(() => {});
    return;
  }
  const confirm = task.locator('button:visible').filter({ hasText: /Bestätigen|Tippen|Schätzen/ }).first();
  if (await confirm.count()) {
    await confirm.click({ timeout: 1500, force: true }).catch(() => {});
    return;
  }
  const button = task.locator('button:visible').first();
  if (await button.count()) await button.click({ timeout: 1500, force: true }).catch(() => {});
}

async function click(locator, label) {
  try {
    if (!(await locator.count())) return false;
    await locator.first().scrollIntoViewIfNeeded().catch(() => {});
    await locator.first().click({ timeout: 2500, force: true });
    await sleep(500);
    return true;
  } catch (error) {
    log('click miss', label, String(error).slice(0, 140));
    return false;
  }
}

for (let tick = 0; tick < 1500; tick += 1) {
  const s = await state();
  const f = s.familieparty;
  if (!f) { await sleep(500); continue; }
  const currentName = nameOf(f.turnId);
  const pad = pads[currentName];
  const m = f.minigame;
  if (m?.gameId && !gamesSeen.includes(m.gameId)) {
    gamesSeen.push(m.gameId);
    log('GAME', m.gameId, m.title, m.mode);
  }
  const tag = `${s.phase} r${s.round} ${currentName} ${m?.status ?? '-'}`;
  if (tag !== lastTag) {
    log(tick, tag, 'coins', f.coins, 'keys', Object.fromEntries(Object.entries(f.keys).map(([k, v]) => [k, v.haus + v.golden + v.rostig])), 'alb', f.album?.length);
    lastTag = tag;
  }
  if (s.phase === 'ergebnis') { log('DONE'); break; }

  // Das Duell läuft als Overlay über der Feldphase. Es braucht die Eingaben
  // der beiden Personen, sonst blockiert es den Zug bis zum Timeout.
  if (f.duel) {
    const duel = f.duel;
    if (!duelShot) {
      await tv.screenshot({ path: `${OUT}/17-duel-tv.png` });
      await pad.screenshot({ path: `${OUT}/17-duel-pad.png` });
      proof.duel = { stake: duel.stake, challenger: duel.challengerName, target: duel.targetName, phase: duel.phase };
      log('DUEL', JSON.stringify(proof.duel));
      duelShot = true;
    }
    if (duel.phase === 'bereit') {
      for (const [name, page] of Object.entries(pads)) {
        await click(page.getByRole('button', { name: 'Bereit', exact: true }), `Bereit ${name}`);
      }
    } else if (duel.phase === 'spiel') {
      for (const [name, page] of Object.entries(pads)) {
        const input = page.locator('.fp-pad__duel-main:visible, .fp-pad__duel-choice button:visible').first();
        if (!(await input.count())) continue;
        const label = await input.innerText().catch(() => '');
        if (/Halten/.test(label)) {
          await input.click({ force: true }).catch(() => {});
          await sleep(2000);
          const release = page.locator('.fp-pad__duel-main:visible').first();
          if (await release.count()) await release.click({ force: true }).catch(() => {});
        } else if (/Kreis|Dreieck|Stern/.test(label)) {
          const symbols = (duel.sequence ?? []).map((symbol) => symbol);
          const names = { kreis: 'Kreis', dreieck: 'Dreieck', stern: 'Stern' };
          for (const symbol of symbols) {
            const button = page.getByRole('button', { name: names[symbol] ?? symbol, exact: true });
            if (await button.count()) {
              await button.click({ force: true }).catch(() => {});
              await sleep(450);
            }
          }
        } else if (await input.isEnabled().catch(() => false)) {
          await input.click({ force: true }).catch(() => {});
        }
      }
    }
    await sleep(600);
    continue;
  }

  // Die Zuganimation sperrt das Handy. Erst überspringen, dann ist das Feld
  // wirklich bedienbar (sonst bleibt der Shop unsichtbar).
  if (!m) {
    const skipBeat = pad.getByRole('button', { name: 'Beat überspringen', exact: true });
    if (await skipBeat.count() && await skipBeat.isVisible().catch(() => false)) {
      await skipBeat.click({ timeout: 2500, force: true }).catch(() => {});
      await sleep(900);
      continue;
    }
  }

  // Übungsangebot: bewusst üben, nicht überspringen.
  if (m?.status === 'angebot') {
    offerSeen += 1;
    await tv.screenshot({ path: `${OUT}/07-practice-offer-tv.png` });
    await pad.screenshot({ path: `${OUT}/07-practice-offer-pad.png` });
    if (f.currentField?.kind === 'event' && !eventShot) {
      await tv.screenshot({ path: `${OUT}/14-event-tv.png` });
      await pads.nico.screenshot({ path: `${OUT}/14-event-pad.png` });
      proof.event = { field: f.currentField.name, card: f.lastField?.card ?? null, log: f.lastEvent };
      log('EVENT', JSON.stringify(proof.event).slice(0, 700));
      eventShot = true;
    }
    if (!practiceDone) {
      practiceBefore = { coins: { ...f.coins }, albums: f.album?.length ?? 0, keys: { ...f.keys } };
      const clicked = await click(pads.nico.getByRole('button', { name: 'Üben', exact: true }), 'Üben am Handy');
      if (clicked) {
        practice = { game: m.gameId, title: m.title, before: practiceBefore };
        log('practice started', practice.game, practice.title);
        await sleep(600);
        const st = (await state()).familieparty.minigame?.status;
        log('practice status after click', st);
        if (st !== 'uebung') practice = null;
      }
    }
    await sleep(500);
    continue;
  }

  if (m) {
    const tag2 = m.status;
    if (tag2 === 'auswahl') {
      const chooser = pads[nameOf(m.chooserId)] ?? pad;
      await chooser.locator('.fp-choice__card').first().click({ timeout: 2500, force: true }).catch(() => {});
      await sleep(500);
      continue;
    }
    if (tag2 === 'uebung') {
      await tv.screenshot({ path: `${OUT}/08-practice-running-tv.png` });
      await pad.locator('.fp-pad__task').scrollIntoViewIfNeeded().catch(() => {});
      await pad.screenshot({ path: `${OUT}/08-practice-control-pad.png` });
      if (m.practice?.result) {
        practiceDone = true;
        practice.after = {
          coins: { ...f.coins },
          albums: f.album?.length ?? 0,
          keys: { ...f.keys },
          result: m.practice.result,
        };
        practice.unchanged =
          JSON.stringify(practice.before.coins) === JSON.stringify(practice.after.coins) &&
          JSON.stringify(practice.before.keys) === JSON.stringify(practice.after.keys) &&
          practice.before.albums === practice.after.albums;
        proof.practice = practice;
        log('PRACTICE RESULT', JSON.stringify(practice.unchanged), JSON.stringify(practice.after.result).slice(0, 400));
        await tv.screenshot({ path: `${OUT}/09-practice-result-tv.png` });
        await pads.nico.screenshot({ path: `${OUT}/09-practice-result-pad.png` });
        await click(pads.nico.getByRole('button', { name: 'Jetzt echt spielen', exact: true }), 'Jetzt echt spielen am Handy');
      } else {
        await playTask(pad, m);
      }
      await sleep(500);
      continue;
    }
    if (tag2 === 'wetten') {
      if (!betTaken) {
        await tv.screenshot({ path: `${OUT}/10-betting-tv.png` });
        await pad.screenshot({ path: `${OUT}/10-betting-pad.png` });
        for (const [name, page] of Object.entries(pads)) {
          const form = page.locator('.fp-pad__bet');
          if (!(await form.count())) continue;
          const before = (await state()).familieparty.coins[ids[name]];
          await form.locator('select[name="stake"]').selectOption('2').catch(() => {});
          await form.getByRole('button', { name: 'Wette setzen', exact: true }).click({ timeout: 2500, force: true }).catch(() => {});
          await sleep(350);
          const after = (await state()).familieparty.coins[ids[name]];
          proof.bets.push({ name, before, after });
          log('bet', name, before, '->', after);
        }
        betTaken = true;
        await sleep(600);
        await tv.screenshot({ path: `${OUT}/10-betting-taken-tv.png` });
      }
      await sleep(500);
      continue;
    }
    if (tag2 === 'lauf') {
      if (!minigameShot) {
        await tv.screenshot({ path: `${OUT}/11-minigame-tv.png` });
        minigameShot = true;
      }
      await pad.locator('.fp-pad__task').scrollIntoViewIfNeeded().catch(() => {});
      await pad.screenshot({ path: `${OUT}/11-minigame-control-${currentName}.png` });
      await playTask(pad, m);
      await sleep(350);
      continue;
    }
    if (tag2 === 'ergebnis' && m.result) {
      if (!minigameResultShot) {
        await sleep(500);
        await tv.screenshot({ path: `${OUT}/12-minigame-result-tv.png` });
        await pad.screenshot({ path: `${OUT}/12-minigame-result-pad.png` });
        proof.minigameResult = { title: m.title, result: m.result, winners: m.winnerNames };
        log('MINIGAME RESULT', m.title, JSON.stringify(m.result).slice(0, 600));
        minigameResultShot = true;
      }
      await sleep(700);
      continue;
    }
    await sleep(500);
    continue;
  }

  if (s.phase === 'gabelung') {
    await tv.screenshot({ path: `${OUT}/13-junction-tv.png` });
    await click(pad.locator('.fp-pad__junction button'), 'Gabelung');
    await sleep(700);
    continue;
  }

  if (s.phase === 'feld') {
    const field = f.currentField;
    log('field', field?.kind, field?.name, 'event?', Boolean(f.lastCard), 'shop?', field?.kind === 'shop');
    if (field?.kind === 'event' && !eventShot) {
      await tv.screenshot({ path: `${OUT}/14-event-tv.png` });
      await pad.screenshot({ path: `${OUT}/14-event-pad.png` });
      proof.event = { field: field.name, card: f.lastField?.card ?? null, log: f.lastEvent };
      log('EVENT', JSON.stringify(proof.event).slice(0, 700));
      eventShot = true;
    }
    if (field?.kind === 'shop') {
      const shopSummary = pad.locator('summary').filter({ hasText: /^Shop/ }).first();
      if (await shopSummary.count()) await shopSummary.click({ timeout: 2000, force: true }).catch(() => {});
      await sleep(300);
      await pad.screenshot({ path: `${OUT}/15-shop-pad.png` });
      const shopText = await shopSummary.locator('..').innerText().catch(() => '');
      proof.shop.push({ player: currentName, text: shopText.slice(0, 700) });
      log('SHOP OPEN', currentName, shopText.replace(/\n/g, ' | ').slice(0, 260));
      if (!shopKeyBought) {
        const key = pad.getByRole('button', { name: /Schlüssel · 5 Taler/ });
        if (await key.isEnabled().catch(() => false)) {
          await key.click({ timeout: 3000, force: true });
          await sleep(1800);
          shopKeyBought = true;
          log('KEY BOUGHT');
          await pad.screenshot({ path: `${OUT}/16-key-bought-pad.png` });
        }
      } else if (!shopItemBought) {
        const buy = pad.locator('.fp-pad__drawer button:not([disabled])').filter({ hasText: 'Kaufen' }).first();
        if (await buy.count()) {
          await buy.click({ timeout: 3000, force: true });
          await sleep(1800);
          shopItemBought = true;
          log('ITEM BOUGHT');
          await pad.screenshot({ path: `${OUT}/16-item-bought-pad.png` });
        }
      }
    }
    // Feldwirkung auslösen.
    await click(pad.getByRole('button', { name: 'Weiter', exact: true }), 'Feld Weiter');
    await sleep(900);
    if (field?.kind === 'shop') await tv.screenshot({ path: `${OUT}/16-shop-tv.png` });
    continue;
  }

  if (s.phase === 'wurf') {
    const roll = pad.getByRole('button', { name: /Würfeln/ });
    if (await roll.count()) await roll.first().click({ timeout: 2500, force: true }).catch(() => {});
    await sleep(2500);
    continue;
  }

  if (s.phase === 'duell') {
    if (!duelShot) {
      await tv.screenshot({ path: `${OUT}/17-duel-tv.png` });
      await pad.screenshot({ path: `${OUT}/17-duel-pad.png` });
      proof.duel = s.familieparty.duel;
      duelShot = true;
    }
    for (const [name, page] of Object.entries(pads)) {
      await click(page.getByRole('button', { name: 'Bereit', exact: true }), `Bereit ${name}`);
    }
    await sleep(1500);
    continue;
  }

  if (s.phase === 'finale') {
    const pName = nameOf(f.finale?.currentPlayerId);
    const fp = pads[pName] ?? pad;
    await tv.screenshot({ path: `${OUT}/18-finale-tv.png` });
    const btn = fp.locator('.fp-pad__task button:visible, .fp-pad__bigtap:visible').first();
    if (await btn.count()) await btn.click({ force: true, timeout: 1000 }).catch(() => {});
    await sleep(500);
    continue;
  }

  await sleep(500);
}

const final = await state();
const ff = final.familieparty;
log('FINAL', JSON.stringify({ phase: final.phase, round: final.round, coins: ff.coins, keys: ff.keys, ranking: final.ranking, result: ff.result, winners: ff.winnerNames }));
proof.final = { phase: final.phase, coins: ff.coins, keys: ff.keys, ranking: final.ranking, result: ff.result, winners: ff.winnerNames };
proof.offersSeen = offerSeen;
proof.minigameResultShot = minigameResultShot;
proof.betTaken = betTaken;
proof.shopKeyBought = shopKeyBought;
proof.shopItemBought = shopItemBought;
proof.gamesSeen = gamesSeen;

await sleep(14000); // Auszeichnungen ablaufen lassen
await tv.screenshot({ path: `${OUT}/19-result-tv.png` });
proof.layout1280 = await tv.evaluate(() => {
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
log('LAYOUT 1280', JSON.stringify(proof.layout1280));
for (const [name, page] of Object.entries(pads)) await page.screenshot({ path: `${OUT}/19-result-${name}.png` });

const historyPage = await hostSession.context.newPage();
await historyPage.goto(`${BASE}/verlauf`, { waitUntil: 'networkidle' });
await sleep(800);
await historyPage.screenshot({ path: `${OUT}/20-verlauf-1280.png` });
proof.verlauf = await historyPage.locator('.verlauf__parties').innerText().catch(() => null);
log('VERLAUF', JSON.stringify(proof.verlauf));

await tv.setViewportSize({ width: 1920, height: 1080 });
await sleep(400);
const layout = await tv.evaluate(() => {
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
proof.layout1920 = layout;
log('LAYOUT 1920', JSON.stringify(layout));
await tv.screenshot({ path: `${OUT}/19-result-tv-1920.png` });

await nicoPad.goto(`${BASE}/verlauf`, { waitUntil: 'networkidle' });
await sleep(800);
await nicoPad.screenshot({ path: `${OUT}/20-verlauf-390.png` });
proof.verlaufMobile = await nicoPad.locator('.verlauf__parties').innerText().catch(() => null);
log('VERLAUF MOBILE', JSON.stringify(proof.verlaufMobile));

fs.writeFileSync('/tmp/runde-j-proof.json', JSON.stringify(proof, null, 2));
fs.writeFileSync('/tmp/runde-j-log.txt', logLines.join('\n'));
await browser.close();
log('SAVED');
