import fs from "node:fs";
import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const TAG = process.argv[2] ?? "lauf1";
const T = { ada: process.env.ADA, bo: process.env.BO };
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
fs.mkdirSync("screenshots/runde-bi", { recursive: true });
const errs = [];
const mkPad = async (who) => {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await c.addCookies([{ name: "hausboard_session", value: T[who], domain: "127.0.0.1", path: "/" }]);
  const p = await c.newPage();
  p.on("pageerror", (e) => errs.push(String(e).slice(0, 100)));
  return p;
};
const tv = await b.newPage({ viewport: { width: 1920, height: 1080 } });
tv.on("pageerror", (e) => errs.push(String(e).slice(0, 100)));
const pa = await mkPad("ada");
const pb = await mkPad("bo");
await tv.goto(`${B}/dev/familieparty?neu=1&spieler=2&lobby=1&dauer=20`, { waitUntil: "domcontentloaded" });
await tv.waitForTimeout(1200);
const code = await tv.evaluate(() => (document.body.innerText.match(/Raum\s*(\d{4,6})/i) || [])[1]);
await tv.goto(`${B}/dev/familieparty?code=${code}&a=start`, { waitUntil: "domcontentloaded" });
await tv.goto(`${B}/dev/familieparty?code=${code}&only=tv`, { waitUntil: "domcontentloaded" });
await pa.goto(`${B}/dev/familieparty?code=${code}&only=pad&me=p:ada`, { waitUntil: "domcontentloaded" });
await pb.goto(`${B}/dev/familieparty?code=${code}&only=pad&me=p:bo`, { waitUntil: "domcontentloaded" });
await tv.evaluate(() => {
  const w = window;
  w.__runde = [];
  w.__start = [];
  let rOpen = 0;
  let sOpen = 0;
  new MutationObserver(() => {
    const r = document.querySelector(".fp-uebergang--runde");
    if (r && !rOpen) rOpen = performance.now();
    if (!r && rOpen) { w.__runde.push(Math.round(performance.now() - rOpen)); rOpen = 0; }
    const s = document.querySelector(".fp-uebergang--start");
    if (s && !sOpen) sOpen = performance.now();
    if (!s && sOpen) { w.__start.push(Math.round(performance.now() - sOpen)); sOpen = 0; }
  }).observe(document.body, { childList: true, subtree: true });
});
await pa.waitForTimeout(1500);
const st = async () => (await tv.evaluate(async (c) => (await fetch(`/api/spiele/${c}/state?view=tv`)).json(), code));
const log = [];
const shots = [];
const mgSeen = new Set();
let lastRound = 1;
let turn = 0;
let stuck = 0;
let lastPhase = "";
const snap = (s, note) => log.push({ note, round: s.round, coins: s.coins, keys: s.keys, leader: s.leaderNames, phase: s.phase });
snap(await st(), "start");

const SELEKTOREN = [
  ".fp-pad__roll-button",
  ".fp-junction__target",
  ".fp-pad__bigtap",
  ".gamepad__primary",
  ".fp-mini__knopf",
  "[data-mini] button",
  "form button.btn",
];
const VERBOTEN = /Duell fordern|Kaufen|Shop|Aufgeben|Menü|Ton |Bewegung /i;

