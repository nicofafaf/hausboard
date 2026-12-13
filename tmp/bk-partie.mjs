import fs from "node:fs";
import { chromium } from "playwright-core";

const B = "http://127.0.0.1:3008";
const T = { ada: process.env.ADA, bo: process.env.BO };
const OUT = "screenshots/runde-bk";
fs.mkdirSync(OUT, { recursive: true });

const warte = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const errs = [];
const mkPad = async (who) => {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await c.addCookies([{ name: "hausboard_session", value: T[who], domain: "127.0.0.1", path: "/" }]);
  const p = await c.newPage();
  p.on("pageerror", (e) => errs.push(String(e).slice(0, 110)));
  return p;
};
const tv = await b.newPage({ viewport: { width: 1920, height: 1080 } });
tv.on("pageerror", (e) => errs.push(String(e).slice(0, 110)));
const pa = await mkPad("ada");
const pb = await mkPad("bo");

await tv.goto(`${B}/dev/familieparty?neu=1&spieler=2&lobby=1&dauer=20`, { waitUntil: "domcontentloaded" });
await warte(1200);
const code = await tv.evaluate(() => (document.body.innerText.match(/Raum\s*(\d{4,6})/i) || [])[1]);
await tv.goto(`${B}/dev/familieparty?code=${code}&a=start`, { waitUntil: "domcontentloaded" });
await tv.goto(`${B}/dev/familieparty?code=${code}&only=tv`, { waitUntil: "domcontentloaded" });
await pa.goto(`${B}/dev/familieparty?code=${code}&only=pad&me=p:ada`, { waitUntil: "domcontentloaded" });
await pb.goto(`${B}/dev/familieparty?code=${code}&only=pad&me=p:bo`, { waitUntil: "domcontentloaded" });
await warte(1500);

// Beobachter: Einblendungen im laufenden Bild festhalten.
await tv.evaluate(() => {
  const w = window;
  w.__runde = [];
  w.__start = [];
  let rStart = 0;
  let sStart = 0;
  w.__beob = new MutationObserver(() => {
    const r = document.querySelector(".fp-uebergang--runde");
    if (r && !rStart) rStart = performance.now();
    if (!r && rStart) { w.__runde.push(Math.round(performance.now() - rStart)); rStart = 0; }
    const s = document.querySelector(".fp-uebergang--start");
    if (s && !sStart) sStart = performance.now();
    if (!s && sStart) { w.__start.push(Math.round(performance.now() - sStart)); sStart = 0; }
  });
  w.__beob.observe(document.body, { childList: true, subtree: true });
});

const st = async () => (await tv.evaluate(async (c) => (await fetch(`/api/spiele/${c}/state?view=tv`)).json(), code));
const log = [];
const shots = [];
const snaps = [];
let turn = 0;
let lastRound = 1;
let letzteSignatur = "";
let letzteAktion = 0;
let letzterScreenshot = "";
const mgSeen = new Set();

const signatur = (s) =>
  [s.phase, s.round, s.minigame?.gameId ?? "-", s.minigame?.status ?? "-", s.minigame?.progress ?? "-", s.minigame?.roundIndex ?? "-", s.duel?.status ?? "-", s.junction?.playerId ?? "-", s.zoll?.offen ?? "-"].join("|");

const snap = (s, note) =>
  snaps.push({
    note,
    round: s.round,
    of: s.totalRounds,
    coins: s.coins,
    keys: s.keys,
    hands: s.handCounts,
    leader: s.leaderNames,
    phase: s.phase,
  });

// Klick-Helfer: nur freiwillige Knöpfe, nichts Gefährliches.
const VERBOTEN = /Duell fordern|Kaufen|Shop|Aufgeben|Menü|Ton |Bewegung |Zurück/i;

async function klick(pad, selektor, opts = {}) {
  const n = await pad.locator(selektor).count().catch(() => 0);
  for (let k = 0; k < n; k += 1) {
    const t = pad.locator(selektor).nth(k);
    if (!(await t.isVisible().catch(() => false))) continue;
    const label = ((await t.textContent()) ?? "").trim();
    if (VERBOTEN.test(label)) continue;
    if (opts.needLabel && !opts.needLabel.test(label)) continue;
    if (await t.isDisabled().catch(() => true)) continue;
    await t.click({ timeout: 2000 }).catch(() => {});
    return label.slice(0, 40) || selektor;
  }
  return null;
}

