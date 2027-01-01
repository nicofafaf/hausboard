#!/usr/bin/env node
/**
 * Welle W5 – Paket P12: Koch-Rad am TV mit Gerichten aus dem Wochenpack,
 * ruhiger Drehung, Ergebnis mit Zutaten-Tipp fürs Handy und sofortigem
 * Ergebnis bei reduzierter Bewegung.
 * Aufruf: node scripts/w5-p12-check.mjs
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

const lib = ohneKommentare(read("lib/tv/kochrad.ts"));
const comp = ohneKommentare(read("components/tv/TvKochRad.tsx"));
const css = ohneKommentare(read("components/tv/tv-kochrad.css"));
const page = read("app/tv/essen/rad/page.tsx");

check("Rad nimmt Gerichte aus dem aktiven Wochenpack (nur aufgedeckte, ohne Dopplungen)", /getActiveWeekPack\(weekKeyOf\(dayKey\)\)/.test(lib) && /card\.drawIndex >= pack\.revealedCount/.test(lib) && /gesehen\.has\(name\)/.test(lib));
check("Winkel-Regeln: Sektor, Ziel, Drehung, Gewinner", /export function sektorWinkel/.test(lib) && /export function zielDrehung/.test(lib) && /export function radDrehung/.test(lib) && /export function radGewinner/.test(lib) && /KOCHRAD_RUNDEN = 3/.test(lib));
check("Zufallsziel wiederholt nicht dasselbe Gericht", /export function zufallsZiel/.test(lib) && /filter\(\(i\) => i !== ohne\)/.test(lib));
check("Ruhige Drehung (2,6 s, weiche Kurve), danach Ergebnis", /KOCHRAD_DREH_MS = 2600/.test(lib) && /transform \$\{KOCHRAD_DREH_MS\}ms cubic-bezier\(0\.22, 1, 0\.36, 1\)/.test(comp) && /onTransitionEnd=/.test(comp) && /beende\(ziel\)/.test(comp));
check("Reduzierte Bewegung: sofortiges Ergebnis ohne Drehen", /matchMedia\("\(prefers-reduced-motion: reduce\)"\)/.test(comp) && /if \(ruhig\) \{[\s\S]{0,220}setDrehung\(zielDrehung\(ziel, anzahl\)\);[\s\S]{0,80}setErgebnis\(ziel\);/.test(comp) && /data-kochrad-reduced=/.test(comp));
check("Ergebnis nennt das Gericht und den Tipp für die Zutaten am Handy", /data-kochrad-ergebnis=/.test(comp) && /data-kochrad-sieger/.test(comp) && /Zutaten am Handy öffnen/.test(comp) && /data-kochrad-tipp/.test(comp));
check("Fernbedienung: OK dreht, Pfeile wechseln, Zurück führt zu /tv/essen, Fokusstart sichtbar", /key === "OK" \|\| key === "Select"/.test(comp) && /key === "ArrowLeft" \|\| key === "ArrowRight"/.test(comp) && /router\.push\("\/tv\/essen"\)/.test(comp) && /drehenRef\.current\?\.focus/.test(comp) && /data-tv-ownkeys="true"/.test(comp));
check("TV-Seite vorhanden und geschützt (TV-Rolle, Wochenpack, Leerzustand)", /getTvPageViewer\(\)/.test(page) && /canSeeTv\(viewer\)/.test(page) && /ladeKochrad\(\)/.test(page) && /<TvKochRad gerichte=\{gerichte\}/.test(page) && /Kein Gericht geplant/.test(comp));
check("TV-Maße und kein Scrollen: Schrift ≥ 28 px, Ziele ≥ 56 px, overflow hidden", /\.tkr\s*\{[^}]*overflow:\s*hidden/.test(css) && /\.tkr__btn\s*\{[^}]*min-height:\s*56px/.test(css) && /\.tkr__btn\s*\{[^}]*font-size:\s*28px/.test(css) && /\.tkr__tipp\s*\{[^}]*font-size:\s*28px/.test(css) && /\.tkr__sieger\s*\{[^}]*font-size:\s*44px/.test(css) && !/\.tkr[^{]*\{[^}]*font-size:\s*(1[0-9]|2[0-7])px/.test(css));
check("Fokusring sichtbar, reduced-motion in CSS", /\.tkr__btn:focus-visible\s*\{[^}]*outline:\s*3px solid #f2efe9/.test(css) && /@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.tkr__rad\s*\{\s*transition:\s*none !important;/.test(css));
check("Palette und Designregeln", /#0b0d10/.test(css) && /#c9a227/.test(css) && /#f2efe9/.test(css) && /#9aa3ad/.test(css) && !/#e8c34a/.test(css) && !/:has\(/.test(css) && !/color-mix\(/.test(css) && !/subgrid/.test(css) && !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(comp));

const result = spawnSync("npx", ["vitest", "run", "lib/tv/kochrad.test.ts"], { cwd: ROOT, encoding: "utf8", env: { ...process.env, CI: "1" } });
const ausgabe = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.replace(/\u001b\[[0-9;]*m/g, "");
const treffer = ausgabe.match(/Tests\s+(\d+) passed/);
check("Vitest Koch-Rad grün", result.status === 0, treffer ? `${treffer[1]} Tests bestanden` : "Vitest rot");

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  if (result.status !== 0) console.error(ausgabe.split("\n").slice(-20).join("\n"));
  process.exit(1);
}
console.log("\nW5 P12: alle Prüfungen bestanden.");
