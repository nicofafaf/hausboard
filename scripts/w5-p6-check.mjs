#!/usr/bin/env node
/**
 * Welle W5 – Paket P6: Wochenziel. Ziel je Person und Woche, ruhiger
 * Fortschrittsbalken am Handy (Start) und am TV (/tv/ziele), kein Neon, kein Blau.
 * Prüft statisch die Umsetzung und führt die Regeltests aus.
 * Aufruf: node scripts/w5-p6-check.mjs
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

const lib = ohneKommentare(read("lib/haushalt/wochenziel.ts"));
const actions = ohneKommentare(read("lib/haushalt/wochenzielActions.ts"));
const balken = ohneKommentare(read("components/haushalt/WochenzielBalken.tsx"));
const css = ohneKommentare(read("components/haushalt/wochenziel.css"));
const form = ohneKommentare(read("components/haushalt/WochenzielForm.tsx"));
const page = ohneKommentare(read("app/page.tsx"));
const handy = ohneKommentare(read("components/start/HandyStart.tsx"));
const tvComp = ohneKommentare(read("components/tv/TvWochenziele.tsx"));
const tvCss = ohneKommentare(read("components/tv/tv-wochenziele.css"));
const tvPage = ohneKommentare(read("app/tv/ziele/page.tsx"));
const personen = ohneKommentare(read("app/(shell)/personen/page.tsx"));

check("Ziel je Person als Setting (wochenziel:<personId>), 1–99 oder leer", /WOCHENZIEL_SETTING_PREFIX = "wochenziel:"/.test(lib) && /export function parseWochenziel/.test(lib) && /WOCHENZIEL_MAX = 99/.test(lib) && /serializeWochenziel/.test(lib));
check("Fortschritt gedeckelt 0–100 % mit ruhigem Text", /export function fortschritt/.test(lib) && /Math\.min\(100, Math\.round\(\(done \/ safeZiel\) \* 100\)\)/.test(lib) && /`\$\{done\} von \$\{safeZiel\}`/.test(lib));
check("Geschaffte Aufgaben je Person und ISO-Woche aus TaskCompletion", /startOfIsoWeek\(dayKey\)/.test(lib) && /prisma\.taskCompletion\.count/.test(lib) && /status: \{ in: \["CONFIRMED", "AUTO"\] \}/.test(lib));
check("Admin-Action setzt das Ziel (requireAdmin + revalidatePath)", /"use server"/.test(actions) && /await requireAdmin\(\)/.test(actions) && /setzeWochenziel\(/.test(actions) && /revalidatePath\("\/"\)/.test(actions));
check("Ruhiger Balken: Messing auf dunklem Track, aria progressbar, kein Neon", /role="progressbar"/.test(balken) && /width: `\$\{wert\.prozent\}%`/.test(balken) && /\.wziel__fill\s*\{[^}]*background:\s*#c9a227/.test(css) && /\.wziel__track\s*\{[^}]*background:\s*rgba\(154, 163, 173, 0\.18\)/.test(css));
check("Handy: Startseite lädt den Fortschritt und zeigt den Balken", /ladeWochenzielFortschritt\(viewer\.personId, dayKey\)/.test(page) && /wochenziel=\{wochenziel\}/.test(page) && /<WochenzielBalken ziel=\{wochenziel\.ziel\} geschafft=\{wochenziel\.geschafft\} \/>/.test(handy) && /data-hstart-wochenziel/.test(handy));
check("Handy: Schrift ≥ 16 px, Ziele ≥ 44 px", /\.wziel__text\s*\{[^}]*font-size:\s*16px/.test(css) && /\.wzielform__knopf\s*\{[^}]*min-height:\s*44px/.test(css) && /\.wzielform__eingabe\s*\{[^}]*min-height:\s*44px/.test(css));
check("TV: geschützte Seite /tv/ziele mit Balken je Person", /canSeeTv\(viewer\)/.test(tvPage) && /ladeWochenzielUebersicht\(people, dayKey\)/.test(tvPage) && /<TvWochenziele zeilen=\{zeilen\} \/>/.test(tvPage) && /data-tv-wochenziele/.test(tvComp) && /<WochenzielBalken ziel=\{zeile\.ziel\} geschafft=\{zeile\.geschafft\} name=\{zeile\.name\} gross \/>/.test(tvComp));
check("TV: Schrift ≥ 28 px, Ziele ≥ 56 px, kein Scrollen, Fokus sichtbar", /\.wziel--tv \.wziel__name,\s*\.wziel--tv \.wziel__text\s*\{[^}]*font-size:\s*28px/.test(css) && /\.tvwz__zurueck\s*\{[^}]*min-height:\s*56px/.test(tvCss) && /\.tvwz\s*\{[^}]*overflow:\s*hidden/.test(tvCss) && /\.tvwz__zurueck:focus/.test(tvCss) && /Escape/.test(tvComp));
check("Ziel-Formular für Admin in /personen", /WochenzielForm/.test(personen) && /ladeWochenziele\(/.test(personen) && /setzeWochenzielAction/.test(form) && /name="personId"/.test(form));
check("Palette und Designregeln", /#0b0d10/.test(tvCss) && /#c9a227/.test(tvCss) && /#f2efe9/.test(tvCss) && /#9aa3ad/.test(tvCss) && !/#e8c34a/.test(css + tvCss) && !/:has\(/.test(css + tvCss) && !/color-mix\(/.test(css + tvCss) && !/subgrid/.test(css + tvCss) && !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(balken + form + tvComp + handy));

const result = spawnSync("npx", ["vitest", "run", "lib/haushalt/wochenziel.test.ts"], {
  cwd: ROOT,
  encoding: "utf8",
  env: { ...process.env, CI: "1" },
});
const ausgabe = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.replace(/\u001b\[[0-9;]*m/g, "");
const treffer = ausgabe.match(/Tests\s+(\d+) passed/);
check("Vitest Wochenziel grün", result.status === 0, treffer ? `${treffer[1]} Tests bestanden` : "Vitest rot");

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  if (result.status !== 0) console.error(ausgabe.split("\n").slice(-20).join("\n"));
  process.exit(1);
}
console.log("\nW5 P6: alle Prüfungen bestanden.");
