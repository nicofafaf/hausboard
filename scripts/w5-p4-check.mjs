#!/usr/bin/env node
/**
 * Welle W5 – Paket P4: Wiederkehrende Aufgaben. Täglich, wöchentlich,
 * monatlich und „alle X Tage“; beim Abhaken entsteht das nächste Vorkommen
 * mit richtigem Datum, ohne Doppel-Einträge.
 * Prüft statisch die Umsetzung und führt die Regeltests aus.
 * Aufruf: node scripts/w5-p4-check.mjs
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

const rhythm = ohneKommentare(read("lib/rhythm.ts"));
const taskInput = ohneKommentare(read("lib/haushalt/taskInput.ts"));
const repo = ohneKommentare(read("lib/repo.ts"));
const manager = ohneKommentare(read("components/admin/TaskManager.tsx"));
const verwalten = ohneKommentare(read("app/(shell)/verwalten/page.tsx"));
const schema = read("prisma/schema.prisma");
const migration = read("prisma/migrations/20270102090000_task_every_days/migration.sql");

check("Rhythmus-Typen monatlich und alle X Tage", /"monthly"/.test(rhythm) && /"every_x_days"/.test(rhythm) && /everyDays\?: number \| null/.test(rhythm));
check("Intervall geprüft: ganze Zahl 2 bis 60", /EVERY_X_DAYS_MIN = 2/.test(rhythm) && /EVERY_X_DAYS_MAX = 60/.test(rhythm) && /export function normalizeEveryDays/.test(rhythm) && /!Number\.isInteger\(number\)/.test(rhythm));
check("Label und Fälligkeit: täglich, monatlich, alle X Tage", /case "monthly":\s+return "Monatlich"/.test(rhythm) && /`Alle \$\{everyDaysOf\(spec\)\} Tage`/.test(rhythm) && /case "monthly": \{/.test(rhythm) && /return intervalResult\(base, everyDaysOf\(spec\), daysSince\)/.test(rhythm));
check("Vorkommen ohne Doppelung: Tag bei alle X Tage, Monat bei monatlich, Unique-Upsert", /case "monthly":\s+return monthKeyOf\(dayKey\)/.test(rhythm) && /case "every_x_days":\s+return dayKey/.test(rhythm) && /@@unique\(\[taskId, occurrenceKey\]\)/.test(schema) && /prisma\.taskCompletion\.upsert/.test(repo));
check("Nächstes Datum nach dem Abhaken (nextDueOn)", /export function nextDueOn/.test(rhythm) && /return addMonths\(completedOn, 1\)/.test(rhythm) && /return addDays\(completedOn, everyDaysOf\(spec\)\)/.test(rhythm) && /function addMonths/.test(rhythm));
check("Datenbank: Spalte everyDays mit Migration", /everyDays\s+Int\?/.test(schema) && /ALTER TABLE "Task" ADD COLUMN "everyDays" INTEGER/.test(migration));
check("Persistenz: rhythmColumns und toRhythmSpec tragen everyDays", /everyDays: normalizeEveryDays\(row\.everyDays \?\? null\)/.test(repo) && /everyDays: spec\.type === "every_x_days" \? \(normalizeEveryDays\(spec\.everyDays\) \?\? 3\) : null/.test(repo));
check("Formular: Optionen täglich, wöchentlich, monatlich, Alle X Tage", /\{ value: "daily", label: "Täglich" \}/.test(taskInput) && /\{ value: "weekly", label: "Wöchentlich" \}/.test(taskInput) && /\{ value: "monthly", label: "Monatlich" \}/.test(taskInput) && /\{ value: "every_x_days", label: "Alle X Tage" \}/.test(taskInput));
check("Formularprüfung: every_x_days nur mit gültiger Zahl", /rhythmType === "every_x_days"/.test(taskInput) && /normalizeEveryDays\(values\.everyDays\)/.test(taskInput) && /rhythm = \{ type: "every_x_days", everyDays \}/.test(taskInput));
check("Oberfläche: Zahleneingabe 2–60 beim Anlegen und Bearbeiten", /id="task-every-days"/.test(manager) && /type="number"/.test(manager) && /min=\{2\}/.test(manager) && /max=\{60\}/.test(manager) && /everyDays: task\.rhythm\.everyDays \?\? null/.test(verwalten) && /task\.rhythmType === "every_x_days" && task\.everyDays/.test(manager));
check("Designregeln: keine verbotenen CSS-Funktionen in den neuen Formularzeilen", !/:has\(/.test(manager) && !/color-mix\(/.test(manager) && !/subgrid/.test(manager));

const result = spawnSync(
  "npx",
  ["vitest", "run", "lib/rhythm.w5.test.ts", "lib/rhythm.test.ts", "lib/rhythm-once.test.ts", "lib/haushalt/taskInput.test.ts"],
  { cwd: ROOT, encoding: "utf8", env: { ...process.env, CI: "1" } },
);
const ausgabe = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.replace(/\u001b\[[0-9;]*m/g, "");
const treffer = ausgabe.match(/Tests\s+(\d+) passed/);
check("Vitest Rhythmus und Aufgabenformular grün", result.status === 0, treffer ? `${treffer[1]} Tests bestanden` : "Vitest rot");

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  if (result.status !== 0) console.error(ausgabe.split("\n").slice(-20).join("\n"));
  process.exit(1);
}
console.log("\nW5 P4: alle Prüfungen bestanden.");
