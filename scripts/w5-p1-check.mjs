#!/usr/bin/env node
/**
 * Welle W5 – Paket P1: Timer am TV. Countdown mit großen Ziffern, Start/Pause/
 * Neu per Fernbedienung, ruhiger Ton am Ende, kein Scrollen.
 * Aufruf: node scripts/w5-p1-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const ROOT = process.cwd();
const failures = [];
const lines = [];
function check(name, ok, detail = "") {
  lines.push(`${ok ? "OK  " : "FEHL"} ${name}${detail ? ` · ${detail}` : ""}`);
  if (!ok) failures.push(`${name}${detail ? ` · ${detail}` : ""}`);
}
const read = (rel) => {
  const file = path.join(ROOT, rel);
  return fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
};
const ohneKommentare = (text) => text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const lib = ohneKommentare(read("lib/tv/timer.ts"));
const comp = ohneKommentare(read("components/tv/TvTimer.tsx"));
const css = ohneKommentare(read("components/tv/tv-timer.css"));
const page = ohneKommentare(read("app/tv/timer/page.tsx"));

check("Timer-Logik: Countdown aus festem Endzeitpunkt (kein Drift), Start/Pause/Neu", /export function timerToggle/.test(lib) && /endsAt - now/.test(lib) && /export function timerReset/.test(lib) && /export function timerTick/.test(lib));
check("Auswahl Aufgabe oder Spiel und Minuten, MM:SS", /export type TimerArt = "aufgabe" \| "spiel"/.test(lib) && /TIMER_MINUTEN: readonly TimerMinute\[\] = \[5, 10, 15, 20, 30\]/.test(lib) && /export function formatiereZeit/.test(lib) && /padStart\(2, "0"\)/.test(lib));
check("TV-Seite geschützt und vorhanden", /getTvPageViewer\(\)/.test(page) && /canSeeTv\(viewer\)/.test(page) && /forbidden\(\)/.test(page) && /<TvTimer \b[^>]*\/>/.test(page));
check("Fernbedienung: Pfeile wechseln Auswahl, OK startet/pausiert, Zurück setzt neu", /ArrowLeft/.test(comp) && /ArrowRight/.test(comp) && /timerNaechsteMinute/.test(comp) && /ArrowUp/.test(comp) && /ArrowDown/.test(comp) && /timerAndereArt/.test(comp) && /key === "Enter" \|\| key === "OK"/.test(comp) && /key === "Escape" \|\| key === "Backspace"/.test(comp) && /timerReset\(prev\)/.test(comp));
check("Sichtbare Knöpfe Start/Pause, Neu, Zurück mit Testattributen", /data-tv-timer-toggle/.test(comp) && /data-tv-timer-reset/.test(comp) && /data-tv-timer-back/.test(comp) && /data-tv-timer-state=\{zustand\.phase\}/.test(comp) && /data-tv-timer-rest=\{anzeige\}/.test(comp));
check("Ruhiger Ton am Ende (Web Audio, leise, folgt Ton-Schalter)", /function spieleTimerTon/.test(comp) && /TIMER_TON_GAIN/.test(comp) && /hb:audio:an/.test(comp) && /zustand\.phase === "done"/.test(comp));
check("Große Ziffern ≥ 28 px (clamp, mindestens 96 px), TV-Text ab 28 px", /\.tvt__ziffern\s*\{[^}]*font-size:\s*clamp\(96px/.test(css) && !/\.tvt[^{]*\{[^}]*font-size:\s*(1[0-9]|2[0-7])px/.test(css));
check("Ziele ≥ 56 px und sichtbare Fokusringe", /\.tvt__knopf\s*\{[^}]*min-height:\s*56px/.test(css) && /\.tvt__wahlbtn\s*\{[^}]*min-height:\s*56px/.test(css) && /\.tvt__knopf:focus-visible/.test(css) && /outline:\s*3px solid #c9a227/.test(css));
check("Kein Scrollen (feste Fläche, overflow hidden, flex mit min-height 0)", /\.tvt\s*\{[^}]*position:\s*absolute/.test(css) && /\.tvt\s*\{[^}]*overflow:\s*hidden/.test(css) && /\.tvt__mitte\s*\{[^}]*min-height:\s*0/.test(css));
check("prefers-reduced-motion beachtet", /prefers-reduced-motion: reduce/.test(css) && /\.tvt\.is-ruhig \.tvt__linie-fuell\s*\{\s*transition:\s*none/.test(css) && /matchMedia\("\(prefers-reduced-motion: reduce\)"\)/.test(comp));
check("Palette und Designregeln", /#0b0d10/.test(css) && /#c9a227/.test(css) && /#f2efe9/.test(css) && /#9aa3ad/.test(css) && !/#e8c34a/.test(css) && !/:has\(/.test(css) && !/color-mix\(/.test(css) && !/subgrid/.test(css) && !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(comp + page));

const result = spawnSync("npx", ["vitest", "run", "lib/tv/timer.test.ts"], { cwd: ROOT, encoding: "utf8", env: { ...process.env, CI: "1" } });
const ausgabe = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.replace(/\u001b\[[0-9;]*m/g, "");
const treffer = ausgabe.match(/Tests\s+(\d+) passed/);
check("Vitest Timer grün", result.status === 0, treffer ? `${treffer[1]} Tests bestanden` : "Vitest rot");

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  if (result.status !== 0) console.error(ausgabe.split("\n").slice(-20).join("\n"));
  process.exit(1);
}
console.log("\nW5 P1: alle Prüfungen bestanden.");
