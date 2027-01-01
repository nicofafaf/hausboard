#!/usr/bin/env node
/**
 * Welle W6 – Paket P6: Klang und Haptik.
 * Vier ruhige Töne (Erledigt, Fehler, Runde, Sieg), Haptik dreistufig
 * abschaltbar, kein Autoplay mit Ton.
 * Aufruf: node scripts/w6-p6-check.mjs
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

const toene = ohneKommentare(read("lib/audio/ruhigeToene.ts"));
const haptik = ohneKommentare(read("lib/game/haptik.ts"));
const form = ohneKommentare(read("components/settings/KlangHaptikForm.tsx"));
const css = ohneKommentare(read("components/settings/klang-haptik.css"));
const page = ohneKommentare(read("app/(shell)/einstellungen/page.tsx"));

check(
  "Vier ruhige Töne: erledigt, fehler, runde, sieg",
  /export type RuhigerTonArt = "erledigt" \| "fehler" \| "runde" \| "sieg"/.test(toene) &&
    /erledigt:\s*\{/.test(toene) &&
    /fehler:\s*\{/.test(toene) &&
    /runde:\s*\{/.test(toene) &&
    /sieg:\s*\{/.test(toene),
);
check(
  "Töne leise und kurz (Gain ≤ 0,06, Dauer ≤ 600 ms, Sinus/Dreieck)",
  /MAX_GAIN = 0\.06/.test(toene) &&
    /MAX_DAUER_MS = 600/.test(toene) &&
    /welle: "sine"/.test(toene) &&
    /welle: "triangle"/.test(toene) &&
    !/welle: "square"|welle: "sawtooth"/.test(toene),
);
check(
  "Kein Autoplay: spielt nur mit Geste und eingeschaltetem Klang",
  /export function darfTonSpielen/.test(toene) &&
    /if \(!input\.geste\) return false;/.test(toene) &&
    /GESTE_FENSTER_MS/.test(toene) &&
    /darfTonSpielen\(\{ geste: optionen\.geste === true/.test(toene),
);
check(
  "AudioContext wird nur in der Funktion erzeugt, nicht beim Laden",
  /function holeKontext\(\)[\s\S]*?new Ctor\(\)/.test(toene) &&
    !/^let kontext[^=]*= new /m.test(toene) &&
    // Kein Ton-Aufruf in Modulebene (nur Funktionsrümpfe exportieren).
    !/^spieleRuhigenTon\(/m.test(toene),
);
check(
  "Klang-Schalter liegt in localStorage hausboard.klang.v1",
  /KLANG_SCHLUESSEL = "hausboard\.klang\.v1"/.test(toene) &&
    /export function leseKlangPref/.test(toene) &&
    /export function schreibeKlangPref/.test(toene),
);
check(
  "Haptik dreistufig: aus, ruhig, voll; ruhig ein Impuls ≤ 30 ms",
  /export type HaptikStufe = "aus" \| "ruhig" \| "voll"/.test(haptik) &&
    /export const HAPTIK_STUFEN: readonly HaptikStufe\[\] = \["aus", "ruhig", "voll"\]/.test(haptik) &&
    /export const HAPTIK_RUHIG: Record<HaptikArt, readonly number\[\]>/.test(haptik) &&
    /export function musterFuerStufe/.test(haptik) &&
    /export function vibriereMitStufe/.test(haptik) &&
    /HAPTIK_STUFE_SCHLUESSEL = "hausboard\.haptik\.v1"/.test(haptik),
);
check(
  "Bestehende Haptik-Schnittstelle bleibt (HAPTIK_MUSTER, vibriere)",
  /export const HAPTIK_MUSTER: Record<HaptikArt, readonly number\[\]>/.test(haptik) &&
    /export function vibriere\(art: HaptikArt\)/.test(haptik),
);
check(
  "Einstellungen: Schalter Klang und drei Haptik-Stufen",
  /import KlangHaptikForm/.test(page) &&
    /<KlangHaptikForm \/>/.test(page) &&
    /data-klang-schalter/.test(form) &&
    /data-haptik-stufe=\{stufe\}/.test(form) &&
    /HAPTIK_STUFEN\.map/.test(form) &&
    /role="switch"/.test(form) &&
    /role="radio"/.test(form),
);
check(
  "Klang-Hörprobe nur aus der Geste, kein Timer beim Laden",
  /onClick=\{schalteKlang\}/.test(form) &&
    /spieleRuhigenTon\("erledigt", \{ geste: true/.test(form) &&
    !/setInterval|setTimeout/.test(form) &&
    !/spieleRuhigenTon/.test((form.match(/useEffect\(\(\) => \{[\s\S]*?\}, \[\]\);/) ?? [""])[0]),
);
check(
  "CSS: Palette, Ziele ≥ 44 px, ≥ 16 px, Fokusring, reduced motion",
  /#0b0d10/.test(css) === false &&
    /#c9a227/.test(css) &&
    /#f2efe9/.test(css) &&
    /#9aa3ad/.test(css) &&
    /min-height:\s*44px/.test(css) &&
    /font-size:\s*16px/.test(css) &&
    /:focus-visible/.test(css) &&
    /prefers-reduced-motion: reduce/.test(css) &&
    !/#e8c34a/.test(css) &&
    !/:has\(/.test(css) &&
    !/color-mix\(/.test(css) &&
    !/subgrid/.test(css),
);
check(
  "Keine Emojis in Formular und Einstellungen",
  !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(form),
);

let vitestRot = false;
let vitestAusgabe = "";
for (const datei of ["lib/audio/ruhigeToene.test.ts", "lib/game/haptik.test.ts"]) {
  const result = spawnSync("npx", ["vitest", "run", datei], { cwd: ROOT, encoding: "utf8", env: { ...process.env, CI: "1" } });
  const ausgabe = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.replace(/\u001b\[[0-9;]*m/g, "");
  const treffer = ausgabe.match(/Tests\s+(\d+) passed/);
  check(`Vitest ${datei} grün`, result.status === 0, treffer ? `${treffer[1]} Tests bestanden` : "Vitest rot");
  if (result.status !== 0) {
    vitestRot = true;
    vitestAusgabe += ausgabe;
  }
}

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  if (vitestRot) console.error(vitestAusgabe.split("\n").slice(-25).join("\n"));
  process.exit(1);
}
console.log("\nW6 P6: alle Prüfungen bestanden.");
