#!/usr/bin/env node
/**
 * Welle W5 – Paket P5: Erinnerung 18 Uhr (Push am Handy für offene Aufgaben
 * des Tages, je Person abschaltbar, ein Eintrag pro Tag).
 * Aufruf: node scripts/w5-p5-check.mjs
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

const lib = ohneKommentare(read("lib/haushalt/erinnerung18.ts"));
const send = ohneKommentare(read("lib/push/erinnerung18Send.ts"));
const sched = ohneKommentare(read("lib/push/scheduler.ts"));
const prefs = ohneKommentare(read("lib/push/prefs.ts"));
const actions = ohneKommentare(read("lib/push/actions.ts"));
const repo = ohneKommentare(read("lib/repo.ts"));
const texte = ohneKommentare(read("lib/i18n/texte.ts"));
const form = ohneKommentare(read("components/settings/PushTriggerForm.tsx"));
const schema = read("prisma/schema.prisma");
const migration = read("prisma/migrations/20270102100000_push_erinnerung18/migration.sql");

check("Uhrzeit 18:00 und Zeitfenster als reine Regel", /ERINNERUNG_STUNDE = 18/.test(lib) && /ERINNERUNG_MINUTE = ERINNERUNG_STUNDE \* 60/.test(lib) && /export function istErinnerungZeit/.test(lib));
check("Je Person abschaltbar, ohne Eintrag an", /export function erinnerungErlaubt/.test(lib) && /pref\?\.erinnerung18 !== false/.test(lib));
check("Ein Eintrag pro Person und Tag: Schlüssel, Fälligkeit, PushRun", /export function erinnerungSchluessel/.test(lib) && /erinnerung18:\$\{dayKey\}:\$\{personId\}/.test(lib) && /export function erinnerungFaellig/.test(lib) && /ERINNERUNG18_RUN_KIND = "erinnerung18"/.test(send) && /pushRun\s*\.create\(\{ data: \{ dayKey, kind: ERINNERUNG18_RUN_KIND, personId \} \}\)/.test(send.replace(/\n/g, " ")));
check("Versand nur für eigene offene Aufgaben, ohne Urlaub/Abwesenheit und ohne Abgeschaltete", /openEveningRows\(buildMyTasks\(snapshot, personId, dayKey\)\.today\)/.test(send) && /erinnerungErlaubt\(prefsById\.get\(personId\)\)/.test(send) && /isPausedOn\(personId, snapshot\.pauses, dayKey\)/.test(send));
check("Kurzer Text ohne Emojis", /Noch \$\{zahl\} offen:/.test(lib) && !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(lib + send));
check("Scheduler ruft den 18-Uhr-Versand auf", /deliverErinnerung18Push/.test(sched) && /void deliverErinnerung18Push\(\)\.catch/.test(sched));
check("Einstellung in DB: Spalte, Migration, Vorlesen und Speichern", /erinnerung18 Boolean @default\(true\)/.test(schema) && /ALTER TABLE "PushPref" ADD COLUMN "erinnerung18" BOOLEAN NOT NULL DEFAULT true/.test(migration) && /erinnerung18: row\?\.erinnerung18 \?\? true/.test(repo) && /erinnerung18: prefs\.erinnerung18 !== false/.test(repo));
check("Schalter im Handy-Formular, nur eigene Person", /name="erinnerung18"/.test(form) && (/Erinnerung 18 Uhr/.test(form) || /push\.erinnerung18/.test(form)) && /Erinnerung 18 Uhr/.test(texte) && /data-push-erinnerung18/.test(form) && /savePushTriggersAction/.test(actions) && /formData\.has\("erinnerung18"\)/.test(actions));

const result = spawnSync(
  "npx",
  ["vitest", "run", "lib/haushalt/erinnerung18.test.ts", "lib/push/evening.test.ts", "lib/push/eveningSend.test.ts"],
  { cwd: ROOT, encoding: "utf8", env: { ...process.env, CI: "1" } },
);
const ausgabe = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.replace(/\u001b\[[0-9;]*m/g, "");
const treffer = ausgabe.match(/Tests\s+(\d+) passed/);
check("Vitest Erinnerung 18 Uhr und Abendversand grün", result.status === 0, treffer ? `${treffer[1]} Tests bestanden` : "Vitest rot");

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  if (result.status !== 0) console.error(ausgabe.split("\n").slice(-25).join("\n"));
  process.exit(1);
}
console.log("\nW5 P5: alle Prüfungen bestanden.");
