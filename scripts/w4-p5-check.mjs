#!/usr/bin/env node
/**
 * Welle W4 – Paket P5: Tagesessen aus dem Wochenpack als große Karte am TV,
 * mit Bild und Tipp zum Öffnen der Zutaten am Handy.
 * Aufruf: node scripts/w4-p5-check.mjs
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

const lib = ohneKommentare(read("lib/tv/tagesessen.ts"));
const diashowLib = ohneKommentare(read("lib/tv/diashow.ts"));
const comp = ohneKommentare(read("components/tv/TvDiashow.tsx"));
const css = ohneKommentare(read("components/tv/tv-diashow.css"));

check("Tagesessen liest das heutige Gericht aus dem aktiven Wochenpack", /getActiveWeekPack\(weekKeyOf\(dayKey\)\)/.test(lib) && /addDays\(pack\.startsOn, entry\.dayIndex\) === dayKey/.test(lib) && /entry\.drawIndex < pack\.revealedCount/.test(lib));
check("Nur aufgedeckte Gerichte, sonst ruhig leer", /return null;/.test(lib) && /export function tagesessenAusPack/.test(lib));
check("Karte trägt Bild und Tipp zum Öffnen der Zutaten am Handy", /TAGESESSEN_BILD: TagesessenBild = "\/art\/keyart\/start\/essen\.jpg"/.test(lib) && /TAGESESSEN_TIPP = "Zutaten am Handy öffnen"/.test(lib) && /TAGESESSEN_ZIEL = "\/essen"/.test(lib));
check("Diashow-Daten enthalten das Tagesessen", /tagesessen: Tagesessen \| null/.test(diashowLib) && /ladeTagesessen\(dayKey\)/.test(diashowLib) && /tagesessen,/.test(diashowLib));
check("TV zeigt die große Karte mit Bild, Namen und Tipp", /data-tvh-tagesessen/.test(comp) && /className="tvd__essen-bild" src=\{data\.tagesessen\.bild\}/.test(comp) && /data-tvh-tagesessen-name/.test(comp) && /data-tvh-tagesessen-tipp/.test(comp) && /\{data\.tagesessen\.zutatenHinweis\}/.test(comp));
check("Bilddatei ist lokal vorhanden (kein Fremd-Upload)", fs.existsSync(path.join(ROOT, "public/art/keyart/start/essen.jpg")));
check("TV-Schrift ≥ 28 px (Name 34, Tipp 28)", /\.tvd__essen-text\s*\{[^}]*font-size:\s*34px/.test(css) && /\.tvd__essen-tipp\s*\{[^}]*font-size:\s*28px/.test(css));
check("Karte bleibt ohne Scrollen (Bild 16:9, begrenzt, Spalte min-width 0)", /\.tvd__essen-bild\s*\{[^}]*aspect-ratio:\s*16 \/ 9/.test(css) && /\.tvd__tagesessen\s*\{[^}]*min-width:\s*0/.test(css));
check("Palette und Designregeln", /#c9a227/.test(css) && /#f2efe9/.test(css) && !/:has\(/.test(css) && !/color-mix\(/.test(css) && !/subgrid/.test(css) && !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(comp));

const result = spawnSync("npx", ["vitest", "run", "lib/tv/tagesessen.test.ts"], { cwd: ROOT, encoding: "utf8", env: { ...process.env, CI: "1" } });
const ausgabe = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.replace(/\u001b\[[0-9;]*m/g, "");
const treffer = ausgabe.match(/Tests\s+(\d+) passed/);
check("Vitest Tagesessen grün", result.status === 0, treffer ? `${treffer[1]} Tests bestanden` : "Vitest rot");

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  if (result.status !== 0) console.error(ausgabe.split("\n").slice(-20).join("\n"));
  process.exit(1);
}
console.log("\nW4 P5: alle Prüfungen bestanden.");
