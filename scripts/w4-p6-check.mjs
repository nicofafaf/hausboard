#!/usr/bin/env node
/**
 * Welle W4 – Punkt 6: Wochenrückblick aufgewertet.
 * Prüft: Figuren (W3, figurAusPerson + FigurSvg), klare Zahlenblöcke,
 * ruhiger Abschluss, erhaltene data-Attribute für andere Prüfskripte,
 * Palette/Designregeln und Handy-Schriftgrößen.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const failures = [];
const lines = [];
function check(name, ok, detail = "") {
  lines.push(`${ok ? "OK  " : "FEHL"} ${name}${detail ? ` · ${detail}` : ""}`);
  if (!ok) failures.push(`${name}${detail ? ` · ${detail}` : ""}`);
}
function read(rel) {
  const file = path.join(ROOT, rel);
  return fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
}
const ohneKommentare = (text) => text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const page = read("app/(shell)/wochenrueckblick/page.tsx");
const pageCode = ohneKommentare(page);
const css = ohneKommentare(read("app/(shell)/wochenrueckblick/wochenrueckblick.css"));

check("Seite nutzt die W3-Figur (figurAusPerson + FigurSvg)", /figurAusPerson\(/.test(pageCode) && /import FigurSvg from "@\/components\/figur\/FigurSvg"/.test(page) && /<FigurSvg figur=\{figurFuer\(person\.personId\)\}/.test(pageCode));
check("Personen werden aus dem Snapshot gelesen", /loadSnapshot\(/.test(pageCode) && /snapshot\.people/.test(pageCode));
check("Klare Zahlenblöcke (geschafft, Punkte, Serie, Taler)", /data-rueckblick-zahlen/.test(pageCode) && /data-rueckblick-geschafft/.test(pageCode) && /data-rueckblick-punkte-gesamt/.test(pageCode) && /data-rueckblick-serie-beste/.test(pageCode) && /data-rueckblick-taler/.test(pageCode));
check("Ruhiger Abschluss vorhanden", /data-rueckblick-abschluss/.test(pageCode) && /ruhigerAbschluss/.test(pageCode) && /rueckblick__abschluss-strich/.test(pageCode));
check("Alte data-Attribute erhalten", ["data-rueckblick-woche", "data-rueckblick-von", "data-rueckblick-bis", "data-rueckblick-gespeichert", "data-rueckblick-vorwoche", "data-rueckblick-person=", "data-rueckblick-done=", "data-rueckblick-punkte=", "data-rueckblick-serie=", "data-rueckblick-spiele", "data-rueckblick-top", "data-rueckblick-naechste"].every((attr) => pageCode.includes(attr)));
check("Zahlwerte bleiben reine Texte (Tests lesen textContent)", /data-rueckblick-geschafft>\s*\{stats\.totalDone\}/.test(pageCode) && /data-rueckblick-taler>\s*\{stats\.totalTaler\}/.test(pageCode));
check("CSS: Zahlenblöcke als Raster, Figur 56x72, Ziel ≥ 44 px", /\.rueckblick__zahlen\s*\{[^}]*display:\s*grid/.test(css) && /\.rueckblick__figur\s*\{[^}]*width:\s*56px/.test(css) && /\.rueckblick__zeile--person\s*\{[^}]*min-height:\s*44px/.test(css));
check("CSS: Abschluss ruhig (Messingstrich, zentriert)", /\.rueckblick__abschluss\s*\{[^}]*text-align:\s*center/.test(css) && /\.rueckblick__abschluss-strich\s*\{[^}]*background:\s*#c9a227/.test(css));
check("Handy-Schrift ≥ 16 px", !/font-size:\s*(1[0-5])px/.test(css));
check("Designregeln: kein :has(), kein color-mix(), kein subgrid, keine Emojis", !/:has\(/.test(css) && !/color-mix\(/.test(css) && !/subgrid/.test(css) && !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(page));
check("Palette: dunkel #0b0d10, Messing #c9a227, warm #f2efe9", /#0b0d10/.test(css) && /#c9a227/.test(css) && /#f2efe9/.test(css));
check("Kein Neon/Blau in neuen Regeln", !/#00f|#0ff|#1e90ff|#2563eb|#3b82f6|cyan|lime|magenta/i.test(css));

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}
console.log("\nW4 P6: alle Prüfungen bestanden.");
