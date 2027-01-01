#!/usr/bin/env node
/**
 * Welle W5 – Paket P7: Tausch zu zweit. Beide bestätigen am Handy, erst dann
 * wandern Zuständigkeit und Punkte; Chronik-Eintrag (Hausnotiz TAUSCH).
 * Aufruf: node scripts/w5-p7-check.mjs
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

const lib = ohneKommentare(read("lib/haushalt/tausch.ts"));
const actions = ohneKommentare(read("lib/haushalt/tauschActions.ts"));
const daten = ohneKommentare(read("lib/haushalt/tauschDaten.ts"));
const ui = ohneKommentare(read("components/haushalt/TauschAnfrage.tsx"));
const form = ohneKommentare(read("components/haushalt/TradeForm.tsx"));
const css = ohneKommentare(read("components/haushalt/tausch.css"));
const schema = read("prisma/schema.prisma");
const migration = read("prisma/migrations/20270102103000_task_tausch/migration.sql");
const meine = ohneKommentare(read("app/(shell)/meine/page.tsx"));
const bestaetigen = ohneKommentare(read("app/(shell)/bestaetigen/page.tsx"));
const chronik = ohneKommentare(read("app/chronik/page.tsx"));

check("Regeln: zwei Bestätigungen, doppelte zählt nicht, Fremde abgelehnt", /export function tauschBestaetigen/.test(lib) && /schon_bestaetigt/.test(lib) && /"fremd"/.test(lib) && /abgeschlossen: hatZeit/.test(lib));
check("Regeln: Zuständigkeit und Punkte wandern mit", /export function neuerZustaendiger/.test(lib) && /export function punkteMitZustaendigkeit/.test(lib) && /export function tauschChronikText/.test(lib) && /von \$\{vonName\} an \$\{anName\}/.test(lib));
check("DB: TaskHandover trägt beide Bestätigungszeiten in Schema und Migration", /fromConfirmedAt DateTime\?/.test(schema) && /toConfirmedAt\s+DateTime\?/.test(schema) && /ADD COLUMN "fromConfirmedAt"/.test(migration) && /ADD COLUMN "toConfirmedAt"/.test(migration));
check("Aktion: Anfragen nur durch die zuständige Person, Ablehnen alter offener Anfragen", /export async function tauschAnfragenAction/.test(actions) && /task\.assigneeId !== viewer\.personId/.test(actions) && /status: "DECLINED", resolvedAt: new Date\(\)/.test(actions));
check("Aktion: Bestätigen setzt Zeitstempel, erst zweite Bestätigung wechselt Zustand", /export async function tauschBestaetigenAction/.test(actions) && /fromConfirmedAt:/.test(actions) && /toConfirmedAt:/.test(actions) && /if \(!abgeschlossen\)/.test(actions) && /setTaskAssignee\(anfrage\.taskId, newId\)/.test(actions) && /resolveHandover\(handoverId, "ACCEPTED"\)/.test(actions));
check("Chronik-Eintrag beim Abschluss (Hausnotiz TAUSCH) und in der Hauschronik sichtbar", /kind: "TAUSCH"/.test(actions) && /ladeTauschChronik/.test(daten) && /kind: "TAUSCH"/.test(daten) && /data-chronik-tausch/.test(chronik) && /ladeTauschChronik\(5\)/.test(chronik));
check("Handy-Anzeige: eigene und fremde Bestätigung, Bestätigen/Ablehnen", /data-tausch-row/.test(ui) && /data-tausch-status/.test(ui) && /tauschBestaetigenAction/.test(ui) && /tauschAblehnenAction/.test(ui) && /!anfrage\.ichHabeBestaetigt/.test(ui));
check("Auftrag über die Aufgabenkarte nutzt den neuen Tauschweg", /tauschAnfragenAction/.test(form) && /Tauschen/.test(form) && /TradeForm/.test(read("components/TaskCard.tsx")));
check("Eingebunden in /meine und /bestaetigen", /<TauschAnfrage/.test(meine) && /ladeOffeneTausche\(viewer\.personId\)/.test(meine) && /<TauschAnfrage/.test(bestaetigen) && /ladeOffeneTausche\(viewer\.personId\)/.test(bestaetigen));
check("Handy-Maße und Palette in den Tausch-Regeln (≥ 16 px, Ziele ≥ 44 px, keine verbotenen CSS-Funktionen)", /\.tausch-row__stand\s*\{[^}]*font-size:\s*16px/.test(css) && /min-height:\s*44px/.test(css) && !/:has\(/.test(css + ui) && !/color-mix\(/.test(css + ui) && !/subgrid/.test(css + ui) && !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(ui + form));

const result = spawnSync("npx", ["vitest", "run", "lib/haushalt/tausch.test.ts"], { cwd: ROOT, encoding: "utf8", env: { ...process.env, CI: "1" } });
const ausgabe = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.replace(/\u001b\[[0-9;]*m/g, "");
const treffer = ausgabe.match(/Tests\s+(\d+) passed/);
check("Vitest Tausch grün", result.status === 0, treffer ? `${treffer[1]} Tests bestanden` : "Vitest rot");

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  if (result.status !== 0) console.error(ausgabe.split("\n").slice(-20).join("\n"));
  process.exit(1);
}
console.log("\nW5 P7: alle Prüfungen bestanden.");
