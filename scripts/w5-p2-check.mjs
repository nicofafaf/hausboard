#!/usr/bin/env node
/**
 * Welle W5 – Paket P2: Eigene Activity-Begriffe der Familie (DB mit Ersteller,
 * nur Admin löscht, Prüfung auf Länge und Dopplungen, eigene Wörter im Deck).
 * Aufruf: node scripts/w5-p2-check.mjs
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
const migration = read("prisma/migrations/20270102000000_activity_eigene_begriffe/migration.sql");
const lib = ohneKommentare(read("lib/activity/eigene.ts"));
const actions = ohneKommentare(read("lib/activity/eigeneActions.ts"));
const comp = ohneKommentare(read("components/activity/ActivityEigeneBegriffe.tsx"));
const css = ohneKommentare(read("components/activity/activity-begriffe.css"));
const page = ohneKommentare(read("app/(shell)/activity-begriffe/page.tsx"));
const runtime = ohneKommentare(read("lib/activity/runtime.ts"));
const adminRoute = ohneKommentare(read("app/api/activity/[code]/admin/route.ts"));
const lobbyRoute = ohneKommentare(read("app/api/lobby/control/route.ts"));
const nav = read("lib/shell/nav.ts");

check("DB-Modell mit Ersteller und Migration", /model ActivityEigenerBegriff \{/.test(schema) && /createdById String/.test(schema) && /createdBy\s+Person\s+@relation/.test(schema) && /CREATE TABLE "ActivityEigenerBegriff"/.test(migration) && /FOREIGN KEY \("createdById"\) REFERENCES "Person"/.test(migration));
check("Regeln: Länge 2–40, Zeichen, keine Emojis", /EIGEN_MIN_LAENGE = 2/.test(lib) && /EIGEN_MAX_LAENGE = 40/.test(lib) && /const ERLAUBT = \/\^\[\\p\{L\}\\p\{N\}\]/.test(lib) && /code: "zu_kurz"/.test(lib) && /code: "zu_lang"/.test(lib) && /code: "zeichen"/.test(lib));
check("Dopplungsprüfung gegen Bibliothek und eigene Begriffe", /code: "dopplung"/.test(lib) && /standardBibliothek\(\)/.test(lib) && /for \(const eintrag of vorhandeneEigene\) bekannt\.add\(normalizeTerm\(eintrag\)\)/.test(lib) && /ACTIVITY_TERMS/.test(lib) && /BEGRIFFE/.test(lib));
check("Eigene Wörter werden Teil des Decks (Präfix eigen:, Kategorien reihum)", /id: `eigen:\$\{eintrag\.id\}`/.test(lib) && /kategoriereihum/.test(lib) && /export function mischeEigeneBegriffe/.test(lib) && /export function eigeneAlsActivityTerms/.test(lib));
check("Hinzufügen: Familie/Admin, speichert mit Ersteller, prüft serverseitig", /addEigenerBegriffAction/.test(actions) && /darfEintragen\(viewer\.role\)/.test(actions) && /rolle === "ADMIN" \|\| rolle === "FAMILY"/.test(actions) && /prisma\.activityEigenerBegriff\.create/.test(actions) && /createdById: viewer\.personId/.test(actions) && /pruefeEigenenBegriff\(/.test(actions));
check("Löschen nur Admin", /deleteEigenerBegriffAction/.test(actions) && /viewer\.role !== "ADMIN"\) return;/.test(actions) && /deleteMany/.test(actions));
check("Seite geschützt und im Mehr-Menü verlinkt", /requirePerson\(\)/.test(page) && /viewer\.role !== "ADMIN" && viewer\.role !== "FAMILY"\) forbidden\(\)/.test(page) && /href: "\/activity-begriffe"/.test(nav));
check("Handy-Oberfläche: Eingabe, Hinzufügen, Liste mit Ersteller, Löschen nur Admin", /data-actb-input/.test(comp) && /data-actb-add/.test(comp) && /von \{eintrag\.createdByName\}/.test(comp) && /istAdmin \?/.test(comp) && /data-actb-delete/.test(comp) && /useActionState/.test(comp));
check("Eigene Begriffe kommen beim Start und bei „Nochmal“ in die Partie", /setEigeneActivityTerms/.test(runtime) && /aktiveTerms\(terms\)/.test(runtime) && /setEigeneActivityTerms\(eigene\)/.test(adminRoute) && /startActivityRoom\(code, actor, false, eigene\)/.test(adminRoute) && /setEigeneActivityTerms\(await ladeEigeneActivityTerms\(\)\)/.test(lobbyRoute));
check("Designregeln: Palette, Schrift 16 px, Ziele 44 px, keine verbotenen CSS-Funktionen, keine Emojis", /font-size: 16px/.test(css) && /min-height: 44px/.test(css) && /#0b0d10/.test(css) && /#c9a227/.test(css) && /#f2efe9/.test(css) && /#9aa3ad/.test(css) && !/:has\(/.test(css) && !/color-mix\(/.test(css) && !/subgrid/.test(css) && !/#e8c34a/.test(css) && !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(comp + page));

const result = spawnSync("npx", ["vitest", "run", "lib/activity/eigene.test.ts"], { cwd: ROOT, encoding: "utf8", env: { ...process.env, CI: "1" } });
const ausgabe = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.replace(/\u001b\[[0-9;]*m/g, "");
const treffer = ausgabe.match(/Tests\s+(\d+) passed/);
check("Vitest eigene Begriffe grün", result.status === 0, treffer ? `${treffer[1]} Tests bestanden` : "Vitest rot");

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  if (result.status !== 0) console.error(ausgabe.split("\n").slice(-20).join("\n"));
  process.exit(1);
}
console.log("\nW5 P2: alle Prüfungen bestanden.");
