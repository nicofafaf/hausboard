#!/usr/bin/env node
/**
 * Runde 47 – HausBoard Klang-Satz.
 *
 *   BASE=http://127.0.0.1:3012 AUTH_STATE=tmp/r32-family-state.json \
 *     node scripts/runde-47-check.mjs
 *
 * Fälle: 13 Töne vorhanden und unterscheidbar (Frequenz/Dauer), alle ≤ 400 ms
 * und leise, keine Datei > 60 KB, 0 Fremd-URLs, 0 Emojis in neuen Dateien,
 * Schalter „Töne“ an/aus inkl. Speicherung und Tastaturbedienung,
 * Kontrast ≥ 4,5:1, kein Ton bei prefers-reduced-motion blockiert,
 * 120-ms-Sperre gegen Stapeln, keine eigenen Oszillatoren außerhalb lib/audio,
 * alle geforderten Ereignisse an bestehende Bausteine angeschlossen.
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3012";
const AUTH_STATE = process.env.AUTH_STATE ?? "tmp/r32-family-state.json";
const OUT = "screenshots/runde-47";
fs.mkdirSync(OUT, { recursive: true });

const failures = [];
const cases = {};
const report = { base: BASE, faelle: {}, toene: {}, schalter: {}, kontrast: {}, quellen: {}, screenshots: [], failures };
function setCase(name, ok, detail) {
  cases[name] = { ok: Boolean(ok), detail };
  if (!ok) failures.push(`${name}: ${JSON.stringify(detail).slice(0, 700)}`);
  console.log(`${ok ? "OK  " : "FAIL"} ${name} ${JSON.stringify(detail).slice(0, 300)}`);
}
function walk(dir, pred, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (["node_modules", ".next", ".git", "tmp"].includes(entry.name)) continue;
      walk(p, pred, out);
    } else if (pred(p)) out.push(p);
  }
  return out;
}

const TONE_NAMES = [
  "aufgabe", "punkte", "kiste", "fehler",
  "spielerwechsel", "rundeStart", "rundeEnde", "aufdecken", "intro",
  "richtig", "falsch", "ticken", "sieg",
];
const NEUE_DATEIEN = [
  "lib/audio/toene.ts",
  "lib/audio/useHausAudio.ts",
  "components/audio/AudioSwitch.tsx",
  "components/audio/TvIntroTon.tsx",
  "scripts/runde-47-check.mjs",
];
const GEAENDERTE_DATEIEN = [
  "lib/sound/tones.ts", "lib/kisten/klang.ts", "lib/wochenpack/tone.ts", "lib/shell/tone.ts",
  "components/familieparty/klang-spiel.ts", "components/familieparty/useRaceSound.ts",
  "components/familieparty/brett3d/brett-sound.ts", "components/familieparty/RecordTone.tsx",
  "components/familieparty/tvstage/FlagshipStage.tsx", "components/familieparty/schleuse/SchleuseStage.tsx",
  "components/familieparty/FamiliePartyTv.tsx", "components/welt/WoLiegtWasTv.tsx",
  "components/haushalt/TaskSheet.tsx", "components/verwalten/SoundSwitch.tsx",
  "components/audio/AudioSwitch.tsx", "app/tv/page.tsx", "app/(shell)/einstellungen/page.tsx",
  "app/globals.css",
];

/* ---------- 1. Quellen: eigene Töne, Dateigröße, QR, Emojis, Schalter ---------- */
const audioQuelle = fs.readFileSync("lib/audio/toene.ts", "utf8");
const eigeneTons = /OscillatorNode|createOscillator|createBufferSource/.test(audioQuelle) && /HAUS_TOENE/.test(audioQuelle);
setCase("eigene-toene", eigeneTons && !/https?:\/\//.test(audioQuelle), { eigeneQuelle: "lib/audio/toene.ts", oszillator: audioQuelle.includes("createOscillator") });

const audioDateien = walk(".", (p) => /\.(wav|mp3|ogg|m4a|flac|aac)$/i.test(p));
const groesste = audioDateien.reduce((max, p) => Math.max(max, fs.statSync(p).size), 0);
const neueGroesse = [...NEUE_DATEIEN, "lib/audio/useHausAudio.ts"].filter((p) => fs.existsSync(p)).map((p) => ({ p, size: fs.statSync(p).size }));
setCase("datei-max-60kb", groesste <= 60 * 1024 && neueGroesse.every((x) => x.size <= 60 * 1024), { audioDateien: audioDateien.length, groessteAudioBytes: groesste, neueDateien: neueGroesse });

const fremdeUrls = [];
for (const f of [...NEUE_DATEIEN, ...GEAENDERTE_DATEIEN, "lib/audio/useHausAudio.ts"]) {
  if (!fs.existsSync(f)) continue;
  const s = fs.readFileSync(f, "utf8");
  for (const m of s.matchAll(/https?:\/\/[^\s"'`)]+/g)) {
    if (!m[0].includes("127.0.0.1") && !m[0].includes("localhost")) fremdeUrls.push(`${f}:${m[0]}`);
  }
}
setCase("fremd-urls-0", fremdeUrls.length === 0, fremdeUrls.slice(0, 5));

const emojiRe = /\p{Extended_Pictographic}/u;
const emojis = [];
for (const f of [...NEUE_DATEIEN, "lib/audio/useHausAudio.ts"]) {
  if (!fs.existsSync(f)) continue;
  const s = fs.readFileSync(f, "utf8");
  if (emojiRe.test(s)) emojis.push(f);
}
setCase("emojis-neue-dateien-0", emojis.length === 0, { treffer: emojis });

const oszillatorenAusserhalb = [];
for (const f of [...walk("app", (p) => /\.(ts|tsx)$/.test(p) && !p.includes(".test.")), ...walk("components", (p) => /\.(ts|tsx)$/.test(p) && !p.includes(".test.")), ...walk("lib", (p) => /\.(ts|tsx)$/.test(p) && !p.includes(".test."))]) {
  if (f.startsWith("lib/audio/")) continue;
  const s = fs.readFileSync(f, "utf8");
  if (/new\s+(?:window\.)?AudioContext|new\s+Ctor\(\)|AudioContextClass|createOscillator\(/.test(s)) oszillatorenAusserhalb.push(f);
}
setCase("keine-eigenen-oszillatoren", oszillatorenAusserhalb.length === 0, { dateien: oszillatorenAusserhalb });

const eventQuellen = {
  handyAufgabe: ["components/haushalt/TaskSheet.tsx", ["spieleHausTon"]],
  handyPunkte: ["components/haushalt/TaskSheet.tsx", ["punkte"]],
  handyKiste: ["lib/kisten/klang.ts", ["kiste"]],
  handyFehler: ["lib/sound/tones.ts", ["fehler"]],
  tvSpielerwechsel: ["lib/sound/tones.ts", ["tvSwitch", "spielerwechsel"]],
  tvRundeStart: ["components/familieparty/FamiliePartyTv.tsx", ["rundeStart"]],
  tvRundeEnde: ["components/familieparty/FamiliePartyTv.tsx", ["rundeEnde"]],
  tvAufdecken: ["lib/wochenpack/tone.ts", ["aufdecken"]],
  tvIntro: ["components/audio/TvIntroTon.tsx", ["intro"]],
  fpRichtig: ["components/familieparty/schleuse/SchleuseStage.tsx", ["richtig"]],
  fpFalsch: ["components/familieparty/schleuse/SchleuseStage.tsx", ["falsch"]],
  fpCountdown: ["components/familieparty/useRaceSound.ts", ["ticken", "<= 3"]],
  fpSieg: ["components/familieparty/useRaceSound.ts", ["sieg"]],
};
const eventFehlt = [];
for (const [key, [file, needles]] of Object.entries(eventQuellen)) {
  const s = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  if (!needles.every((n) => s.includes(n))) eventFehlt.push(key);
}
const tvIntroEingebaut = fs.readFileSync("app/tv/page.tsx", "utf8").includes("TvIntroTon");
const einstellungenSwitch = fs.readFileSync("app/(shell)/einstellungen/page.tsx", "utf8").includes("AudioSwitch");
setCase("ereignisse-angeschlossen", eventFehlt.length === 0 && tvIntroEingebaut && einstellungenSwitch, { fehlt: eventFehlt, tvIntroEingebaut, einstellungenSwitch });

/* ---------- 2. Browser: Spezifikationen, Schalter, Kontrast, Reduced Motion ---------- */
const browser = await chromium.launch({ headless: true });
const state = fs.existsSync(AUTH_STATE) ? AUTH_STATE : undefined;
async function neueSeite(reduced = false) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, storageState: state, reducedMotion: reduced ? "reduce" : "no-preference" });
  const page = await ctx.newPage();
  const foreign = [];
  page.on("request", (req) => {
    const u = req.url();
    if (!u.startsWith(BASE) && !u.startsWith("data:") && !u.startsWith("blob:")) foreign.push(u);
  });
  await page.goto(`${BASE}/einstellungen`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForFunction(() => Boolean(window.__hausAudio), null, { timeout: 15000 });
  await page.waitForTimeout(400);
  return { ctx, page, foreign };
}

const { ctx, page, foreign } = await neueSeite(false);
const spez = await page.evaluate(() => {
  const api = window.__hausAudio;
  const specs = api.specs;
  const out = {};
  for (const [name, s] of Object.entries(specs)) {
    const notes = s.notes.map((n) => ({ freq: n.freq, at: Math.round(n.at * 1000), ms: n.ms }));
    const dauer = Math.max(0, ...notes.map((n) => n.at + n.ms), s.noise ? Math.round(s.noise.at * 1000) + s.noise.ms : 0);
    out[name] = { label: s.label, type: s.type, gain: s.gain, notes, noise: Boolean(s.noise), dauer };
  }
  return { liste: api.liste, specs: out, istAn: api.istAn(), bereit: api.istBereit() };
});
report.toene = spez;
setCase("toene-13-vorhanden", TONE_NAMES.every((n) => spez.liste.includes(n)) && Object.keys(spez.specs).length >= 13, { anzahl: spez.liste.length, namen: spez.liste });
const fingerprints = new Map();
for (const [name, s] of Object.entries(spez.specs)) {
  const fp = `${s.type}|${s.notes.map((n) => n.freq).join(",")}|${s.dauer}|${s.noise ? "n" : "o"}`;
  fingerprints.set(fp, [...(fingerprints.get(fp) ?? []), name]);
}
const doppelt = [...fingerprints.values()].filter((v) => v.length > 1);
const freqMenge = new Set(Object.values(spez.specs).flatMap((s) => s.notes.map((n) => n.freq)));
setCase("toene-unterscheidbar", doppelt.length === 0 && freqMenge.size >= 20, { eindeutigeFingerprints: fingerprints.size, verschiedeneFrequenzen: freqMenge.size, doppelt });
const zuLang = Object.entries(spez.specs).filter(([, s]) => s.dauer > 400);
const zuLaut = Object.entries(spez.specs).filter(([, s]) => s.gain > 0.055);
const schrill = Object.entries(spez.specs).filter(([, s]) => !["sine", "triangle"].includes(s.type));
setCase("toene-kurz-leise", zuLang.length === 0 && zuLaut.length === 0 && schrill.length === 0, { maxDauerMs: Math.max(...Object.values(spez.specs).map((s) => s.dauer)), maxGain: Math.max(...Object.values(spez.specs).map((s) => s.gain)), zuLang: zuLang.map(([n]) => n), zuLaut: zuLaut.map(([n]) => n), schrill: schrill.map(([n]) => n) });

setCase("fremd-urls-browser-0", foreign.length === 0, foreign.slice(0, 4));

// Schalter „Töne“: ohne Maus erreichbar, Rolle, Größe, Kontrast
const schalterInfo = await page.evaluate(() => {
  const btn = document.querySelector("[data-hb-ton-schalter]");
  const row = document.querySelector(".hb-ton");
  if (!btn || !row) return null;
  const r = btn.getBoundingClientRect();
  const parse = (v) => { const m = String(v).match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/); return m ? { r: +m[1], g: +m[2], b: +m[3] } : null; };
  const lum = (c) => { const f = (x) => { const y = x / 255; return y <= 0.03928 ? y / 12.92 : Math.pow((y + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); return +(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)).toFixed(2)); };
  const bg = parse(getComputedStyle(row).backgroundColor);
  const title = document.querySelector(".hb-ton__title");
  const hint = document.querySelector(".hb-ton__hint");
  return {
    tag: btn.tagName,
    role: btn.getAttribute("role"),
    ariaChecked: btn.getAttribute("aria-checked"),
    ariaLabel: btn.getAttribute("aria-label"),
    text: btn.textContent.trim(),
    w: Math.round(r.width), h: Math.round(r.height),
    focusable: btn.tabIndex >= 0,
    kontrastTitel: ratio(parse(getComputedStyle(title).color), bg),
    kontrastHinweis: ratio(parse(getComputedStyle(hint).color), bg),
    kontrastSchalter: ratio(parse(getComputedStyle(btn).color), parse(getComputedStyle(btn).backgroundColor)),
    kontrastKnopfRahmen: ratio(parse(getComputedStyle(btn).borderColor), parse(getComputedStyle(btn).backgroundColor)),
  };
});
report.kontrast = schalterInfo;
setCase("schalter-handy-ohne-maus", Boolean(schalterInfo && schalterInfo.tag === "BUTTON" && schalterInfo.role === "switch" && schalterInfo.ariaLabel === "Töne" && schalterInfo.w >= 44 && schalterInfo.h >= 44 && schalterInfo.focusable), schalterInfo && { tag: schalterInfo.tag, role: schalterInfo.role, label: schalterInfo.ariaLabel, groesse: [schalterInfo.w, schalterInfo.h], fokussierbar: schalterInfo.focusable });
const kontrastMin = schalterInfo ? Math.min(schalterInfo.kontrastTitel, schalterInfo.kontrastHinweis, schalterInfo.kontrastSchalter, schalterInfo.kontrastKnopfRahmen) : 0;
setCase("schalter-kontrast-4-5", kontrastMin >= 4.5, schalterInfo ? { min: kontrastMin, titel: schalterInfo.kontrastTitel, hinweis: schalterInfo.kontrastHinweis, schalter: schalterInfo.kontrastSchalter } : null);

// Schalter wirkt: an → Ton kommt, aus → kein Ton, bleibt gespeichert, Tastatur schaltet wieder an
const schalterTest = await page.evaluate(async () => {
  const api = window.__hausAudio;
  const log = window.__hausAudioLog;
  const clear = () => { log.splice(0, log.length); };
  clear();
  const anStart = api.istAn();
  const anResult = api.spiele("aufgabe", { forceUnlock: true });
  const anLog = log.length;
  const btn = document.querySelector("[data-hb-ton-schalter]");
  btn.click();
  await new Promise((r) => setTimeout(r, 80));
  const nachAus = { an: api.istAn(), aria: btn.getAttribute("aria-checked"), storage: localStorage.getItem("hb:audio:an") };
  clear();
  const ausResult = api.spiele("aufgabe", { forceUnlock: true });
  const ausLog = log.length;
  return { anStart, anResult, anLog, nachAus, ausResult, ausLog };
});
report.schalter = schalterTest;
setCase("schalter-an-aus", schalterTest.anStart === true && schalterTest.anResult === true && schalterTest.anLog > 0 && schalterTest.nachAus.an === false && schalterTest.nachAus.aria === "false" && schalterTest.nachAus.storage === "aus" && schalterTest.ausResult === false && schalterTest.ausLog === 0, schalterTest);

await page.reload({ waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__hausAudio), null, { timeout: 15000 });
await page.waitForFunction(() => document.querySelector("[data-hb-ton-schalter]")?.getAttribute("aria-checked") === "false", null, { timeout: 5000 }).catch(() => {});
const nachReloadAus = await page.evaluate(() => ({ an: window.__hausAudio.istAn(), aria: document.querySelector("[data-hb-ton-schalter]").getAttribute("aria-checked"), storage: localStorage.getItem("hb:audio:an") }));
setCase("schalter-bleibt", nachReloadAus.an === false && nachReloadAus.aria === "false" && nachReloadAus.storage === "aus", nachReloadAus);

await page.locator("[data-hb-ton-schalter]").focus();
await page.keyboard.press("Enter");
await page.waitForFunction(() => document.querySelector("[data-hb-ton-schalter]")?.getAttribute("aria-checked") === "true", null, { timeout: 5000 }).catch(() => {});
await page.waitForTimeout(150);
const nachTastatur = await page.evaluate(() => {
  const api = window.__hausAudio;
  const log = window.__hausAudioLog;
  log.splice(0, log.length);
  const ok = api.spiele("aufgabe", { forceUnlock: true });
  return { an: api.istAn(), aria: document.querySelector("[data-hb-ton-schalter]").getAttribute("aria-checked"), storage: localStorage.getItem("hb:audio:an"), ok, log: log.length };
});
setCase("schalter-tastatur", nachTastatur.an === true && nachTastatur.aria === "true" && nachTastatur.storage === "an" && nachTastatur.ok === true && nachTastatur.log > 0, nachTastatur);

// 120-ms-Sperre: gleicher Ton sofort nur einmal, nach 140 ms wieder
const sperre = await page.evaluate(async () => {
  const api = window.__hausAudio;
  const log = window.__hausAudioLog;
  await new Promise((r) => setTimeout(r, 160));
  log.splice(0, log.length);
  const erste = api.spiele("ticken", { forceUnlock: true });
  const sofort = api.spiele("ticken", { forceUnlock: true });
  const nachSofort = log.length;
  await new Promise((r) => setTimeout(r, 150));
  const spaeter = api.spiele("ticken", { forceUnlock: true });
  return { erste, sofort, nachSofort, spaeter, nachSpaeter: log.length };
});
setCase("kein-stapeln-120ms", sperre.erste === true && sperre.sofort === false && sperre.nachSofort === 1 && sperre.spaeter === true && sperre.nachSpaeter === 2, sperre);

// prefers-reduced-motion darf Ton nicht blockieren
const reduziert = await neueSeite(true);
const redTest = await reduziert.page.evaluate(async () => {
  const api = window.__hausAudio;
  const log = window.__hausAudioLog;
  const media = matchMedia("(prefers-reduced-motion: reduce)").matches;
  log.splice(0, log.length);
  const ok = api.spiele("aufgabe", { forceUnlock: true });
  return { media, an: api.istAn(), ok, log: log.length };
});
const quelleOhneReduced = !/matchMedia/.test(audioQuelle);
setCase("reduced-motion-blockiert-ton-nicht", redTest.media === true && redTest.an === true && redTest.ok === true && redTest.log > 0 && quelleOhneReduced, { ...redTest, quelleOhneReduced });
await reduziert.ctx.close();

// Screenshot des Schalters
await page.screenshot({ path: `${OUT}/einstellungen-toene-390.png` });
report.screenshots.push("einstellungen-toene-390.png");
const row = page.locator(".hb-ton").first();
if (await row.count()) {
  await row.screenshot({ path: `${OUT}/toene-schalter.png` });
  report.screenshots.push("toene-schalter.png");
}

await ctx.close();
await browser.close();

report.faelle = cases;
report.fehler = failures.length;
fs.writeFileSync(`${OUT}/messung.json`, JSON.stringify(report, null, 2));
console.log(`\nR47:${failures.length} Fälle:${Object.keys(cases).length} Töne:${Object.keys(spez.specs).length} Screenshots:${report.screenshots.length}`);
for (const f of failures) console.log("  " + f.slice(0, 500));
process.exit(failures.length ? 1 : 0);
