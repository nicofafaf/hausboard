#!/usr/bin/env node
/**
 * Welle W5 – Paket P8: Urlaub/Abwesenheit je Person. Keine Erinnerungen und
 * keine überfälligen Aufgaben im Zeitraum, ruhige TV-Zeile „im Urlaub".
 * Aufruf: node scripts/w5-p8-check.mjs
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

const lib = ohneKommentare(read("lib/haushalt/urlaub.ts"));
const board = ohneKommentare(read("lib/haushalt/board.ts"));
const scheduler = ohneKommentare(read("lib/push/scheduler.ts"));
const diashowLib = ohneKommentare(read("lib/tv/diashow.ts"));
const diashow = ohneKommentare(read("components/tv/TvDiashow.tsx"));
const css = ohneKommentare(read("components/tv/tv-diashow.css"));
const form = ohneKommentare(read("components/haushalt/UrlaubForm.tsx"));
const formCss = ohneKommentare(read("components/haushalt/urlaub-form.css"));
const page = ohneKommentare(read("app/(shell)/personen/page.tsx"));
const actions = ohneKommentare(read("lib/haushalt/actions.ts"));

check("Urlaub-Regeln: Zeitfenster, abwesend am Tag, Erinnerung erlaubt", /export function zeitfensterAktiv/.test(lib) && /export function imUrlaub/.test(lib) && /export function erinnerungErlaubt/.test(lib) && /export function urlaubZeilen/.test(lib));
check("Ruhige TV-Zeile „im Urlaub“", /VACATION: "im Urlaub"/.test(lib) && /label: URLAUB_GRUND_LABEL\[kind\]/.test(lib));
check("Überfälliges wird während Abwesenheit unterdrückt", /isPausedOn\(assignee\.id, snapshot\.pauses, snapshot\.dayKey\)/.test(board) && /overdue:\s*\n?\s*voluntary \|\| released/.test(board));
check("Keine Erinnerungen für Abwesende (Push-Scheduler)", /isPausedOn\(personId, snapshot\.pauses, dayKey\)\) continue;/.test(scheduler) && /import \{ isPausedOn \}/.test(scheduler));
check("TV-Daten enthalten die Urlaubs-Zeile", /urlaub: UrlaubZeile\[\]/.test(diashowLib) && /urlaubZeilen\(pauses, residents\(people\), dayKey\)/.test(diashowLib) && /urlaub,/.test(diashowLib));
check("TV zeigt „Name · im Urlaub“ ruhig mit 28 px", /data-tvh-urlaub/.test(diashow) && /\{person\.name\} · \{(?:s\()?person\.label\)?\}/.test(diashow) && /\.tvd__urlaub-zeile\s*\{[^}]*font-size:\s*28px/.test(css) && /\.tvd__urlaub-zeile\s*\{[^}]*color:\s*#9aa3ad/.test(css));
check("Zeitraum je Person setzbar (Formular, bestehende Aktion, nur Admin/Familie)", /action=\{setAbsenceAction\}/.test(form) && /action=\{endAbsenceAction\}/.test(form) && /name="from"/.test(form) && /name="to"/.test(form) && /viewer\.role !== "ADMIN" && viewer\.personId !== personId/.test(actions));
check("Formular in der Verwaltung eingebunden", /<UrlaubForm/.test(page) && /prisma\.personPause\.findMany/.test(page));
check("Handy: Schrift ≥ 16 px, Ziele ≥ 44 px", /\.urlaubform__input\s*\{[^}]*min-height:\s*44px/.test(formCss) && /\.urlaubform__input\s*\{[^}]*font-size:\s*16px/.test(formCss) && /\.urlaubform__zeile\s*\{[^}]*min-height:\s*44px/.test(formCss));
check("Palette und Designregeln", /#0b0d10/.test(formCss) && /#c9a227/.test(formCss) && /#f2efe9/.test(formCss) && /#9aa3ad/.test(formCss) && !/:has\(/.test(formCss + css) && !/color-mix\(/.test(formCss + css) && !/subgrid/.test(formCss + css) && !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(form + diashow));

const result = spawnSync("npx", ["vitest", "run", "lib/haushalt/urlaub.test.ts"], { cwd: ROOT, encoding: "utf8", env: { ...process.env, CI: "1" } });
const ausgabe = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.replace(/\u001b\[[0-9;]*m/g, "");
const treffer = ausgabe.match(/Tests\s+(\d+) passed/);
check("Vitest Urlaub grün", result.status === 0, treffer ? `${treffer[1]} Tests bestanden` : "Vitest rot");

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  if (result.status !== 0) console.error(ausgabe.split("\n").slice(-20).join("\n"));
  process.exit(1);
}
console.log("\nW5 P8: alle Prüfungen bestanden.");
