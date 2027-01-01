#!/usr/bin/env node
/**
 * Welle W6 – Paket P11: Ausgaben. Kosten je Aufgabe oder Einkauf erfassen,
 * Summe je Monat, ruhige Zahlenblöcke, keine Neon-Diagramme.
 * Aufruf: node scripts/w6-p11-check.mjs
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

const schema = read("prisma/schema.prisma");
const migration = read("prisma/migrations/20270103000000_ausgaben/migration.sql");
const lib = ohneKommentare(read("lib/haushalt/ausgaben.ts"));
const actions = ohneKommentare(read("lib/haushalt/ausgabenActions.ts"));
const comp = ohneKommentare(read("components/haushalt/AusgabenBetrag.tsx"));
const css = ohneKommentare(read("components/haushalt/ausgaben-betrag.css") + "\n" + read("app/(shell)/ausgaben/ausgaben.css"));
const page = ohneKommentare(read("app/(shell)/ausgaben/page.tsx"));
const taskManager = ohneKommentare(read("components/admin/TaskManager.tsx"));
const einkauf = ohneKommentare(read("app/(shell)/einkauf/page.tsx"));
const nav = ohneKommentare(read("lib/shell/nav.ts"));

check("Schema: costCents an Task und ShoppingItem, additive Migration", /model Task \{[\s\S]*?costCents\s+Int\?/.test(schema) && /model ShoppingItem \{[\s\S]*?costCents\s+Int\?/.test(schema) && /ALTER TABLE "Task" ADD COLUMN "costCents" INTEGER/.test(migration) && /ALTER TABLE "ShoppingItem" ADD COLUMN "costCents" INTEGER/.test(migration));
check("Regeln: Euro lesen (deutsch/englisch, leer = löschen), Unsinn abgewiesen", /export function parseEuroBetrag/.test(lib) && /replace\(",", "\."\)/.test(lib) && /cents: null/.test(lib) && /AUSGABEN_MAX_CENT/.test(lib) && /Bitte einen Betrag/.test(lib));
check("Regeln: Monatsschlüssel, Monatslabel, Summen je Monat", /export function monatKey/.test(lib) && /export function monatLabel/.test(lib) && /export function summeJeMonat/.test(lib) && /export function summeFuerMonat/.test(lib) && /a\[0\] < b\[0\] \? 1 : -1/.test(lib));
check("Regeln: Aufgaben zählen im Monat der Erledigung, Einkauf im Monat des Abhakens", /taskCompletion\.findMany/.test(lib) && /status: \{ in: \["CONFIRMED", "AUTO"\] \}/.test(lib) && /monatKey\(row\.completedOn\)/.test(lib) && /monatVonDatum\(datum\)/.test(lib));
check("Server-Actions: Aufgabe und Einkauf, nur Haushalt, Betrag geprüft", /export async function setzeAufgabeKostenAction/.test(actions) && /export async function setzeEinkaufKostenAction/.test(actions) && (actions.match(/requireFamily\(\)/g) ?? []).length >= 2 && (actions.match(/parseEuroBetrag/g) ?? []).length >= 2);
check("Seite /ausgaben: ruhige Zahlenblöcke, Monatsliste, Einkauf- und Aufgabenliste", /export default async function AusgabenPage/.test(page) && /requireHouseholdPage\(\)/.test(page) && /data-ausgaben-zahlen/.test(page) && /formatEuroCents\(dieserMonat\.totalCents\)/.test(page) && /formatEuroCents\(vorigerMonat\.totalCents\)/.test(page) && /data-ausgaben-monateliste/.test(page) && /art="einkauf"/.test(page) && /art="aufgabe"/.test(page));
check("Handle: Betragsfeld mit 16 px, Ziel ≥ 44 px, Fokusring, Fehler in Gelb nur als Hinweis", /font-size: 16px/.test(css) && /min-height: 44px/.test(css) && /:focus-visible/.test(css) && /outline: 3px solid #c9a227/.test(css) && /role="alert"/.test(comp));
check("Erfassung in Verwalten (Kostenfeld beim Bearbeiten) und Einkauf", /task-cost/.test(taskManager) && /Kosten in Euro/.test(taskManager) && /setzeAufgabeKostenAction/.test(taskManager) && /AusgabenBetrag/.test(einkauf) && /data-einkauf-kosten/.test(einkauf));
check("Navigation und Ausgaben-Link vorhanden", /href: "\/ausgaben"/.test(nav) && /\/ausgaben/.test(page));
check("Keine Diagramme/Neon/Blau, Palette, kein :has()/color-mix()/subgrid", !/<canvas|<svg[^>]*chart/i.test(page + comp) && !/#00f|#0af|neon|glow/i.test(css) && /#c9a227/.test(css) && /#f2efe9/.test(css) && /#9aa3ad/.test(css) && !/:has\(/.test(css) && !/color-mix\(/.test(css) && !/subgrid/.test(css));
check("Keine Emojis in den neuen Texten", !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(page + comp + lib));

const result = spawnSync("npx", ["vitest", "run", "lib/haushalt/ausgaben.test.ts"], { cwd: ROOT, encoding: "utf8", env: { ...process.env, CI: "1" } });
const ausgabe = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.replace(/\u001b\[[0-9;]*m/g, "");
const treffer = ausgabe.match(/Tests\s+(\d+) passed/);
check("Vitest Ausgaben grün", result.status === 0, treffer ? `${treffer[1]} Tests bestanden` : "Vitest rot");

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  if (result.status !== 0) console.error(ausgabe.split("\n").slice(-20).join("\n"));
  process.exit(1);
}
console.log("\nW6 P11: alle Prüfungen bestanden.");
