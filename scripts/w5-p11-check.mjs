#!/usr/bin/env node
/**
 * Welle W5 – Paket P11: Wochenplan. Sieben Tage, je Tag eine Hauptaufgabe,
 * am Handy wischbar, am TV die Zeile für heute.
 * Aufruf: node scripts/w5-p11-check.mjs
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

const lib = ohneKommentare(read("lib/haushalt/wochenplan.ts"));
const actions = ohneKommentare(read("lib/haushalt/wochenplanActions.ts"));
const comp = ohneKommentare(read("components/haushalt/Wochenplan.tsx"));
const css = ohneKommentare(read("components/haushalt/wochenplan.css"));
const page = ohneKommentare(read("app/(shell)/woche/page.tsx"));
const diashowLib = ohneKommentare(read("lib/tv/diashow.ts"));
const diashow = ohneKommentare(read("components/tv/TvDiashow.tsx"));
const tvCss = ohneKommentare(read("components/tv/tv-diashow.css"));

check("Wochenplan: sieben Tage Montag bis Sonntag", WOCHENTAGE(lib) && /tag: 0, label: "Montag"/.test(lib) && /tag: 6, label: "Sonntag"/.test(lib));
check("Plan als Setting, kaputtes JSON fällt still auf leer zurück", /WOCHENPLAN_SETTING_KEY = "wochenplan"/.test(lib) && /prisma\.setting\.findUnique/.test(lib) && /catch \{\s*return \{\};/.test(lib.replace(/\n/g, " ")) && /Array\.isArray\(parsed\)/.test(lib));
check("Länge begrenzt (60 Zeichen), Leerraum zusammengefasst", /WOCHENPLAN_MAX_LAENGE = 60/.test(lib) && /slice\(0, WOCHENPLAN_MAX_LAENGE\)/.test(lib) && /replace\(\/\\s\+\/g, " "\)/.test(lib));
check("Heutige Hauptaufgabe aus dem Wochentag (0 = Montag)", /export function wochenplanHeute\(plan: Wochenplan, dayKey: DayKey\)/.test(lib) && /weekdayIndex\(dayKey\)/.test(lib));
check("Speichern nur für den Haushalt (Admin) mit Pfad-Auffrischung", /requireAdmin\(\)/.test(actions) && /revalidatePath\("\/woche"\)/.test(actions) && /tag-\$\{tag\.tag\}/.test(actions));
check("Handy: sieben Tageskarten mit je einer Eingabe und Speichern", (comp.match(/WOCHENPLAN_TAGE\.map/g) ?? []).length === 1 && /name=\{`tag-\$\{tag\.tag\}`\}/.test(comp) && /maxLength=\{WOCHENPLAN_MAX_LAENGE\}/.test(comp) && /data-wochenplan-save/.test(comp));
check("Handy wischbar: eigener Streifen mit Rastpunkten, Seite läuft nicht über", /\.wplan__tage\s*\{[^}]*overflow-x:\s*auto/.test(css) && /\.wplan__tage\s*\{[^}]*scroll-snap-type:\s*x mandatory/.test(css) && /\.wplan__tag\s*\{[^}]*scroll-snap-align:\s*start/.test(css) && /\.wplan\s*\{[^}]*max-width:\s*100%/.test(css));
check("Handy-Maße: Schrift ≥ 16 px, Ziele ≥ 44 px", /\.wplan__input\s*\{[^}]*min-height:\s*44px/.test(css) && /\.wplan__input\s*\{[^}]*font-size:\s*16px/.test(css) && /\.wplan__save\s*\{[^}]*min-height:\s*44px/.test(css) && /\.wplan__label\s*\{[^}]*font-size:\s*16px/.test(css));
check("Einbindung in die Wochenseite", /<Wochenplan plan=\{wochenplan\}\s*\/>/.test(page) && /ladeWochenplan\(\)/.test(page));
check("TV-Daten tragen die Hauptaufgabe von heute", /wochenplanHeute: string \| null/.test(diashowLib) && /planFuerHeute\(await ladeWochenplan\(\), dayKey\)/.test(diashowLib) && /wochenplanHeute: heutigeHauptaufgabe/.test(diashowLib));
check("TV zeigt die ruhige Zeile für heute in „Heute im Haus“", /data-tvh-wochenplan=\{data\.wochenplanHeute\}/.test(diashow) && /\{data\.wochenplanHeute\}/.test(diashow) && /data\.urlaub\.length > 0/.test(diashow));
check("TV-Zeile: Schrift ≥ 28 px, einzeilig mit Ellipse, Messing nur als Akzent", /\.tvd__wochenplan\s*\{[^}]*font-size:\s*28px/.test(tvCss) && /\.tvd__wochenplan-task\s*\{[^}]*text-overflow:\s*ellipsis/.test(tvCss) && /\.tvd__wochenplan-task\s*\{[^}]*white-space:\s*nowrap/.test(tvCss) && /\.tvd__wochenplan-tag\s*\{[^}]*color:\s*#c9a227/.test(tvCss));
check("W4/W5-Zeilen in TvDiashow nicht verloren (Urlaub, Figur, Begrüßung, Ansage)", /data-tvh-urlaub/.test(diashow) && /data-tvh-ansage/.test(diashow) && /<Begruessung/.test(diashow) && /data-tvh-tagesessen/.test(diashow));
check("Designregeln: Palette, keine verbotenen CSS-Funktionen, keine Emojis", /#0b0d10/.test(css) && /#c9a227/.test(css) && /#f2efe9/.test(css) && /#9aa3ad/.test(css) && !/:has\(/.test(css + tvCss) && !/color-mix\(/.test(css + tvCss) && !/subgrid/.test(css + tvCss) && !/#e8c34a/.test(css) && !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(comp));
check("reduced-motion beachtet (kein weiches Scrollen bei reduzierter Bewegung)", /@media \(prefers-reduced-motion: no-preference\)/.test(css));

const result = spawnSync("npx", ["vitest", "run", "lib/haushalt/wochenplan.test.ts"], { cwd: ROOT, encoding: "utf8", env: { ...process.env, CI: "1" } });
const ausgabe = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.replace(/\u001b\[[0-9;]*m/g, "");
const treffer = ausgabe.match(/Tests\s+(\d+) passed/);
check("Vitest Wochenplan grün", result.status === 0, treffer ? `${treffer[1]} Tests bestanden` : "Vitest rot");

function WOCHENTAGE(text) {
  return (text.match(/\{ tag: \d, label: "/g) ?? []).length === 7;
}

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  if (result.status !== 0) console.error(ausgabe.split("\n").slice(-20).join("\n"));
  process.exit(1);
}
console.log("\nW5 P11: alle Prüfungen bestanden.");
