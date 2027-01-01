#!/usr/bin/env node
/**
 * Welle W5 – Paket P3: Spieleabend mit festem Wochentag. TV-Ansage und
 * Handy-Start nennen „Spieleabend heute", die Abend-Erinnerung nimmt den
 * Hinweis mit, die Verwaltung setzt den Wochentag.
 * Aufruf: node scripts/w5-p3-check.mjs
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

const lib = ohneKommentare(read("lib/haushalt/spieleabend.ts"));
const ansage = ohneKommentare(read("lib/tv/tagesansage.ts"));
const diashow = ohneKommentare(read("lib/tv/diashow.ts"));
const evening = ohneKommentare(read("lib/push/evening.ts"));
const eveningSend = ohneKommentare(read("lib/push/eveningSend.ts"));
const actions = ohneKommentare(read("lib/settings/actions.ts"));
const page = ohneKommentare(read("app/(shell)/einstellungen/page.tsx"));
const start = ohneKommentare(read("app/page.tsx"));
const handy = ohneKommentare(read("components/start/HandyStart.tsx"));
const handyCss = ohneKommentare(read("components/start/handy-start.css"));

check("Wochentag als Setting: lesen, schreiben, Standard", /SPIELEABEND_SETTING_KEY = "spieleabendTag"/.test(lib) && /prisma\.setting\.findUnique/.test(lib) && /prisma\.setting\.upsert/.test(lib) && /SPIELEABEND_STANDARD/.test(lib));
check("Prüfung der Eingabe: nur 0–6, eindeutig, leer = kein Spieleabend", /export function parseSpieleabendTage/.test(lib) && /value < 0 \|\| value > 6/.test(lib) && /seen\.add/.test(lib) && /return \[\.\.\.seen\]\.sort/.test(lib));
check("Regel: Spieleabend heute aus TagKey und Wochentagen", /export function spieleabendHeute\(dayKey: DayKey/.test(lib) && /tage\.includes\(weekdayIndex\(dayKey\)\)/.test(lib));
check("TV-Ansage nutzt den eingestellten Wochentag", /export function istSpielabendTag/.test(ansage) && /istSpielabendTag\(weekdayIndex\(dayKey\), spieleabendTage\)/.test(diashow) && /ladeSpieleabendTage\(\)/.test(diashow));
check("Handy erinnert: ruhige Zeile Spieleabend heute am Start", /spieleabendHeute\(dayKey, \(await ladeSpieleabendTage\(\)\)/.test(start) && /spieleabend=\{spieleabend\}/.test(start) && /data-hstart-spieleabend/.test(handy) && /Spieleabend heute/.test(handy));
check("Handy-Zeile: Schrift ≥ 16 px, Messing", /\.hstart__spieleabend\s*\{[^}]*font-size:\s*16px/.test(handyCss) && /\.hstart__spieleabend\s*\{[^}]*color:\s*#c9a227/.test(handyCss));
check("Abend-Erinnerung nimmt den Hinweis an Spieleabend-Tagen mit", /export const SPIELEABEND_HINWEIS = "Spieleabend heute\."/.test(evening) && /spieleabend \? `\$\{text\} \$\{SPIELEABEND_HINWEIS\}` : text/.test(evening) && /spieleabendHeute\(dayKey, \(await ladeSpieleabendTage\(\)\.catch\(\(\) => null\)\) \?\? \[\]\)/.test(eveningSend) && /eveningDraft\(rows, dayKey, spieleabend\)/.test(eveningSend));
check("Verwaltung: Admin setzt den Wochentag (Auswahl im Einstellungsformular)", /setzeSpieleabendTage\(parseSpieleabendTage\(String\(formData\.get\("spieleabend"\)/.test(actions) && /name="spieleabend"/.test(page) && /data-settings-spieleabend/.test(page) && /SPIELEABEND_AUSWAHL\.map/.test(page));
check("Handle: Auswahl auch für Rechner-Start", /data-dstart-spieleabend/.test(read("components/start/DesktopStart.tsx")));
check("Designregeln: Palette, keine Emojis, keine verbotenen CSS-Funktionen", /#c9a227/.test(handyCss) && !/:has\(/.test(handyCss) && !/color-mix\(/.test(handyCss) && !/subgrid/.test(handyCss) && !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(handy + lib + evening));

const result = spawnSync("npx", ["vitest", "run", "lib/haushalt/spieleabend.test.ts", "lib/tv/tagesansage.test.ts", "lib/push/evening.test.ts", "lib/push/eveningSend.test.ts"], { cwd: ROOT, encoding: "utf8", env: { ...process.env, CI: "1" } });
const ausgabe = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.replace(/\u001b\[[0-9;]*m/g, "");
const treffer = ausgabe.match(/Tests\s+(\d+) passed/);
check("Vitest Spieleabend, Ansage und Abendversand grün", result.status === 0, treffer ? `${treffer[1]} Tests bestanden` : "Vitest rot");

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  if (result.status !== 0) console.error(ausgabe.split("\n").slice(-25).join("\n"));
  process.exit(1);
}
console.log("\nW5 P3: alle Prüfungen bestanden.");
