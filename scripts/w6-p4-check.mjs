#!/usr/bin/env node
/**
 * Welle W6 – Paket P4: Wochenziel-Rückblick. Leiser Sonntagsmoment mit
 * erreichten Zielen je Person, Fortschritt in der Wochenrückblick-Seite.
 * Aufruf: node scripts/w6-p4-check.mjs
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

const lib = ohneKommentare(read("lib/haushalt/wochenzielRueckblick.ts"));
const block = ohneKommentare(read("components/haushalt/WochenzielRueckblick.tsx"));
const moment = ohneKommentare(read("components/haushalt/SonntagWochenzielMoment.tsx"));
const css = ohneKommentare(read("components/haushalt/wochenziel-rueckblick.css"));
const page = ohneKommentare(read("app/(shell)/wochenrueckblick/page.tsx"));

check("Zeilen je Person mit Ziel, Fortschritt und Zustand", /export function wochenzielZeilen/.test(lib) && /fortschritt\(person\.done, ziel\)/.test(lib) && /ziel <= 0\) continue/.test(lib) && /erreicht,/.test(lib));
check("Ruhiger Satz zu erreichten Zielen", /export function wochenzielSatz/.test(lib) && /Alle haben ihr Wochenziel erreicht\./.test(lib) && /hat das Wochenziel erreicht\./.test(lib) && /niemand das Wochenziel erreicht/.test(lib));
check("Sonntagsmoment nur sonntags ab 17 Uhr, einmal je Woche", /WOCHENZIEL_MOMENT_AB_STUNDE = 17/.test(lib) && /weekdayIndex\(dayKey\) === 6/.test(lib) && /stunde >= WOCHENZIEL_MOMENT_AB_STUNDE/.test(lib) && /momentSchluessel/.test(lib));
check("Wochenrückblick lädt Ziele und zeigt den Block", /ladeWochenzielRueckblick/.test(page) && /<WochenzielRueckblick/.test(page) && /<SonntagWochenzielMoment/.test(page) && /wochenziel\.zeilen/.test(page));
check("Handle mit reduzierter Bewegung ohne Einblendung, Knopf ≥ 44 px, Escape schließt", /prefers-reduced-motion: reduce/.test(css) && /prefers-reduced-motion: no-preference/.test(css) && /\.wzmom__knopf\s*\{[^}]*min-height:\s*44px/.test(css) && /event\.key === "Escape"/.test(moment) && /data-wochenziel-moment-close/.test(moment));
check("Balken als Fortschritt mit aria, Messing nur für erreicht", /role="progressbar"/.test(block) && /aria-valuenow=\{zeile\.prozent\}/.test(block) && /data-wochenziel-rueckblick/.test(block) && /data-wochenziel-person=\{zeile\.id\}/.test(block) && /\.wzrueck__fuell\.is-erreicht\s*\{[^}]*background:\s*#c9a227/.test(css));
check("Text ab 16 px am Handy", !/\.wz[^{]*\{[^}]*font-size:\s*(1[0-5]|[0-9])px/.test(css) && /font-size:\s*16px/.test(css) && /font-size:\s*24px/.test(css));
check("Palette und Designregeln", /#0b0d10/.test(css) && /#c9a227/.test(css) && /#f2efe9/.test(css) && /#9aa3ad/.test(css) && !/#e8c34a/.test(css) && !/:has\(/.test(css) && !/color-mix\(/.test(css) && !/subgrid/.test(css) && !/:has\(/.test(block + moment) && !/color-mix\(/.test(block + moment) && !/subgrid/.test(block + moment) && !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(block + moment + page));
check("Kein Neon und kein Blau (keine blauen Farbwerte)", !/#[0-9a-f]{0,4}[0-9a-f]{2}[c-f]{2}[fF]{2}\b/.test(css) && !/rgba?\(\s*\d+\s*,\s*\d+\s*,\s*2[0-5]\d/.test(css));

const result = spawnSync("npx", ["vitest", "run", "lib/haushalt/wochenzielRueckblick.test.ts"], { cwd: ROOT, encoding: "utf8", env: { ...process.env, CI: "1" } });
const ausgabe = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.replace(/\u001b\[[0-9;]*m/g, "");
const treffer = ausgabe.match(/Tests\s+(\d+) passed/);
check("Vitest Wochenziel-Rückblick grün", result.status === 0, treffer ? `${treffer[1]} Tests bestanden` : "Vitest rot");

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  if (result.status !== 0) console.error(ausgabe.split("\n").slice(-20).join("\n"));
  process.exit(1);
}
console.log("\nW6 P4: alle Prüfungen bestanden.");
