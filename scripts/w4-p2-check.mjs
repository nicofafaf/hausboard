#!/usr/bin/env node
/**
 * Welle W4 – Paket P2: Kurze, große Ansage-Zeile am TV (überfällige Aufgabe,
 * Müll, Spielabend) mit Figur der betroffenen Person, ohne Scrollen.
 * Aufruf: node scripts/w4-p2-check.mjs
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

const lib = ohneKommentare(read("lib/tv/tagesansage.ts"));
const diashowLib = ohneKommentare(read("lib/tv/diashow.ts"));
const comp = ohneKommentare(read("components/tv/TvDiashow.tsx"));
const css = ohneKommentare(read("components/tv/tv-diashow.css"));

check("Ansage-Regel: überfällige Aufgabe, Müll, Spielabend, Ruhe", /export function buildTagesansage/.test(lib) && /"ueberfaellig"/.test(lib) && /"muell"/.test(lib) && /"spielabend"/.test(lib) && /"ruhe"/.test(lib));
check("Ansage nennt genau einen kurzen Satz", /Überfällig: \$\{first\.title\}/.test(lib) && /`Müll \$\{when\}: \$\{input\.muell\.kinds\}`/.test(lib) && /"Spielabend heute"/.test(lib));
check("Ansage trägt Figur und Person der betroffenen Aufgabe", /personId: first\.personId/.test(lib) && /personName: first\.personName/.test(lib) && /figur: input\.figurFuer\(first\.personId\)/.test(lib) && /import type \{ FigurWerte \}/.test(lib));
check("Diashow-Daten enthalten die Ansage aus offenen Aufgaben, Müll und Spielabend", /ansage: Tagesansage/.test(diashowLib) && /buildTagesansage\(\{/.test(diashowLib) && /overview\.waste\.nextPickups/.test(diashowLib) && /istSpielabend\(weekdayIndex\(dayKey\)\)/.test(diashowLib) && /ansage,/.test(diashowLib));
check("TV zeigt die Ansage-Zeile groß mit Figur", /data-tvh-ansage/.test(comp) && /data-tvh-ansage-art=\{data\.ansage\.art\}/.test(comp) && /<FigurSvg figur=\{data\.ansage\.figur\}/.test(comp) && /\{data\.ansage\.text\}/.test(comp));
check("Ansage steht in der Kopfzeile ohne Scrollen (einzeilig, Ellipse)", /\.tvd__ansage\s*\{[^}]*white-space:\s*nowrap/.test(css) && /\.tvd__ansage-text\s*\{[^}]*text-overflow:\s*ellipsis/.test(css) && /\.tvd__ansage\s*\{[^}]*overflow:\s*hidden/.test(css));
check("TV-Schrift ≥ 28 px", /\.tvd__ansage\s*\{[^}]*font-size:\s*30px/.test(css));
check("Gelb nur für Überfälliges", /\.tvd__ansage\[data-tvh-ansage-art="ueberfaellig"\]\s+\.tvd__ansage-text\s*\{[^}]*color:\s*#e8c34a/.test(css) && !/\.tvd__ansage\s*\{[^}]*color:\s*#e8c34a/.test(css));
check("Palette und Designregeln", /#0b0d10/.test(css) && /#c9a227/.test(css) && /#f2efe9/.test(css) && !/:has\(/.test(css) && !/color-mix\(/.test(css) && !/subgrid/.test(css) && !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(comp));

const result = spawnSync("npx", ["vitest", "run", "lib/tv/tagesansage.test.ts"], { cwd: ROOT, encoding: "utf8", env: { ...process.env, CI: "1" } });
const ausgabe = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.replace(/\u001b\[[0-9;]*m/g, "");
const treffer = ausgabe.match(/Tests\s+(\d+) passed/);
check("Vitest Tagesansage grün", result.status === 0, treffer ? `${treffer[1]} Tests bestanden` : "Vitest rot");

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  if (result.status !== 0) console.error(ausgabe.split("\n").slice(-20).join("\n"));
  process.exit(1);
}
console.log("\nW4 P2: alle Prüfungen bestanden.");
