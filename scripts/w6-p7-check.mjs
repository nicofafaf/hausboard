#!/usr/bin/env node
/**
 * Welle W6 – Paket P7: Startanimation. Ruhiger Auftritt am Handy (Haus, Figur,
 * ein Satz), unter 1,5 s, bei „Bewegung reduzieren" sofort die Startseite.
 * Aufruf: node scripts/w6-p7-check.mjs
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

const lib = ohneKommentare(read("lib/start/auftritt.ts"));
const comp = ohneKommentare(read("components/start/W6Auftritt.tsx"));
const css = ohneKommentare(read("components/start/w6-auftritt.css"));
const page = ohneKommentare(read("app/page.tsx"));

check("Dauer unter 1,5 s: 1200 ms sichtbar + 300 ms ausblenden", /AUFTRITT_MAX_MS = 1200/.test(lib) && /AUFTRITT_AUSBLEND_MS = 300/.test(lib) && /AUFTRITT_GRENZE_MS = AUFTRITT_MAX_MS \+ AUFTRITT_AUSBLEND_MS/.test(lib));
check("Reduzierte Bewegung, Rechner und schon gesehen: kein Auftritt", /export function auftrittErlaubt/.test(lib) && /if \(reducedMotion \|\| desktop \|\| schonGesehen\) return false/.test(lib));
check("Einmal je Sitzung (sessionStorage), nicht je Tag", /AUFTRITT_SCHLUESSEL = "hausboard\.auftritt\.v1"/.test(lib) && /sessionStorage\.getItem\(AUFTRITT_SCHLUESSEL\)/.test(comp) && /sessionStorage\.setItem\(AUFTRITT_SCHLUESSEL, "1"\)/.test(comp));
check("Reduzierte Bewegung: Komponente rendert nichts (früher Abbruch)", /matchMedia\("\(prefers-reduced-motion: reduce\)"\)/.test(comp) && /if \(!auftrittErlaubt\(reduced, gesehen, desktop\)\) return;/.test(comp) && /if \(phase === "aus"\) return null;/.test(comp));
check("Harte Obergrenze: Ausblenden und Entfernen per Timer", /AUFTRITT_GRENZE_MS \+ 50/.test(comp) && /setPhase\("aus"\)/.test(comp) && /is-blendet/.test(comp));
check("Inhalt: Linienhaus in Messing, Figur, ein Satz", /data-w6-auftritt/.test(comp) && /w6auf__haus/.test(comp) && /<FigurSvg figur=\{figur\} pose="stehen"/.test(comp) && /w6auf__satz/.test(comp) && /auftrittSatz\(name\)/.test(comp));
check("Nur am Handy-Start eingebunden, nicht am TV", /<W6Auftritt figur=\{eigeneFigur\} name=\{viewer\.name\} \/>/.test(page) && !/TvDiashow/.test(page));
check("Startseite bleibt Server-Komponente mit allen Daten", !/"use client"/.test(page) && /ladeWochenzielFortschritt/.test(page) && /spieleabendHeute/.test(page) && /ladeSerie/.test(page));
check("CSS: feste Fläche über der Startseite, kein Klickfang, ruhiges Ausblenden", /\.w6auf\s*\{[^}]*position:\s*fixed/.test(css) && /\.w6auf\s*\{[^}]*inset:\s*0/.test(css) && /pointer-events:\s*none/.test(css) && /transition-property:\s*opacity/.test(css) && /prefers-reduced-motion: reduce/.test(css));
check("Palette und Designregeln", /#0b0d10/.test(css) && /#c9a227/.test(css) && /#f2efe9/.test(css) && /#9aa3ad/.test(css) && !/#e8c34a/.test(css) && !/:has\(/.test(css) && !/color-mix\(/.test(css) && !/subgrid/.test(css) && !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(comp + page));

const result = spawnSync("npx", ["vitest", "run", "lib/start/auftritt.test.ts"], { cwd: ROOT, encoding: "utf8", env: { ...process.env, CI: "1" } });
const ausgabe = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.replace(/\u001b\[[0-9;]*m/g, "");
const treffer = ausgabe.match(/Tests\s+(\d+) passed/);
check("Vitest Auftritt grün", result.status === 0, treffer ? `${treffer[1]} Tests bestanden` : "Vitest rot");

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  if (result.status !== 0) console.error(ausgabe.split("\n").slice(-20).join("\n"));
  process.exit(1);
}
console.log("\nW6 P7: alle Prüfungen bestanden.");
