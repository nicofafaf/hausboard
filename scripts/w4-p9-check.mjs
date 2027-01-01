#!/usr/bin/env node
/**
 * Welle W4 – Punkt 9: Foto-Beweis. Optionales Foto beim Abhaken einer Aufgabe,
 * nur lokal gespeichert (IndexedDB/localStorage), kein Upload, kleine Vorschau
 * in der Aufgabe, großes Bild auf Tipp. Statische Prüfung + Vitest-Regeln.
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
  const file = path.join(ROOT, rel);
  return fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
}
const ohneKommentare = (text) => text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

// Roh lesen: im Code steht accept="image/*" – ein Kommentar-Stripper würde daran stolpern.
const komponente = read("components/haushalt/FotoBeweis.tsx");
const css = ohneKommentare(read("components/haushalt/foto-beweis.css"));
const regeln = ohneKommentare(read("lib/haushalt/fotoBeweis.ts"));
const karte = ohneKommentare(read("components/TaskCard.tsx"));
const sheet = ohneKommentare(read("components/haushalt/TaskSheet.tsx"));

check("Foto-Beweis-Komponente present", /export default function FotoBeweis/.test(komponente));
check(
  "Foto bleibt lokal: IndexedDB mit localStorage-Rückfall",
  /indexedDB\.open\(FOTO_BEWEIS_DB/.test(komponente) &&
    /localStorage\.setItem/.test(komponente) &&
    /FOTO_BEWEIS_DB/.test(regeln),
);
check(
  "kein Upload: kein fetch, kein XMLHttpRequest, kein FormData im Foto-Beweis",
  !/\bfetch\s*\(/.test(komponente) &&
    !/XMLHttpRequest/.test(komponente) &&
    !/FormData/.test(komponente) &&
    !/\/api\//.test(komponente + regeln),
);
check(
  "Bild wird auf dem Gerät verkleinert (canvas, dataURL, Qualität)",
  /createElement\("canvas"\)/.test(komponente) &&
    /toDataURL\("image\/jpeg", FOTO_BEWEIS_QUALITAET\)/.test(komponente) &&
    /export const FOTO_BEWEIS_QUALITAET/.test(regeln) &&
    /export const FOTO_BEWEIS_MAX_KANTE = 1024/.test(regeln),
);
check("Dateiauswahl für Bilder vorhanden", /type="file"/.test(komponente) && /accept="image\/\*"/.test(komponente));
check(
  "Vorschau klein in der Aufgabe, groß auf Tipp",
  /data-fotobeweis-vorschau/.test(komponente) &&
    /data-fotobeweis-gross/.test(komponente) &&
    /role="dialog"/.test(komponente) &&
    /aria-modal="true"/.test(komponente) &&
    /setOffen\(true\)/.test(komponente),
);
check(
  "Schließen per Tipp, Knopf und Escape",
  /onClick=\{schliessen\}/.test(komponente) &&
    /event\.key === "Escape"/.test(komponente) &&
    />\s*Schließen\s*</.test(komponente),
);
check("Foto ist optional, kein Pflichtfeld", !/required/.test(komponente));
check(
  "in der Aufgabenkarte eingebunden (nicht für Gäste und Rückschau)",
  /import FotoBeweis from "@\/components\/haushalt\/FotoBeweis"/.test(karte) &&
    /<FotoBeweis[\s\S]{0,200}taskId=\{task\.id\}/.test(karte) &&
    /erlauben=\{[^}]*!guestTake/.test(karte) &&
    /erlauben=\{[^}]*!readOnly/.test(karte),
);
check(
  "im Aufgaben-Blatt (Handy) vor dem Erledigt-Knopf",
  /import FotoBeweis from "@\/components\/haushalt\/FotoBeweis"/.test(sheet) &&
    /<FotoBeweis taskId=\{task\.id\}[^>]*erlauben/.test(sheet) &&
    sheet.indexOf("<FotoBeweis") < sheet.indexOf("tasksheet__done"),
);
check(
  "Handy-Maße: Ziele ≥ 44 px, Schrift ≥ 16 px",
  /\.fotobeweis__vorschau\s*\{[^}]*min-width:\s*44px/.test(css) &&
    /\.fotobeweis__vorschau\s*\{[^}]*min-height:\s*44px/.test(css) &&
    /\.fotobeweis__wahl\s*\{[^}]*min-height:\s*44px/.test(css) &&
    /\.fotobeweis__bild\s*\{[^}]*width:\s*48px/.test(css) &&
    /\.fotobeweis__gross-bild\s*\{[^}]*max-width:\s*100%/.test(css) &&
    !/\.fotobeweis[^{]*\{[^}]*font-size:\s*(?:[0-9]|1[0-5])px/.test(css),
);
check(
  "Designregeln: kein :has(), kein color-mix(), kein subgrid, keine Emojis, keine Fremdfarbe",
  !/:has\(/.test(css) && !/color-mix\(/.test(css) && !/subgrid/.test(css) &&
    !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(komponente + regeln) &&
    !/#[0-9a-fA-F]{6}/.test(css.replace(/#0b0d10|#c9a227|#f2efe9|#9aa3ad|#e8c34a|#2a2f36|#3a4048|#0b0d10/g, "")),
);

const result = spawnSync("npx", ["vitest", "run", "lib/haushalt/fotoBeweis.test.ts"], {
  cwd: ROOT,
  encoding: "utf8",
  env: { ...process.env, CI: "1" },
});
const ohneFarben = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.replace(/\u001b\[[0-9;]*m/g, "");
const treffer = ohneFarben.match(/Tests\s+(\d+) passed/);
check("Vitest Foto-Beweis-Regeln grün", result.status === 0, treffer ? `${treffer[1]} Tests bestanden` : "Vitest rot");

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  if (result.status !== 0) console.error(ohneFarben.split("\n").slice(-25).join("\n"));
  process.exit(1);
}
console.log("\nW4 P9: alle Prüfungen bestanden.");
