#!/usr/bin/env node
/**
 * Welle W4 – Punkt 3: 3D-Haus mit Licht.
 * Prüft: Tageslicht-Logik (Phasen, Stetigkeit, Palette) mit Vitest, Einbindung
 * in die TV-Haus-Szene (Lichter aus dem Tageslicht), ruhiger Übergang,
 * prefers-reduced-motion, keine Neonfarben, kein Blau, keine verbotenen
 * CSS-Funktionen.
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const ROOT = process.cwd();
const failures = [];
const lines = [];
function check(name, ok, detail = "") {
  lines.push(`${ok ? "OK  " : "FEHL"}`);
  lines[lines.length - 1] += ` ${name}${detail ? ` · ${detail}` : ""}`;
  if (!ok) failures.push(`${name}${detail ? ` · ${detail}` : ""}`);
}
function read(rel) {
  const file = path.join(ROOT, rel);
  return fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
}
const ohneKommentare = (text) => text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const licht = ohneKommentare(read("lib/haus3d/licht.ts"));
const test = read("lib/haus3d/licht.test.ts");
const scene = ohneKommentare(read("components/haus3d/HausScene.tsx"));
const stage = ohneKommentare(read("components/haus3d/Haus3dStage.tsx"));
const tv = ohneKommentare(read("components/haus3d/Haus3dTv.tsx"));
const css = ohneKommentare(read("app/tv/buehne/haus3d-tv.css"));

check(
  "Lichtmodul kennt vier Tagesphasen und liefert Werte aus der Palette",
  /export type TagesPhase = "morgen" \| "tag" \| "abend" \| "nacht"/.test(licht) &&
    /export function tagesPhase\(/.test(licht) &&
    /export function hausTagesLicht\(/.test(licht) &&
    /palettenMischung\(/.test(licht) &&
    /TAGES_LICHT_UEBERGANG_MS = 1800/.test(licht),
);
const lichtFarben = [...licht.matchAll(/"(#[0-9a-f]{6})"/gi)].map((m) => m[1].toLowerCase());
const lichtErlaubt = new Set(["#0b0d10", "#c9a227", "#f2efe9", "#9aa3ad"]);
check(
  "Lichtmodul nutzt nur Palettenfarben (kein Blau, kein Neon)",
  lichtFarben.length > 0 && lichtFarben.every((hex) => lichtErlaubt.has(hex)),
  [...new Set(lichtFarben)].join(", "),
);
check(
  "TV-Haus rechnet die Berliner Uhrzeit und setzt die Phase ans Modell",
  /berlinerMinute\(/.test(tv) &&
    /hausTagesLicht\(tagesMinute\)/.test(tv) &&
    /data-haus-tageslicht=\{tageslicht \? tageslicht\.phase/.test(tv) &&
    /tageslicht=\{tageslicht\}/.test(tv),
);
check(
  "TV-Haus beachtet prefers-reduced-motion (kein Übergang, ruhige Klasse)",
  /prefers-reduced-motion: reduce/.test(tv) && /is-ruhig/.test(tv) && /ruhig \? 0 :/.test(tv),
);
check(
  "Stufe reicht das Tageslicht an die Szene weiter",
  /tageslicht\?: HausTagesLicht \| null/.test(stage) && /tageslicht,/.test(stage) && /tageslicht\?: HausTagesLicht \| null/.test(scene),
);
check(
  "Szene färbt Hemi-, Grund-, Schlüssel- und Fülllicht aus dem Tageslicht",
  /tageslicht \? tageslicht\.hemiSky/.test(scene) &&
    /tageslicht \? tageslicht\.ambientColor/.test(scene) &&
    /tageslicht \? tageslicht\.keyIntensity/.test(scene) &&
    /tageslicht \? tageslicht\.keyColor/.test(scene) &&
    /tageslicht \? tageslicht\.fillIntensity/.test(scene) &&
    /tageslicht \? tageslicht\.fillColor/.test(scene),
);
check(
  "Ruhiger Übergang im CSS (Filter und Schleier mit 1800 ms ease)",
  /\.h3tv__stage::after\s*\{[^}]*opacity:\s*var\(--h3-licht-deckung/.test(css) &&
    /transition:\s*\n?\s*opacity var\(--h3-licht-uebergang, 1800ms\) ease/.test(css) &&
    /\.h3tv__canvas canvas\s*\{[^}]*filter:\s*var\(--h3-licht-filter/.test(css) &&
    /\.h3tv__canvas canvas\s*\{[^}]*transition:\s*filter var\(--h3-licht-uebergang, 1800ms\) ease/.test(css),
);
check("Reduzierte Bewegung schaltet die Übergänge im CSS ab", /@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]{0,220}transition:\s*none/.test(css) && /\.h3tv\.is-ruhig[\s\S]{0,140}transition:\s*none/.test(css));
const nurFarben = css.replace(/\/\*[\s\S]*?\*\//g, "");
const neon = /#[0-9a-f]{6}/gi.exec(nurFarben);
const erlaubt = new Set(["#0b0d10", "#c9a227", "#f2efe9", "#9aa3ad", "#e8c34a"]);
const falscheFarben = [...nurFarben.matchAll(/#[0-9a-f]{6}/gi)].map((m) => m[0].toLowerCase()).filter((hex) => !erlaubt.has(hex));
check("TV-Haus-CSS nutzt nur die Palettenfarben", falscheFarben.length === 0, falscheFarben.join(", ") || "nur Palette");
check("Kein :has(), kein color-mix(), kein Subgrid", !/:has\(/.test(css) && !/color-mix\(/.test(css) && !/subgrid/.test(css));
check("Keine Emojis in den neuen Texten", !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(licht + tv + stage));
check("Unit-Test für das Tageslicht vorhanden", /describe\("Tageslicht am 3D-Haus"/.test(test) && /läuft stetig ohne Sprünge/.test(test) && /ohneBlau|kein Blau/.test(test));

const result = spawnSync("npx", ["vitest", "run", "lib/haus3d/licht.test.ts", "lib/haus3d/mode.test.ts"], {
  cwd: ROOT,
  encoding: "utf8",
  env: { ...process.env, CI: "1" },
});
const ausgabe = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.replace(/\u001b\[[0-9;]*m/g, "");
const treffer = ausgabe.match(/Tests\s+(\d+) passed/);
check("Vitest Tageslicht grün", result.status === 0, treffer ? `${treffer[1]} Tests bestanden` : "Vitest rot");

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  if (result.status !== 0) console.error(ausgabe.split("\n").slice(-25).join("\n"));
  process.exit(1);
}
console.log("\nW4 P3: alle Prüfungen bestanden.");
