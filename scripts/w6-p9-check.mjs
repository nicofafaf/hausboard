#!/usr/bin/env node
/**
 * Welle W6 – Paket P9: Fotos in der TV-Diashow. Ruhig eingeblendet, kein
 * Flackern, höchstens ein Foto je Person, bei reduzierter Bewegung ohne
 * Überblendung.
 * Aufruf: node scripts/w6-p9-check.mjs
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

const helper = ohneKommentare(read("lib/tv/diashowFotos.ts"));
const diashowLib = ohneKommentare(read("lib/tv/diashow.ts"));
const diashow = ohneKommentare(read("components/tv/TvDiashow.tsx"));
const css = ohneKommentare(read("components/tv/tv-diashow.css"));

check(
  "Foto-Helfer: nur Daten-URLs, ein Foto je Person, begrenzte Anzahl",
  /export function waehleFotos/.test(helper) &&
    /export function istGueltigeFotoDatenUrl/.test(helper) &&
    /FOTO_MAX_ANZAHL/.test(helper) &&
    /data:image/.test(helper) &&
    /gesehen\.has\(person\.id\)/.test(helper),
);
check(
  "Daten: DiaData trägt fotos additiv, bestehende W5-Felder bleiben",
  /fotos: DiaFoto\[\]/.test(diashowLib) &&
    /wochenplanHeute: string \| null/.test(diashowLib) &&
    /urlaub: UrlaubZeile\[\]/.test(diashowLib) &&
    /spielabend/.test(diashowLib) &&
    /fotos,/.test(diashowLib),
);
check(
  "Lader: Fotos der Bewohner (oder des Gastes), Fehler fallen still auf leer",
  /waehleFotos\(guestId \? people\.filter\(\(person\) => person\.id === guestId\) : residents\(people\)\)/.test(diashowLib) &&
    /let fotos: DiaFoto\[\] = \[\];[\s\S]*?catch \{\s*fotos = \[\];\s*\}/.test(diashowLib),
);
check(
  "TV: ruhige Foto-Reihe in „Heute im Haus“, vorhandene Zeilen bleiben",
  /data-tvh-fotos/.test(diashow) &&
    /data-tvh-foto-person=\{foto\.id\}/.test(diashow) &&
    /data\.fotos\.map\(/.test(diashow) &&
    /data\.fotos\.length > 0/.test(diashow) &&
    /alt=\{foto\.name\}/.test(diashow) &&
    /data-tvh-urlaub/.test(diashow) &&
    /data-tvh-wochenplan/.test(diashow) &&
    /data-tvh-home/.test(diashow),
);
check(
  "Kein Flackern: Folien bleiben eingehängt, Fotos laden sofort und stabil",
  /loading="eager"/.test(diashow) &&
    /decoding="async"/.test(diashow) &&
    /key=\{foto\.id\}/.test(diashow) &&
    /slides\.map\(/.test(diashow) &&
    /style=\{clockStyle\}/.test(diashow),
);
check(
  "CSS: ruhige Überblendung (≤ 800 ms) nur ohne reduzierte Bewegung",
  /\.tvd__foto\s*\{[^}]*opacity:\s*0;/.test(css) &&
    /\.tvd__foto\s*\{[^}]*transition:\s*opacity\s+600ms\s+ease;/.test(css) &&
    /\.tvd__folie\.is-active\s+\.tvd__foto\s*\{[^}]*opacity:\s*1;/.test(css) &&
    /\.tvd\[data-tvh-reduced="true"\]\s+\.tvd__foto\s*\{[^}]*transition:\s*none;/.test(css) &&
    /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*?\.tvd__foto\s*\{[^}]*opacity:\s*1;[^}]*transition:\s*none;/.test(css),
);
check(
  "CSS: feste Größe, Überlauf verborgen, Palette, keine verbotenen Funktionen",
  /\.tvd__fotos\s*\{[^}]*overflow:\s*hidden;/.test(css) &&
    /\.tvd__foto\s*\{[^}]*width:\s*108px;[^}]*height:\s*72px;[^}]*object-fit:\s*cover;/.test(css) &&
    /#c9a227/.test(css) &&
    !/:has\(/.test(css) &&
    !/color-mix\(/.test(css) &&
    !/subgrid/.test(css) &&
    !/#e8c34a/.test((css.match(/\.tvd__(fotos|foto|foto-item)[^{]*\{[^}]*\}/g) ?? []).join(" ")) &&
    !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(diashow),
);

const result = spawnSync("npx", ["vitest", "run", "lib/tv/diashowFotos.test.ts"], {
  cwd: ROOT,
  encoding: "utf8",
  env: { ...process.env, CI: "1" },
});
const ausgabe = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.replace(/\u001b\[[0-9;]*m/g, "");
const treffer = ausgabe.match(/Tests\s+(\d+) passed/);
check("Vitest diashowFotos grün", result.status === 0, treffer ? `${treffer[1]} Tests bestanden` : "Vitest rot");

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  if (result.status !== 0) console.error(ausgabe.split("\n").slice(-20).join("\n"));
  process.exit(1);
}
console.log("\nW6 P9: alle Prüfungen bestanden.");