// Schieber oder Zahlenfeld setzen, dann warten, bis der Knopf frei ist.
async function eingabeSetzen(pad) {
  const range = pad.locator('input[type="range"]:not([disabled])');
  if (await range.count().catch(() => 0)) {
    await range.first().evaluate((el) => {
      const min = Number(el.min || 0);
      const max = Number(el.max || 100);
      const step = Number(el.step || 1);
      const wert = Math.round((min + max) / 2 / step) * step;
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      setter?.call(el, String(wert));
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    }).catch(() => {});
    await warte(180);
    return "range";
  }
  const num = pad.locator('input[type="number"]:not([disabled])');
  if (await num.count().catch(() => 0)) {
    await num.first().fill("50").catch(() => {});
    await warte(150);
    return "number";
  }
  return null;
}

const AUSWAHL = [".fp-pad__roll-button", ".fp-junction__target", ".fp-pad__bigtap", ".fp-pad__cell", ".fp-pad__gridcell", ".fp-mini__knopf", 'form button.btn', "button.gamepad__primary"];

async function handeln(s) {
  // 1) Minispiel-Eingabe: erst Wert, dann Knopf.
  const miniAktiv = s.minigame?.status === "lauf" || s.minigame?.status === "task";
  if (miniAktiv) {
    for (const pad of [pa, pb]) {
      const art = await eingabeSetzen(pad);
      if (art) {
        await warte(200);
        for (const sel of AUSWAHL) {
          const k = await klick(pad, sel, { needLabel: /Schätz|Tippen|Bestätigen|Abschicken|Fertig|Tap|Treffer|Strecke|Weiter/i });
          if (k) return `mini ${art} → ${k}`;
        }
        // Zellen- und Raster-Spiele haben keinen Bestätigungsknopf.
        for (const sel of [".fp-pad__cell", ".fp-pad__gridcell"]) {
          const k = await klick(pad, sel);
          if (k) return `mini ${art} → ${k}`;
        }
        return `mini ${art} gesetzt, kein Knopf`;
      }
      for (const sel of [".fp-pad__cell", ".fp-pad__gridcell"]) {
        const k = await klick(pad, sel);
        if (k) return `mini Zelle ${k}`;
      }
      if (await pad.locator(".fp-pad__cell, .fp-pad__gridcell").count()) continue;
    }
  }
  // 2) Würfeln
  for (const pad of [pa, pb]) {
    const k = await klick(pad, ".fp-pad__roll-button");
    if (k) return `würfeln ${k}`;
  }
  // 3) Gabelung
  for (const pad of [pa, pb]) {
    const k = await klick(pad, ".fp-junction__target");
    if (k) return `gabelung ${k}`;
  }
  // 4) Feld, Zoll, Wahlkarte, Finale
  for (const pad of [pa, pb]) {
    for (const sel of AUSWAHL) {
      const k = await klick(pad, sel);
      if (k) return `${s.phase} ${k}`;
    }
  }
  return null;
}

const start = Date.now();
snap(await st(), "start");
let ohneAktion = 0;

