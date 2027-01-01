#!/usr/bin/env node
/**
 * Welle W4 – Paket P1: Begrüßung mit Figur (Handy-App und Start am TV),
 * Tageszeit-Gruß, einmal pro Gerät und Tag, wegtippbar.
 * Prüft statisch die Umsetzung und führt die Regeltests aus.
 * Aufruf: node scripts/w4-p1-check.mjs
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
function read(rel) {
  const file = path.join(ROOT, rel);
  return fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
}
const ohneKommentare = (text) =>
  text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const lib = ohneKommentare(read("lib/moments/begruessung.ts"));
const comp = ohneKommentare(read("components/begruessung/Begruessung.tsx"));
const css = ohneKommentare(read("components/begruessung/begruessung.css"));
const page = read("app/page.tsx");
const handy = ohneKommentare(read("components/start/HandyStart.tsx"));
const desktop = ohneKommentare(read("components/start/DesktopStart.tsx"));
const diashow = ohneKommentare(read("components/tv/TvDiashow.tsx"));

check(
  "Tageszeit-Regeln: Morgen, Tag, Abend, Nacht",
  /export function tageszeitAusStunde/.test(lib) &&
    /"morgen"/.test(lib) &&
    /"abend"/.test(lib) &&
    /"nacht"/.test(lib) &&
    /Europe\/Berlin/.test(lib),
);
check("Gruß je Tageszeit ohne Kitsch", /Guten Morgen/.test(lib) && /Guten Abend/.test(lib) && /Hallo/.test(lib) && /Gute Nacht/.test(lib));
check("Einmal pro Gerät und Tag: Schlüssel, TagKey-Vergleich, localStorage", /begruessungSchluessel/.test(lib) && /begruessungFaellig/.test(lib) && /localStorage\.getItem/.test(comp) && /localStorage\.setItem/.test(comp));
check("Wegtippbar per Tipp und Taste", /onClick=\{schliessen\}/.test(comp) && /event\.key === "Escape"/.test(comp) && /schliessenRef\.current\?\.focus/.test(comp));
check("Handy-App: eigene Figur groß (W3) in der Begrüßung", /<Begruessung[\s\S]{0,200}geraet="handy"/.test(handy) && /personen=\{\[\{ id: personId \?\? "ich", name: name \?\? null, figur \}\]\}/.test(handy) && /figur=\{eigeneFigur\}/.test(page));
check("Start am TV:Figurenreihe in der Begrüßung", /<Begruessung[\s\S]{0,200}geraet="tv"/.test(diashow) && /data\.home\.map/.test(diashow) && /FigurBuehne/.test(comp));
check("Rechner-Start: Begrüßung nur ab 1024 px", /geraet="rechner"/.test(desktop) && /@media \(min-width: 1024px\)/.test(css) && /\.begr--handy\.begr--start\s*\{[^}]*display:\s*none/.test(css));
check("Figur nutzt W3-Komponente (FigurSvg) mit ruhiger Pose", /<FigurSvg figur=\{figurPersonen\[0\]\.figur[^}]*\} pose=\{pose\}/.test(comp) && /poseFuerZeit/.test(comp));
check("Palette und Designregeln", /#0b0d10/.test(css) && /#c9a227/.test(css) && /#f2efe9/.test(css) && !/:has\(/.test(css) && !/color-mix\(/.test(css) && !/subgrid/.test(css));
check("reduced-motion beachtet", /@media \(prefers-reduced-motion: no-preference\)/.test(css) && /\.begr\s*\{[\s\S]{0,80}animation: begr-ein/.test(css));
check("TV-Schrift ≥ 28 px, kein Neon/Blau, keine Emojis", /\.begr--tv \.begr__text\s*\{[^}]*font-size:\s*48px/.test(css) && !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(comp));

const result = spawnSync("npx", ["vitest", "run", "lib/moments/begruessung.test.ts"], {
  cwd: ROOT,
  encoding: "utf8",
  env: { ...process.env, CI: "1" },
});
const ausgabe = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.replace(/\u001b\[[0-9;]*m/g, "");
const treffer = ausgabe.match(/Tests\s+(\d+) passed/);
check("Vitest Begrüßung grün", result.status === 0, treffer ? `${treffer[1]} Tests bestanden` : "Vitest rot");

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  if (result.status !== 0) console.error(ausgabe.split("\n").slice(-20).join("\n"));
  process.exit(1);
}
console.log("\nW4 P1: alle Prüfungen bestanden.");