for (let i = 0; i < 300; i += 1) {
  const s = await st();
  if (s.round !== lastRound) {
    lastRound = s.round;
    await tv.waitForTimeout(250);
    await tv.screenshot({ path: `screenshots/runde-bi/${TAG}-runde-${s.round}.png` });
    const d = await tv.evaluate(() => globalThis.__runde.slice());
    shots.push({ name: `rundenwechsel-${s.round}`, ms: d.length ? d[d.length - 1] : null, sichtbar: d.length > 0 });
    snap(s, `runde-${s.round}`);
  }
  if (s.phase === "ergebnis") { snap(s, "ergebnis"); break; }
  if (s.minigame?.gameId && !mgSeen.has(s.minigame.gameId)) {
    mgSeen.add(s.minigame.gameId);
    const d = await tv.evaluate(() => globalThis.__start.slice());
    if (d.length) {
      await tv.screenshot({ path: `screenshots/runde-bi/${TAG}-start-${s.minigame.gameId}.png` });
      shots.push({ name: `minispiel-start-${s.minigame.gameId}`, ms: d[d.length - 1], sichtbar: true });
    }
  }
  if (s.phase === lastPhase) stuck += 1;
  else { stuck = 0; lastPhase = s.phase; }
  if (stuck > 12) {
    const labels = [];
    for (const p of [pa, pb]) {
      const l = await p.locator("button:visible").evaluateAll((ns) => ns.map((x) => ({ t: (x.textContent ?? "").trim().slice(0, 30), c: String(x.className).slice(0, 40), d: x.disabled })));
      labels.push(l.filter((x) => !VERBOTEN.test(x.t)).slice(0, 8));
    }
    log.push({ note: "haengt", phase: s.phase, runde: s.round, minigame: s.minigame?.status ?? null, knöpfe: labels });
    break;
  }
  let clicked = null;
  for (const pad of [pa, pb]) {
    for (const sel of SELEKTOREN) {
      const n = await pad.locator(sel).count();
      for (let k = 0; k < n; k += 1) {
        const t = pad.locator(sel).nth(k);
        const label = ((await t.textContent()) ?? "").trim().slice(0, 24);
        if (VERBOTEN.test(label)) continue;
        if (await t.isDisabled().catch(() => true)) continue;
        if (!(await t.isVisible().catch(() => false))) continue;
        await t.click({ timeout: 2500 }).catch(() => {});
        clicked = `${sel} :: ${label}`;
        break;
      }
      if (clicked) break;
    }
    if (clicked) break;
  }
  if (clicked?.includes("roll-button")) {
    turn += 1;
    await tv.waitForTimeout(420);
    await tv.screenshot({ path: `screenshots/runde-bi/${TAG}-wurf-${turn}.png` });
    await tv.waitForTimeout(650);
    if (await tv.locator(".fp-zug__card").count()) await tv.screenshot({ path: `screenshots/runde-bi/${TAG}-karte-${turn}.png` });
    const m = await tv.evaluate(() => (globalThis.__bf ?? []).slice());
    for (const [nm, key] of [["zug-wurf", "wurf"], ["zug-lauf", "lauf"], ["zug-zahlung", "zahlung"], ["zug-feld", "feld"]]) {
      const e = m.find((x) => x.name === nm);
      if (e) shots.push({ name: `${key}-${turn}`, ms: Math.round(e.end - e.start) });
    }
    await tv.waitForTimeout(1300);
  } else if (!clicked) {
    log.push({ note: `kein-knopf-${i}`, phase: s.phase, runde: s.round, minigame: s.minigame?.status ?? null });
    await tv.waitForTimeout(1200);
    continue;
  } else {
    await tv.waitForTimeout(1000);
  }
}
const end = await st();
snap(end, "ende");
const runden = await tv.evaluate(() => globalThis.__runde.slice());
const starts = await tv.evaluate(() => globalThis.__start.slice());
const awards = await tv.evaluate(() =>
  Array.from(document.querySelectorAll(".fp-result li")).map((li, i) => ({ i, text: (li.textContent ?? "").slice(0, 60), delay: getComputedStyle(li).animationDelay })),
);
await tv.screenshot({ path: `screenshots/runde-bi/${TAG}-sieg.png` });
const res = { code, log, shots, rundenMs: runden, startsMs: starts, awards, minigames: [...mgSeen], errs };
fs.writeFileSync(`/tmp/bi-${TAG}.json`, JSON.stringify(res, null, 2));
console.log("CODE", code, "MINIGAMES", JSON.stringify([...mgSeen]));
for (const r of log) console.log(JSON.stringify(r));
console.log("SHOTS", JSON.stringify(shots));
console.log("RUNDEN", JSON.stringify(runden), "STARTS", JSON.stringify(starts));
console.log("AWARDS", JSON.stringify(awards));
console.log("ERRS", JSON.stringify(errs.slice(0, 4)));
await b.close();