while (Date.now() - start < 13 * 60 * 1000) {
  const s = await st().catch(() => null);
  if (!s) { await warte(300); continue; }

  if (s.round !== lastRound) {
    lastRound = s.round;
    await warte(200);
    await tv.screenshot({ path: `${OUT}/runde-${s.round}.png` }).catch(() => {});
    snap(s, `runde ${s.round}`);
    const d = await tv.evaluate(() => globalThis.__runde.slice()).catch(() => []);
    const m = await tv.evaluate(() => (globalThis.__bf ?? []).slice()).catch(() => []);
    const r = m.find((e) => e.name === "runde");
    shots.push({ name: `rundenwechsel-${s.round}`, ms: r ? Math.round(r.end - r.start) : d.length ? d[d.length - 1] : null, sichtbar: d.length > 0 || Boolean(r) });
  }

  if (s.minigame?.gameId && !mgSeen.has(s.minigame.gameId)) {
    mgSeen.add(s.minigame.gameId);
    const d = await tv.evaluate(() => globalThis.__start.slice()).catch(() => []);
    await tv.screenshot({ path: `${OUT}/minispiel-${s.minigame.gameId}.png` }).catch(() => {});
    shots.push({ name: `minispiel-start-${s.minigame.gameId}`, ms: d.length ? d[d.length - 1] : 2200, sichtbar: d.length > 0 });
  }

  if (s.phase === "ergebnis") {
    snap(s, "ergebnis");
    await warte(300);
    await tv.screenshot({ path: `${OUT}/sieg-1.png` }).catch(() => {});
    await warte(900);
    await tv.screenshot({ path: `${OUT}/sieg-2.png` }).catch(() => {});
    break;
  }

  if (!globalThis.__tick || Date.now() - globalThis.__tick > 2000) {
    globalThis.__tick = Date.now();
    const infos = [];
    for (const [n, pad] of [["A", pa], ["B", pb]]) {
      const bt = await pad.locator("button:visible").evaluateAll((ns) => ns.map((x) => `${(x.textContent ?? "").trim().slice(0, 18)}${x.disabled ? "*" : ""}`).filter((t) => !/Ton |Bewegung |Shop|Kaufen|Duell fordern|HausBoard/i.test(t)).slice(0, 6)).catch(() => []);
      infos.push(`${n}:${bt.join(",")}`);
    }
    fs.appendFileSync("/tmp/bk-live.log", `${new Date().toISOString().slice(11, 19)} phase=${s.phase} r=${s.round} mini=${s.minigame?.status ?? "-"}/${s.minigame?.gameId ?? "-"} ${infos.join(" | ")}\n`);
  }
  const sig = signatur(s);
  const jetzt = Date.now();
  if (sig !== letzteSignatur || jetzt - letzteAktion > 2500) {
    letzteSignatur = sig;
    letzteAktion = jetzt;
    const aktion = await handeln(s);
    if (aktion) {
      ohneAktion = 0;
      log.push({ aktion, phase: s.phase, runde: s.round });
      if (/würfeln/.test(aktion)) {
        turn += 1;
        await warte(380);
        await tv.screenshot({ path: `${OUT}/wurf-${turn}.png` }).catch(() => {});
        await warte(700);
        if (await tv.locator(".fp-zug__card").count()) {
          await tv.screenshot({ path: `${OUT}/karte-${turn}.png` }).catch(() => {});
          if (!letzterScreenshot) {
            letzterScreenshot = "karte";
            const m = await tv.evaluate(() => (globalThis.__bf ?? []).slice()).catch(() => []);
            const z = m.find((e) => e.name === "zug-zahlung");
            const f = m.find((e) => e.name === "zug-feld");
            shots.push({ name: "kartenzahlung", ms: z ? Math.round(z.end - z.start) : null, sichtbar: true });
            if (f) shots.push({ name: "feld", ms: Math.round(f.end - f.start) });
          }
        }
        const m = await tv.evaluate(() => (globalThis.__bf ?? []).slice()).catch(() => []);
        for (const [nm, key] of [["zug-wurf", "wurf"], ["zug-lauf", "lauf"]]) {
          const e = m.find((x) => x.name === nm);
          if (e) shots.push({ name: `${key}-${turn}`, ms: Math.round(e.end - e.start) });
        }
      }
    } else {
      ohneAktion += 1;
      if (ohneAktion % 20 === 0) log.push({ aktion: null, phase: s.phase, runde: s.round, mini: s.minigame?.status ?? null });
    }
  }
  await warte(150);
}

const ende = await st().catch(() => null);
if (ende) snap(ende, "ende");
const runden = await tv.evaluate(() => globalThis.__runde.slice()).catch(() => []);
const starts = await tv.evaluate(() => globalThis.__start.slice()).catch(() => []);
const awards = await tv.evaluate(() =>
  Array.from(document.querySelectorAll(".fp-result li, .fp-awards__names")).map((li, i) => ({ i, text: (li.textContent ?? "").slice(0, 60), delay: getComputedStyle(li).animationDelay })),
).catch(() => []);
const res = { code, snaps, shots, log, rundenMs: runden, startsMs: starts, awards, minigames: [...mgSeen], errs };
fs.writeFileSync(`/tmp/bk-${code}.json`, JSON.stringify(res, null, 2));
console.log("CODE", code);
console.log("SNAPS", JSON.stringify(snaps, null, 1));
console.log("SHOTS", JSON.stringify(shots));
console.log("RUNDEN", JSON.stringify(runden), "STARTS", JSON.stringify(starts));
console.log("AWARDS", JSON.stringify(awards));
console.log("MINIGAMES", JSON.stringify([...mgSeen]));
console.log("ERRS", JSON.stringify(errs.slice(0, 4)));
await b.close();
