import fs from "node:fs";
import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008", TAG = process.argv[2] ?? "vorher";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
fs.mkdirSync("screenshots/runde-bg", { recursive: true });
const errs = [];
const mk = async (vp) => { const c = await b.newContext({ viewport: vp, isMobile: vp.width < 800, hasTouch: vp.width < 800 }); const p = await c.newPage(); p.on("pageerror", e => errs.push(String(e).slice(0,120))); return p; };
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
const log = [], shots = [];
let lastRound = 1;
const snap = (st, note) => log.push({ note, round: st.round, of: st.totalRounds, phase: st.phase, coins: st.coins, keys: st.keys, leader: st.leaderNames, hands: st.handCounts });
const s0 = await state(); snap(s0, "start");
for (let i = 0; i < 90; i += 1) {
  const st = await state();
  if (st.round !== lastRound) {
    lastRound = st.round;
    await tv.waitForTimeout(300);
    await tv.screenshot({ path: `screenshots/runde-bg/${TAG}-runde-${st.round}.png` });
    const u = await tv.evaluate(() => (globalThis.__bf ?? []).find(e => e.name === "runde") ?? null);
    shots.push({ name: `runde-${st.round}`, ms: u ? Math.round(u.end - u.start) : null, overlay: await tv.locator(".fp-uebergang--runde").count() });
    snap(st, `rundenwechsel-${st.round}`);
  }
  if (st.phase === "ergebnis") { snap(st, "ergebnis"); break; }
  if (!globalThis.mgShot) {
    const mg = await tv.locator(".fp-uebergang--start").count();
    if (mg) { await tv.screenshot({ path: `screenshots/runde-bg/${TAG}-minispiel-start.png` }); shots.push({ name: "minispiel-start", ms: 2200 }); globalThis.mgShot = 1; }
  }
  let clicked = false;
  for (const [pad, name] of [[pa, "A"], [pb, "B"]]) {
    const btns = pad.locator("button:visible");
    const n = await btns.count();
    for (let k = 0; k < n; k += 1) {
      const t = await btns.nth(k);
      const dis = await t.isDisabled().catch(() => true);
      const cls = (await t.getAttribute("class")) ?? "";
      if (!dis && /gamepad__primary|fp-pad__roll-button|minispiel/.test(cls)) { await t.click({ timeout: 2000 }).catch(() => {}); clicked = true; break; }
    }
    if (clicked) break;
  }
  await tv.waitForTimeout(clicked ? 1400 : 1000);
}
const end = await state(); snap(end, "ende");
const awards = await tv.evaluate(() => Array.from(document.querySelectorAll(".fp-result li")).map((li, i) => ({ i, text: (li.textContent ?? "").slice(0, 50), delay: getComputedStyle(li).animationDelay })));
await tv.screenshot({ path: `screenshots/runde-bg/${TAG}-sieg.png` });
fs.writeFileSync(`/tmp/bg-${TAG}.json`, JSON.stringify({ code, log, shots, awards, errs }, null, 2));
console.log("CODE", code);
for (const r of log) console.log(JSON.stringify(r));
console.log("SHOTS", JSON.stringify(shots));
console.log("AWARDS", JSON.stringify(awards));
console.log("ERRS", JSON.stringify(errs.slice(0, 3)));
await b.close();
