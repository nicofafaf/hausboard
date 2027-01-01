#!/usr/bin/env node
/**
 * Welle W4 – Paket P4: „Wer ist zuhause“ – ruhige Zeile mit Figuren aus der
 * bestehenden Anwesenheit (frische Sitzungen), am TV und am Handy.
 * Aufruf: node scripts/w4-p4-check.mjs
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

const lib = ohneKommentare(read("lib/tv/zuhause.ts"));
const diashowLib = ohneKommentare(read("lib/tv/diashow.ts"));
const page = ohneKommentare(read("app/page.tsx"));
const handy = ohneKommentare(read("components/start/HandyStart.tsx"));
const desktop = ohneKommentare(read("components/start/DesktopStart.tsx"));
const handyCss = ohneKommentare(read("components/start/handy-start.css"));
const desktopCss = ohneKommentare(read("components/start/desktop-start.css"));
const diashow = ohneKommentare(read("components/tv/TvDiashow.tsx"));

check("Anwesenheit aus bestehenden Sitzungen (Session.lastUsedAt, Zeitfenster)", /prisma\.session\.findMany/.test(lib) && /role: \{ in: \["ADMIN", "FAMILY"\] \}/.test(lib) && /lastUsedAt: \{ gte:/.test(lib) && /ZUHAUSE_FENSTER_MS/.test(lib));
check("Figuren über W3 (figurAusPerson), keine neuen Erklärungstexte", /figurAusPerson\(person\)/.test(lib) && !/Wer ist zuhause\?|Erklärung/.test(lib));
check("TV nutzt die Anwesenheit für die Zuhause-Reihe", /ladeZuhause\(dayKey, Date\.now\(\), guestId\)/.test(diashowLib) && /import \{ ladeZuhause \}/.test(diashowLib));
check("Handy und Rechner laden die Anwesenheit und reichen sie weiter", /ladeZuhause\(dayKey\)/.test(page) && (page.match(/zuhause=\{zuhause\}/g) ?? []).length >= 2);
check("Handy zeigt eine ruhige Zeile mit Figuren", /data-hstart-zuhause/.test(handy) && /hstart__zuhause-figur/.test(handy) && /<FigurSvg figur=\{person\.figur\} pose="stehen"/.test(handy));
check("Rechner zeigt dieselbe Zeile", /data-dstart-zuhause/.test(desktop) && /dstart__zuhause-figur/.test(desktop));
check("Handy: Schrift ≥ 16 px, Ziele ≥ 44 px, kein Überlauf (nowrap + hidden)", /\.hstart__zuhause-name\s*\{[^}]*font-size:\s*16px/.test(handyCss) && /\.hstart__zuhause-person\s*\{[^}]*min-height:\s*44px/.test(handyCss) && /\.hstart__zuhause-liste\s*\{[^}]*overflow:\s*hidden/.test(handyCss));
check("TV-Reihe unverändert mit Figuren (tvd__zuhause) und höchstens 6 Personen", /slice\(0, 6\)/.test(lib) && /data-tvh-zuhause/.test(diashow) && /<FigurSvg figur=\{person\.figur\} pose="stehen" className="tvd__figur"/.test(diashow));
check("Designregeln", /#9aa3ad/.test(handyCss) && !/:has\(/.test(handyCss + desktopCss) && !/color-mix\(/.test(handyCss + desktopCss) && !/subgrid/.test(handyCss + desktopCss) && !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(handy + desktop + diashow));

const result = spawnSync("npx", ["vitest", "run", "lib/tv/zuhause.test.ts"], { cwd: ROOT, encoding: "utf8", env: { ...process.env, CI: "1" } });
const ausgabe = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.replace(/\u001b\[[0-9;]*m/g, "");
const treffer = ausgabe.match(/Tests\s+(\d+) passed/);
check("Vitest Zuhause grün", result.status === 0, treffer ? `${treffer[1]} Tests bestanden` : "Vitest rot");

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  if (result.status !== 0) console.error(ausgabe.split("\n").slice(-20).join("\n"));
  process.exit(1);
}
console.log("\nW4 P4: alle Prüfungen bestanden.");
