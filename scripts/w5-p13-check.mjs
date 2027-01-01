#!/usr/bin/env node
/**
 * Welle W5 – Paket P13: Vorlagen. Fünf fertige Aufgaben-Pakete (Bad, Küche,
 * Müll, Wäsche, Garten) zum Einfügen mit einem Tipp, mit Vorschau vor dem
 * Einfügen und ohne Dopplungen.
 * Aufruf: node scripts/w5-p13-check.mjs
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

const lib = ohneKommentare(read("lib/vorlagen/pakete.ts"));
const store = ohneKommentare(read("lib/vorlagen/paketeStore.ts"));
const actions = ohneKommentare(read("lib/vorlagen/paketActions.ts"));
const comp = ohneKommentare(read("components/vorlagen/VorlagenPakete.tsx"));
const css = ohneKommentare(read("components/vorlagen/vorlagen-pakete.css"));
const page = ohneKommentare(read("app/(shell)/vorlagen/page.tsx"));

check("Fünf Pakete: Bad, Küche, Müll, Wäsche, Garten", ["bad", "kueche", "muell", "waesche", "garten"].every((key) => new RegExp(`key: "${key}"`).test(lib)) && /AUFGABEN_PAKETE: readonly AufgabenPaket\[\]/.test(lib));
check("Jedes Paket bringt mehrere Aufgaben mit Bereich, Punkten und Takt", /aufgaben: \[/.test(lib) && /areaId: string/.test(lib) && /rhythm: RhythmSpec/.test(lib) && /key: `paket\.\$\{room\}\.\$\{slug\}`/.test(lib));
check("Feste Importkennung und Dopplungsprüfung (Schlüssel und Titel)", /export function schluesselFuerImport/.test(lib) && /return `vorlage:\$\{paketKey\}:\$\{taskKey\}`/.test(lib) && /export function fehlendeAufgaben/.test(lib) && /vorhandeneTitel/.test(lib));
check("Vorschau der Aufgaben vor dem Einfügen", /export function paketVorschau/.test(lib) && /punkte: `\$\{task\.points\} Punkte`/.test(lib) && /data-vorlage-vorschau-button/.test(comp) && /data-vorlage-vorschau=\{paket\.key\}/.test(comp) && /aria-expanded=\{istOffen\}/.test(comp));
check("Einfügen mit einem Tipp über Server-Action", /"use server"/.test(actions) && /export async function paketEinfuegenAction/.test(actions) && /isHousehold\(viewer\)/.test(actions) && /data-vorlage-einfuegen/.test(comp) && /useActionState\(paketEinfuegenAction/.test(comp));
check("Keine Dopplungen: feste ID, vorhandene Titel und Stand werden geprüft", /findUnique\(\{ where: \{ id \}/.test(actions) && /fehlendeAufgaben\(paket, vorhandeneSchluessel, vorhandeneTitel\)/.test(actions) && /revalidatePath\("\/vorlagen"\)/.test(actions));
check("Stand liegt in der Setting-Tabelle, kaputtes JSON fällt still zurück", /getSetting\(PAKET_STATUS_KEY\)/.test(store) && /setSetting\(PAKET_STATUS_KEY/.test(store) && /parsePaketStand/.test(lib) && /catch \{\s*return \{ pakete: \{\}, updatedAt: "" \};/.test(lib));
check("Seite bindet die Pakete ein und lädt den Stand", /<VorlagenPakete stand=\{stand\} \/>/.test(page) && /ladePaketStand\(\)/.test(page) && /requireHouseholdPage/.test(page));
check("Handy: Schrift ≥ 16 px, Ziele ≥ 44 px", /\.vpakete__knopf\s*\{[^}]*min-height:\s*44px/.test(css) && /\.vpakete__knopf\s*\{[^}]*font-size:\s*16px/.test(css) && /\.vpakete__aufgabe-titel\s*\{[^}]*font-size:\s*16px/.test(css) && /\.vpakete__status\s*\{[^}]*font-size:\s*16px/.test(css));
check("Palette und Designregeln", /#0b0d10/.test(css) && /#c9a227/.test(css) && /#f2efe9/.test(css) && /#9aa3ad/.test(css) && !/:has\(/.test(css) && !/color-mix\(/.test(css) && !/subgrid/.test(css) && !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(comp));

const result = spawnSync("npx", ["vitest", "run", "lib/vorlagen/pakete.test.ts"], { cwd: ROOT, encoding: "utf8", env: { ...process.env, CI: "1" } });
const ausgabe = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.replace(/\u001b\[[0-9;]*m/g, "");
const treffer = ausgabe.match(/Tests\s+(\d+) passed/);
check("Vitest Vorlagen-Pakete grün", result.status === 0, treffer ? `${treffer[1]} Tests bestanden` : "Vitest rot");

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  if (result.status !== 0) console.error(ausgabe.split("\n").slice(-20).join("\n"));
  process.exit(1);
}
console.log("\nW5 P13: alle Prüfungen bestanden.");
