#!/usr/bin/env node
/**
 * Welle W3 – Paket M1: Figurmodell, Wechselteile, Speicherformat, Foto-Analyse.
 * Abnahme: 9 Kopf-Regler, 2 Körper-Regler, 10 Frisuren, 4 Brillen, 6 Bartformen,
 * 12 Grundgesichter, JSON mit Versionsfeld, alte Seeds lesbar, höchstens
 * 30.000 Dreiecke, Foto-Vorschlag ohne Netzwerk. Zusätzlich laufen die Tests.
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
function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}
function idsOf(source, marker) {
  const start = source.indexOf(marker);
  if (start < 0) return [];
  const rest = source.slice(start);
  const end = rest.indexOf("];");
  const block = end >= 0 ? rest.slice(0, end) : rest;
  return [...block.matchAll(/\bid:\s*"([^"]+)"/g)].map((m) => m[1]);
}

const typen = read("lib/figur/typen.ts");
const frisuren = read("lib/figur/teile/frisuren.ts");
const brillen = read("lib/figur/teile/brillen.ts");
const baerte = read("lib/figur/teile/baerte.ts");
const kleidung = read("lib/figur/teile/kleidung.ts");
const presets = read("lib/figur/presets.ts");
const foto = read("lib/figur/foto.ts");
const codec = read("lib/figur/codec.ts");

const kopf = [...typen.slice(typen.indexOf("KOPF_REGELN"), typen.indexOf("] as const;", typen.indexOf("KOPF_REGELN"))).matchAll(/id:\s*"([^"]+)"/g)].map((m) => m[1]);
const koerper = [...typen.slice(typen.indexOf("KOERPER_REGELN"), typen.indexOf("] as const;", typen.indexOf("KOERPER_REGELN"))).matchAll(/id:\s*"([^"]+)"/g)].map((m) => m[1]);
const frisurIds = idsOf(frisuren, "FRISUREN: readonly TeilDef[] = [");
const brillenIds = idsOf(brillen, "BRILLEN: readonly TeilDef[] = [");
const bartIds = idsOf(baerte, "BAERTE: readonly TeilDef[] = [");
const presetNames = [...presets.matchAll(/"([^"]+)",\n\s*\{/g)].map((m) => m[1]);
const presetCalls = (presets.match(/^\s*preset\($/gm) ?? []).length;

check("9 Kopf-Regler", kopf.length === 9, `${kopf.length}: ${kopf.join(", ")}`);
check("2 Körper-Regler", koerper.length === 2, `${koerper.length}: ${koerper.join(", ")}`);
check("Bereich -1..1 und Schritt 0,05", /REGLER_MIN = -1/.test(typen) && /REGLER_MAX = 1/.test(typen) && /REGLER_STEP = 0\.05/.test(typen));
check("10 Frisuren als eigene Datei", frisurIds.length === 10, `${frisurIds.length}`);
check("4 Brillen als eigene Datei", brillenIds.length === 4, `${brillenIds.length}`);
check("6 Bartformen als eigene Datei", bartIds.length === 6, `${bartIds.length}`);
check("Kleidung als eigene Datei (6 Oberteile)", (kleidung.match(/id:\s*"hemd"|id:\s*"pullover"|id:\s*"jacke"|id:\s*"polo"|id:\s*"kleid"|id:\s*"mantel"/g) ?? []).length === 6);
check("12 Grundgesichter", presetCalls === 12, `${presetCalls} Presets (${presetNames.slice(0, 3).join(", ")} …)`);
check("JSON mit Versionsfeld", /FIGUR_VERSION = 1/.test(typen) && /v:\s*FIGUR_VERSION/.test(codec));
check("Foto-Vorschlag ohne Netzwerk", !/\bfetch\s*\(|XMLHttpRequest|sendBeacon|FormData|WebSocket|navigator\.sendBeacon/.test(foto));
check("30.000-Dreiecks-Grenze festgeschrieben", /MAX_DREIECKE = 30_000/.test(typen));

const result = spawnSync("npx", ["vitest", "run", "lib/figur/figur.test.ts"], {
  cwd: ROOT,
  encoding: "utf8",
  env: { ...process.env, CI: "1" },
});
const ausgabe = `${result.stdout ?? ""}\n${result.stderr ?? ""}`;
const ohneFarben = ausgabe.replace(/\u001b\[[0-9;]*m/g, "");
const treffer = ohneFarben.match(/Tests\s+(\d+) passed/);
check("Vitest M1 grün", result.status === 0, treffer ? `${treffer[1]} Tests bestanden` : "Vitest rot");

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  if (result.status !== 0) console.error(ausgabe.split("\n").slice(-25).join("\n"));
  process.exit(1);
}
console.log("\nW3 M1: alle Prüfungen bestanden.");
