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
  await sleep(1100);
  if (await page.getByRole('button', { name: 'Ziffer 1', exact: true }).count()) {
    for (const digit of pin) await page.getByRole('button', { name: `Ziffer ${digit}`, exact: true }).click();
    const go = page.getByRole('button', { name: 'Code bestätigen', exact: true });
    if (await go.isEnabled().catch(() => false)) await go.click();
    await page.waitForURL(/neu=1/, { timeout: 12000 }).catch(() => {});
  }
}
async function state() {
  try { return await fetch(`${BASE}/api/spiele/${code}/state?view=tv`, { signal: AbortSignal.timeout(8000) }).then((r) => r.json()); }
  catch { return null; }
}
async function waitFor(predicate, timeout = 35000) {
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
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ op: 'force', code, game }),
  }).then((r) => r.json());
  console.log('force', game, response);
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
await sleep(1000);
const proof = {};
for (const game of ['karte-06-rathaus-sortieren', 'karte-09-deutschhof-was-passt-nicht']) {
  const short = game.split('-')[1];
  const current = await state();
  if (current?.familieparty?.minigame?.gameId !== game) {
    if (current?.familieparty?.minigame) await waitFor((r) => !r.familieparty?.minigame, 20000).catch(() => {});
    await force(game);
  }
  let room = await waitFor((r) => r.familieparty?.minigame?.status === 'lauf', 35000);
  const box = pads.nico.locator('.fp-pad__task');
  await box.waitFor({ state: 'visible', timeout: 15000 });
  await box.scrollIntoViewIfNeeded();
  await sleep(250);
  await tv.screenshot({ path: `${OUT}/${short}-task-tv.png` });
  await pads.nico.screenshot({ path: `${OUT}/${short}-task-390.png` });
  await box.screenshot({ path: `${OUT}/${short}-task-control.png` });
  console.log('task', (await box.innerText()).slice(0, 200).replaceAll('\n', ' | '));
  if (game.startsWith('karte-06')) {
    const done = box.locator('button').filter({ hasText: /Abgeben|Fertig/ }).first();
    console.log('done buttons', await done.count());
    await done.click({ force: true });
  } else {
    for (let round = 0; round < 2; round += 1) {
      const detail = (await state())?.familieparty?.minigame?.tv?.detail ?? '';
      const category = detail.split('Thema: ')[1] ?? '';
      const odd = { 'Flüsse': 'Kilianskirche', 'Museen': 'Neckarsteg', 'Bauwerke in Heilbronn': 'Brezel', 'Stadtteile': 'Lauffen' }[category];
      console.log('category', category, 'odd', odd);
      if (odd) {
        const target = box.locator('button').filter({ hasText: odd }).first();
        console.log('target count', await target.count());
        await target.click({ force: true }).catch((error) => console.log('click err', String(error).slice(0, 100)));
      }
      await sleep(1200);
    }
  }
  const ended = await waitFor((r) => Boolean(r.familieparty?.minigame?.result), 35000);
  const result = ended.familieparty.minigame.result;
  console.log('RESULT', game, result.winnerName, result.ranking);
  await tv.locator('.fp-game__kicker').filter({ hasText: 'Auswertung' }).waitFor({ timeout: 8000 });
  await sleep(300);
  await tv.screenshot({ path: `${OUT}/${short}-result-tv.png` });
  proof[game] = { winnerId: result.winnerId, winnerName: result.winnerName, ranking: result.ranking };
  fs.writeFileSync('/tmp/l-games2-proof.json', JSON.stringify(proof, null, 2));
  await waitFor((r) => !r.familieparty?.minigame, 20000).catch(() => {});
}
await browser.close();
