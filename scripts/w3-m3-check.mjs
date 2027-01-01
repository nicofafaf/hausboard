#!/usr/bin/env node
/**
 * Welle W3 – Paket M3: Editor fürs Handy, Foto-Vorschlag auf dem Gerät,
 * Speicherung als JSON (Familie und Gäste).
 * Abnahme (messbar): Server-Action speichert nur JSON mit Versionsfeld,
 * Gastfiguren liegen am Spieler im Raum, Foto-Verarbeitung nutzt Canvas und
 * analysiereFoto ohne Netzwerk, Editor hat 9+2 Regler mit Schritt 0,05 und
 * Touchziele ≥ 44 px / Schrift ≥ 16 px in der CSS, keine `:has()`/`color-mix()`/
 * Subgrid/Emojis, Tests grün.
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

const editor = read("components/figur/FigurWerkstatt.tsx");
const css = read("app/(shell)/figur/figur-werkstatt.css") + read("app/figur-w3.css");
const actions = read("lib/figurActions.ts");
const migration = read("prisma/migrations/20270101120000_figur_werkstatt/migration.sql");
const repo = read("lib/repo.ts");
const schema = read("prisma/schema.prisma");
const editorCode = ohneKommentare(editor);
const cssCode = ohneKommentare(css);

check("Editor nutzt 9 Kopf- und 2 Körper-Regler aus dem Modell", /KOPF_REGELN\.map\(/.test(editor) && /KOERPER_REGELN\.map\(/.test(editor) && /KOPF_REGELN/.test(read("lib/figur/typen.ts")));
check("Reglerbereich -1..1 mit Schritt 0,05", /min=\{-1\}/.test(editor) && /max=\{1\}/.test(editor) && /step=\{0\.05\}/.test(editor));
check("3D-Vorschau oben, Kategorien und Regler darunter", editor.indexOf("fw__buehne") > 0 && editor.indexOf("fw__leiste") > editor.indexOf("fw__buehne") && editor.indexOf("fw__panel") > editor.indexOf("fw__leiste"));
check("Kategorien: Gesicht, Körper, Haare, Bart, Brille, Kleidung, Grundgesichter, Foto", ["gesicht", "koerper", "haare", "bart", "brille", "kleidung", "gesichter", "foto"].every((id) => editor.includes(`id: "${id}"`)));
check("12 Grundgesichter als Presets", /GRUNDGESICHTER\.map\(/.test(editor) && (read("lib/figur/presets.ts").match(/^\s*preset\($/gm) ?? []).length === 12);
check("Zufallsbutton vorhanden", /zufallsFigur\(\)/.test(editor) && /data-zufall/.test(editor));
check("Foto-Vorschlag sofort übernommen, ein Tipp macht rückgängig, kein Bestätigungsdialog", /wendeFotoVorschlagAn\(alt, vorschlag\)/.test(editor) && /data-undo/.test(editor) && /rueckgaengig/.test(editor) && !/confirm\(|window\.alert|dialog/i.test(editorCode));
check("Foto bleibt auf dem Gerät: Canvas, kein Netzwerk, kein Speichern", /createElement\("canvas"\)/.test(editor) && /getImageData/.test(editor) && /analysiereFoto\(/.test(editor) && !/\bfetch\s*\(|XMLHttpRequest|sendBeacon|new FormData|WebSocket|\.upload|upload\(/i.test(editorCode));
check("Foto wird nicht in den Zustand oder die Speicherung geschrieben", !/data:image|base64/.test(editorCode) && !/data:image|base64/.test(actions));
check("Speichern als JSON mit Versionsfeld (Person)", /serialisiereFigur\(figur\)/.test(actions) && /savePersonFigur\(/.test(actions) && /figurJson/.test(repo));
check("Gäste ohne Konto werden genauso gespeichert (Spieler im Raum)", /saveGastFigurAction/.test(actions) && /setPlayerFigur\(/.test(actions));
check("Datenbankmigration für figurJson", /ADD COLUMN "figurJson" TEXT/.test(migration) && /figurJson\s+String\?/.test(schema));
check("Handy-Touchziele ≥ 44 px", /min-height:\s*44px/.test(cssCode) && /min-height:\s*48px/.test(cssCode) && /height:\s*44px/.test(cssCode));
check("Handy-Schrift ≥ 16 px", !/font-size:\s*(1[0-5]|[0-9])px/.test(cssCode) && /font-size:\s*16px/.test(cssCode));
check("Designregeln: kein :has(), kein color-mix(), kein Subgrid, keine Emojis, kein Blau/Neon", !/:has\(/.test(cssCode) && !/color-mix\(/.test(cssCode) && !/subgrid/.test(cssCode) && !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(editorCode) && !/#[0-9a-f]{3,6}/i.test(editorCode.match(/#(?:00f|0000ff|1e90ff|3b82f6|2563eb)/gi)?.join("") ?? ""));
check("prefers-reduced-motion beachtet", /prefers-reduced-motion/.test(cssCode));

const result = spawnSync("npx", ["vitest", "run", "lib/figur/figur.test.ts", "lib/figur/posen.test.ts", "lib/figur/m3.test.ts"], {
  cwd: ROOT,
  encoding: "utf8",
  env: { ...process.env, CI: "1" },
});
const ohneFarben = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.replace(/\u001b\[[0-9;]*m/g, "");
const treffer = ohneFarben.match(/Tests\s+(\d+) passed/);
check("Vitest M1–M3 grün", result.status === 0, treffer ? `${treffer[1]} Tests bestanden` : "Vitest rot");

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  if (result.status !== 0) console.error(ohneFarben.split("\n").slice(-25).join("\n"));
  process.exit(1);
}
console.log("\nW3 M3: alle Prüfungen bestanden.");
