#!/usr/bin/env node
/**
 * Welle W4 – Paket P10: Ruhige Serie-Anzeige, Punkte, die beim Abschluss
 * sichtbar hochzählen, und die Währung heißt im Spielebereich Ruhm.
 * Aufruf: node scripts/w4-p10-check.mjs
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

const lib = ohneKommentare(read("lib/haushalt/serie.ts"));
const page = ohneKommentare(read("app/page.tsx"));
const handy = ohneKommentare(read("components/start/HandyStart.tsx"));
const handyCss = ohneKommentare(read("components/start/handy-start.css"));
const knopf = ohneKommentare(read("components/haushalt/AbschlussKnopf.tsx"));
const card = ohneKommentare(read("components/TaskCard.tsx"));
const sheet = ohneKommentare(read("components/haushalt/TaskSheet.tsx"));
const overlay = ohneKommentare(read("components/moments/MomentOverlay.tsx"));
const zahl = ohneKommentare(read("components/ui/hb/Zahlenanzeige.tsx"));

check("Serie zählt Tage in Folge (heute oder bis gestern), reine Regel", /export function serieTage/.test(lib) && /let cursor = tage\.has\(heute\) \? heute : addDays\(heute, -1\)/.test(lib) && /while \(tage\.has\(cursor\)\)/.test(lib));
check("Serie kommt aus den bestätigten Abschlüssen (TaskCompletion)", /prisma\.taskCompletion\.findMany/.test(lib) && /status: \{ in: \["CONFIRMED", "AUTO"\] \}/.test(lib) && /completedOn:/.test(lib));
check("Handy-Start zeigt eine ruhige Serie-Anzeige", /ladeSerie\(viewer\.personId, dayKey\)/.test(page) && /serie=\{serie\}/.test(page) && /data-hstart-serie/.test(handy) && /Serie: \$\{serie\} Tage/.test(handy));
check("Serie-Anzeige: Handy-Schrift ≥ 16 px, Sekundärgrau", /\.hstart__serie\s*\{[^}]*font-size:\s*16px/.test(handyCss) && /\.hstart__serie\s*\{[^}]*color:\s*#9aa3ad/.test(handyCss));
check("Aufgabenkarte hakt über den Abschluss-Knopf ab", /<AbschlussKnopf/.test(card) && /import AbschlussKnopf/.test(card) && !/completeTaskAction,/.test(card));
check("Abschluss zeigt den gemeinsamen Moment mit hochzählender Zahl", /taskMoment\(/.test(knopf) && /<MomentOverlay/.test(knopf) && /useActionState\(completeTaskForPersonAction/.test(knopf) && /router\.refresh\(\)/.test(knopf));
check("MomentOverlay nutzt die Zahlenanzeige, die hochzählt (≤ 600 ms, reduced motion beachtet)", /<Zahlenanzeige/.test(overlay) && /animateKey=/.test(overlay) && /Math\.min\(600/.test(zahl) && /setDisplay/.test(zahl));
check("Aufgaben-Blatt nutzt denselben Moment", /taskMoment\(\{/.test(sheet) && /<MomentOverlay/.test(sheet));
const spiele = [
  "components/familieparty/FamiliePartyTv.tsx",
  "components/familieparty/FamiliePartyPad.tsx",
  "components/familieparty/FamiliePartyShop.tsx",
  "components/familieparty/FamiliePartySpectator.tsx",
  "components/familieparty/HandkartenLeiste.tsx",
  "components/familieparty/RaceStage.tsx",
  "components/familieparty/sofort/SofortTv.tsx",
  "components/spiele/RoomController.tsx",
  "components/tv/TvDuell.tsx",
  "components/tv/TvFamiliePartyStart.tsx",
];
const mitTaler = spiele.filter((rel) => ohneKommentare(read(rel)).includes("Taler"));
check("Spielebereich nennt die Währung Ruhm, nicht Taler", mitTaler.length === 0 && read("components/familieparty/FamiliePartyShop.tsx").includes("Ruhm") && read("components/familieparty/FamiliePartyTv.tsx").includes("Ruhm"), mitTaler.join(", "));
check("Designregeln: keine Emojis, keine verbotenen CSS-Funktionen, Gelb nur für Überfälliges in den neuen Teilen", !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(knopf + handy) && !/:has\(/.test(handyCss) && !/color-mix\(/.test(handyCss) && !/subgrid/.test(handyCss) && !/#e8c34a/.test(handyCss));

const result = spawnSync("npx", ["vitest", "run", "lib/haushalt/serie.test.ts"], { cwd: ROOT, encoding: "utf8", env: { ...process.env, CI: "1" } });
const ausgabe = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.replace(/\u001b\[[0-9;]*m/g, "");
const treffer = ausgabe.match(/Tests\s+(\d+) passed/);
check("Vitest Serie grün", result.status === 0, treffer ? `${treffer[1]} Tests bestanden` : "Vitest rot");

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  if (result.status !== 0) console.error(ausgabe.split("\n").slice(-20).join("\n"));
  process.exit(1);
}
console.log("\nW4 P10: alle Prüfungen bestanden.");
