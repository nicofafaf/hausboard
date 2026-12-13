import fs from "node:fs";
import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008", TAG = process.argv[2] ?? "vorher";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
fs.mkdirSync("screenshots/runde-bg", { recursive: true });
const errs = [];
const mk = async (vp) => { const c = await b.newContext({ viewport: vp, isMobile: vp.width < 800, hasTouch: vp.width < 800 }); const p = await c.newPage(); p.on("pageerror", e => errs.push(String(e).slice(0,120))); p.on("console", m => { if (m.type()==="error") errs.push(m.text().slice(0,120)); }); return p; };
const tv = await mk({ width: 1920, height: 1080 });
const pa = await mk({ width: 390, height: 844 });
const pb = await mk({ width: 390, height: 844 });

await tv.goto(`${B}/dev/familieparty?neu=1&spieler=2&lobby=1&dauer=20`, { waitUntil: "domcontentloaded" });
await tv.waitForTimeout(1200);
const code = await tv.evaluate(() => (document.body.innerText.match(/Raum\s*(\d{4,6})/i) || [])[1]);
await tv.goto(`${B}/dev/familieparty?code=${code}&a=start`, { waitUntil: "domcontentloaded" });
await tv.goto(`${B}/dev/familieparty?code=${code}&only=tv`, { waitUntil: "domcontentloaded" });
await pa.goto(`${B}/dev/familieparty?code=${code}&only=pad&me=p:ada`, { waitUntil: "domcontentloaded" });
await pb.goto(`${B}/dev/familieparty?code=${code}&only=pad&me=p:bo`, { waitUntil: "domcontentloaded" });
await tv.waitForTimeout(2000);

const state = async () => (await tv.evaluate(async (c) => (await fetch(`/api/spiele/${c}/state?view=tv`)).json(), code));
const rows = [], shots = [];
let lastRound = null, turn = 0, seqShot = 0;
const snap = (st, note) => rows.push({ note, round: st.round, of: st.totalRounds, phase: st.phase, coins: st.coins, keys: st.keys, leader: st.leaderNames, hands: st.handCounts });
snap(await state(), "start");

for (let i = 0; i < 40; i += 1) {
  const st = await state();
  if (st.phase === "ergebnis" || st.phase === "finale") { snap(st, st.phase); break; }
  if (lastRound !== null && st.round !== lastRound) {
    snap(st, "rundenwechsel");
    await tv.screenshot({ path: `screenshots/runde-bg/${TAG}-runde-${st.round}.png` });
    const u = await tv.evaluate(() => (globalThis.__bf ?? []).find(e => e.name === "runde") ?? null);
    if (u) shots.push({ name: "runde", ms: Math.round(u.end - u.start) });
  }
  lastRound = st.round;
  let pad = null;
  for (const p of [pa, pb]) {
    const btn = p.locator(".fp-pad__roll-button:visible").first();
    if (await btn.count()) { if (await btn.isEnabled().catch(() => false)) { pad = p; break; } }
  }
  if (!pad) {
    const mg = await tv.locator(".fp-uebergang--start").count();
    if (mg) { await tv.screenshot({ path: `screenshots/runde-bg/${TAG}-start.png` }); shots.push({ name: "minispiel-start", ms: 2200 }); }
    await tv.waitForTimeout(1200); continue;
  }
  await tv.evaluate(() => { globalThis.__bf = []; });
  await pad.locator(".fp-pad__roll-button:visible").first().click();
  turn += 1;
  await tv.waitForTimeout(350);
  if (turn === 1 || turn === 3) { await tv.screenshot({ path: `screenshots/runde-bg/${TAG}-wurf-${seqShot}-start.png` }); seqShot += 1; }
  await tv.waitForTimeout(500);
  if (turn === 1) await tv.screenshot({ path: `screenshots/runde-bg/${TAG}-wurf-mitte.png` });
  await tv.waitForTimeout(1600);
  const phaseName = await tv.evaluate(() => document.querySelector(".fp-zug__card") ? "card" : "none");
  const m = await tv.evaluate(() => (globalThis.__bf ?? []).slice());
  rows.push({ note: `zug${turn}`, messungen: m, card: phaseName });
  const card = m.find(e => e.name === "zug-zahlung");
  if (card) shots.push({ name: `zahlung-${turn}`, ms: Math.round(card.end - card.start) });
  const wurf = m.find(e => e.name === "zug-wurf");
  if (wurf) shots.push({ name: `wurf-${turn}`, ms: Math.round(wurf.end - wurf.start) });
  const lauf = m.find(e => e.name === "zug-lauf");
  if (lauf) shots.push({ name: `lauf-${turn}`, ms: Math.round(lauf.end - lauf.start) });
  if (turn === 2) await tv.screenshot({ path: `screenshots/runde-bg/${TAG}-wurf-ende.png` });
  await tv.waitForTimeout(2200);
}
const end = await state();
snap(end, "ende");
const awards = await tv.evaluate(() => Array.from(document.querySelectorAll(".fp-result li")).map((li, i) => ({ i, text: li.textContent?.slice(0, 60), delay: getComputedStyle(li).animationDelay })));
await tv.screenshot({ path: `screenshots/runde-bg/${TAG}-sieg.png` });
const out = { code, rows, shots, awards, errs };
fs.writeFileSync(`/tmp/bg-${TAG}.json`, JSON.stringify(out, null, 2));
console.log(JSON.stringify({ code, rows, shots, awards, errs }, null, 1).slice(0, 7000));
await b.close();
