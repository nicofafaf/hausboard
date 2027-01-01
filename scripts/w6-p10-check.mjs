#!/usr/bin/env node
/**
 * Welle W6 – Paket P10: Abends dunkler. Ab 21:00 Europe/Berlin dunkler und
 * kontrastärmer, ab 7:00 wieder Tag; Text bleibt über 4,5:1.
 * Aufruf: node scripts/w6-p10-check.mjs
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

const lib = ohneKommentare(read("lib/time/nacht.ts"));
const comp = ohneKommentare(read("components/shell/NachtModus.tsx"));
const cssRoh = read("components/shell/nacht-modus.css");
const css = ohneKommentare(cssRoh);
const layout = read("app/layout.tsx");

check("Nacht ab 21:00 bis 07:00 in Europe/Berlin", /NACHT_AB_STUNDE = 21/.test(lib) && /NACHT_BIS_STUNDE = 7/.test(lib) && /hour >= NACHT_AB_STUNDE \|\| hour < NACHT_BIS_STUNDE/.test(lib) && /const hour = stundeInBerlin\(now, timeZone\)/.test(lib) && /"Europe\/Berlin"/.test(lib));
check("Stille Dimmung mit Faktoren unter 1", /NACHT_BRIGHTNESS = 0\.84/.test(lib) && /NACHT_SATURATION = 0\.88/.test(lib) && /nachtFaktor/.test(lib));
check("Client setzt html[data-nacht] und aktualisiert jede Minute", /document\.documentElement/.test(comp) && /setAttribute\("data-nacht"/.test(comp) && /60_000/.test(comp) && /visibilitychange/.test(comp));
check("Dimmung nur als CSS an html[data-nacht=\"1\"]", /html\[data-nacht="1"\] body\s*\{[^}]*filter:\s*brightness\(0\.84\) saturate\(0\.88\)/.test(css) && /html\[data-nacht="0"\] body/.test(css));
check("Reduzierte Bewegung: kein Übergang", /@media \(prefers-reduced-motion: reduce\)/.test(css) && /transition:\s*none/.test(css) && /transition:\s*filter 600ms ease/.test(css));
check("Layout bindet NachtModus ein und behält UpdateHinweis", /<NachtModus\s+testModus=\{testModus\}\s*\/>/.test(layout) && /<UpdateHinweis \/>/.test(layout) && /import NachtModus/.test(layout) && /HAUSBOARD_TEST_DIALOGE === "1"/.test(layout));
check("Palette und Designregeln", /#0b0d10/.test(cssRoh) && !/#e8c34a/.test(css) && !/:has\(/.test(css + comp) && !/color-mix\(/.test(css + comp) && !/subgrid/.test(css + comp) && !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(comp));
check("Kein Neon und kein Blau in den CSS-Regeln", !/#[0-9a-f]{0,4}[0-9a-f]{2}[c-f]{2}[fF]{2}\b/.test(css) && !/rgba?\(\s*\d+\s*,\s*\d+\s*,\s*2[0-5]\d/.test(css));

// Kontrast im Nachtstand nachrechnen (Kanäle × 0,84) – muss über 4,5:1 bleiben.
function luminance(rgb) {
  const a = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
}
function kontrast(a, b) {
  const l1 = luminance(a);
  const l2 = luminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const dim = (c, f) => c.map((v) => Math.min(255, v * f));
const f = 0.84;
const bgN = dim(hex("#0b0d10"), f);
const werte = [["#f2efe9", 4.5], ["#9aa3ad", 4.5], ["#c9a227", 4.5]].map(([h]) => [h, Number(kontrast(dim(hex(h), f), bgN).toFixed(2))]);
check(
  "Kontrast im Nachtstand bleibt über 4,5:1",
  werte.every(([, v]) => v >= 4.5),
  werte.map(([h, v]) => `${h} ${v}:1`).join(", "),
);

const result = spawnSync("npx", ["vitest", "run", "lib/time/nacht.test.ts"], { cwd: ROOT, encoding: "utf8", env: { ...process.env, CI: "1" } });
const ausgabe = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.replace(/\u001b\[[0-9;]*m/g, "");
const treffer = ausgabe.match(/Tests\s+(\d+) passed/);
check("Vitest Nachtmodus grün", result.status === 0, treffer ? `${treffer[1]} Tests bestanden` : "Vitest rot");

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  if (result.status !== 0) console.error(ausgabe.split("\n").slice(-20).join("\n"));
  process.exit(1);
}
console.log("\nW6 P10: alle Prüfungen bestanden.");
