#!/usr/bin/env node
/**
 * Welle W6 – Paket P3: Prüfdaten für Tausch, Urlaub und Einkauf im Seed.
 * Feste IDs, idempotent, Schalter gegen Eingriffe in echte Daten.
 * Aufruf: node scripts/w6-p3-check.mjs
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

const lib = ohneKommentare(read("lib/seed/pruefdaten.ts"));
const seed = ohneKommentare(read("prisma/seed.ts"));

check("Seed ruft Prüfdaten nur über Schalter auf", /pruefdatenAktiv\(\)/.test(seed) && /seedPruefdaten\(prisma, catalog\.tasks\)/.test(seed));
check("Schalter: Produktion aus, Prüfumgebung an, explizit schaltbar", /HAUSBOARD_SEED_PRUEFDATEN/.test(lib) && /TV_CHECK_DATABASE_URL/.test(lib) && /NODE_ENV === "production"\) return false/.test(lib));
check("Feste IDs für Tausch, Urlaub und Einkauf", /seed-tausch-nico-selina/.test(lib) && /seed-urlaub-lukas/.test(lib) && /seed-einkauf-milch/.test(lib) && /seed-einkauf-spuelmittel/.test(lib));
check("Idempotent: nur anlegen, wenn der Eintrag fehlt, kein update an Daten", /findUnique\(\{ where: \{ id: plan\.handoverId \} \}\)/.test(lib) && /findUnique\(\{ where: \{ id: plan\.pauseId \} \}\)/.test(lib) && /if \(vorhanden\) continue;/.test(lib) && !/\.upsert\(/.test(lib));
check("Tausch: offene Anfrage Nico → Selina für eine Aufgabe von Nico", /fromPersonId: nico\.id/.test(lib) && /toPersonId: selina\.id/.test(lib) && /status: "PENDING"/.test(lib) && /assigneeId: nico\.id/.test(lib));
check("Urlaub: Lukas heute bis +3 Tage, Art VACATION", /kind: "VACATION"/.test(lib) && /endsOn: addTage\(today, 3\)/.test(lib) && /personId: lukas\.id/.test(lib));
check("Einkauf: vier offene Artikel (Milch, Brot, Tomaten, Spülmittel)", /name: "Milch"/.test(lib) && /name: "Brot"/.test(lib) && /name: "Tomaten"/.test(lib) && /name: "Spülmittel"/.test(lib) && /done: false/.test(lib) && /PRUEF_SHOPPING_IDS\[3\]/.test(lib));
check("Wahl der Tausch-Aufgabe ruhig und gemeinsam (kein privat/once/Müll/Garten)", /task\.scope === "private"/.test(lib) && /task\.rhythm\.type === "once"/.test(lib) && /muell\|müll\|garten/.test(lib));

const result = spawnSync("npx", ["vitest", "run", "lib/seed/pruefdaten.test.ts"], { cwd: ROOT, encoding: "utf8", env: { ...process.env, CI: "1" } });
const ausgabe = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.replace(/\u001b\[[0-9;]*m/g, "");
const treffer = ausgabe.match(/Tests\s+(\d+) passed/);
check("Vitest Prüfdaten grün", result.status === 0, treffer ? `${treffer[1]} Tests bestanden` : "Vitest rot");

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  if (result.status !== 0) console.error(ausgabe.split("\n").slice(-20).join("\n"));
  process.exit(1);
}
console.log("\nW6 P3: alle Prüfungen bestanden.");
