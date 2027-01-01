#!/usr/bin/env node
/**
 * Welle W5 – Punkt 10: Bon/Kühlschrank-Foto. Foto vom Kassenzettel oder
 * Kühlschrank, lokal verkleinert, Vorschau klein, groß auf Tipp, keine
 * Gesichtserkennung, keine Cloud. Statische Prüfung + Vitest-Regeln.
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

const komponente = read("components/haushalt/BonFoto.tsx");
const css = ohneKommentare(read("components/haushalt/bon-foto.css"));
const regeln = ohneKommentare(read("lib/haushalt/bonFoto.ts"));
const seite = ohneKommentare(read("app/essen/bon/page.tsx"));
const essen = ohneKommentare(read("app/essen/page.tsx"));

check("Regeln: zwei Arten, Schlüssel, Prüfung, Zielmaße", /export type BonArt = "kassenzettel" | "kuehlschrank"/.test(regeln) && /bon:kassenzettel|BON_FOTO_PREFIX = "bon:"/.test(regeln) && /export function pruefeBilddatei/.test(regeln) && /BON_FOTO_MAX_KANTE = 1280/.test(regeln) && /export function zielMasse/.test(regeln));
check("Komponente mit beiden Bereichen (Kassenzettel, Kühlschrank)", /export default function BonFoto/.test(komponente) && /BON_ARTEN\.map/.test(komponente) && /Foto \$\{def\.label\} anhängen/.test(komponente));
check("Bild bleibt lokal: IndexedDB mit localStorage-Rückfall", /indexedDB\.open\(BON_FOTO_DB/.test(komponente) && /localStorage\.setItem/.test(komponente) && /BON_FOTO_DB/.test(regeln));
check("keine Cloud, kein Upload: kein fetch, kein XMLHttpRequest, kein FormData, keine /api/-Route", !/\bfetch\s*\(/.test(komponente) && !/XMLHttpRequest/.test(komponente) && !/FormData/.test(komponente) && !/\/api\//.test(komponente + regeln) && !/https?:\/\//.test(komponente + regeln));
check("keine Gesichtserkennung: kein face/mind/erkennung-Code", !/faceapi|face-api|FaceDetector|Gesichtserkennung|mind\.js/i.test(ohneKommentare(komponente + regeln)));
check("Bild wird auf dem Gerät verkleinert (canvas, dataURL, Qualität, JPEG)", /createElement\("canvas"\)/.test(komponente) && /toDataURL\("image\/jpeg", BON_FOTO_QUALITAET\)/.test(komponente) && /export const BON_FOTO_QUALITAET/.test(regeln));
check("Dateiauswahl für Bilder (auch Kamera am Handy)", /type="file"/.test(komponente) && /accept="image\/\*"/.test(komponente) && /capture="environment"/.test(komponente));
check("Vorschau klein, groß auf Tipp mit Dialog", /data-bonfoto-vorschau/.test(komponente) && /onClick=\{\(\) => setOffen\(true\)\}/.test(komponente) && /data-bonfoto-gross/.test(komponente) && /role="dialog"/.test(komponente) && /aria-modal="true"/.test(komponente));
check("Schließen per Rand-Tipp, Knopf und Escape, Entfernen möglich", /onClick=\{schliessen\}/.test(komponente) && /event\.key === "Escape"/.test(komponente) && />\s*Schließen\s*</.test(komponente) && /Entfernen/.test(komponente));
check("eingebunden: eigene Essen-Unterseite und ruhiger Link von /essen", /<BonFoto \/>/.test(seite) && /href="\/essen\/bon"/.test(essen) && /Bon und Kühlschrank/.test(essen));
check("Handy-Maße: Ziele ≥ 44 px, Schrift ≥ 16 px", /\.bonfoto__vorschau\s*\{[^}]*min-width:\s*44px/.test(css) && /\.bonfoto__vorschau\s*\{[^}]*min-height:\s*44px/.test(css) && /\.bonfoto__wahl\s*\{[^}]*min-height:\s*44px/.test(css) && /\.bonfoto__bild\s*\{[^}]*width:\s*56px/.test(css) && /\.bonfoto__gross-bild\s*\{[^}]*max-width:\s*100%/.test(css) && !/\.bonfoto[^{]*\{[^}]*font-size:\s*(?:[0-9]|1[0-5])px/.test(css));
check("Designregeln: kein :has(), kein color-mix(), kein subgrid, keine Emojis, nur Palette", !/:has\(/.test(css) && !/color-mix\(/.test(css) && !/subgrid/.test(css) && !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(komponente + regeln) && !/#[0-9a-fA-F]{6}/.test(css.replace(/#0b0d10|#c9a227|#f2efe9|#9aa3ad|#e8c34a|#2a2f36|#3a4048/g, "")) && /prefers-reduced-motion/.test(css));

const result = spawnSync("npx", ["vitest", "run", "lib/haushalt/bonFoto.test.ts"], { cwd: ROOT, encoding: "utf8", env: { ...process.env, CI: "1" } });
const ausgabe = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.replace(/\u001b\[[0-9;]*m/g, "");
const treffer = ausgabe.match(/Tests\s+(\d+) passed/);
check("Vitest Bon/Kühlschrank-Foto-Regeln grün", result.status === 0, treffer ? `${treffer[1]} Tests bestanden` : "Vitest rot");

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  if (result.status !== 0) console.error(ausgabe.split("\n").slice(-20).join("\n"));
  process.exit(1);
}
console.log("\nW5 P10: alle Prüfungen bestanden.");
