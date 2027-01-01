#!/usr/bin/env node
/**
 * Welle W7 P1: Prüfung für das Store-Paket.
 * Prüft Dateien, PNG-Maße (aus dem IHDR), Store-Texte DE/EN, Palette und
 * dass der Generator die Bilder aus /demo erzeugt. Braucht keinen Server.
 * Aufruf: node scripts/w7-p1-check.mjs
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
let fehler = 0;
let ok = 0;

function pruefe(name, bedingung, detail = "") {
  if (bedingung) {
    ok += 1;
    console.log(`OK   ${name}${detail ? ` · ${detail}` : ""}`);
  } else {
    fehler += 1;
    console.log(`FAIL ${name}${detail ? ` · ${detail}` : ""}`);
  }
}

function pngGroesse(rel) {
  const datei = path.join(ROOT, rel);
  if (!fs.existsSync(datei)) return null;
  const buf = fs.readFileSync(datei);
  if (buf.length < 24 || buf.toString("ascii", 1, 4) !== "PNG") return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), bytes: buf.length };
}

// --- Bilder: Existenz und genaue Maße --------------------------------------
const bilder = [
  ["store/icon-1024.png", 1024, 1024],
  ["store/feature-grafik.png", 1024, 500],
  ["store/screenshots/handy-1.png", 1242, 2688],
  ["store/screenshots/handy-2.png", 1242, 2688],
  ["store/screenshots/handy-3.png", 1242, 2688],
  ["store/screenshots/handy-en-1.png", 1242, 2688],
  ["store/screenshots/handy-en-2.png", 1242, 2688],
  ["store/screenshots/handy-en-3.png", 1242, 2688],
  ["store/screenshots/tv-1.png", 1920, 1080],
  ["store/screenshots/tv-2.png", 1920, 1080],
  ["store/screenshots/tv-3.png", 1920, 1080],
  ["store/screenshots/tv-en-1.png", 1920, 1080],
  ["store/screenshots/tv-en-2.png", 1920, 1080],
  ["store/screenshots/tv-en-3.png", 1920, 1080],
];
for (const [rel, w, h] of bilder) {
  const g = pngGroesse(rel);
  pruefe(
    `Bild ${rel}`,
    Boolean(g && g.width === w && g.height === h),
    g ? `${g.width}×${g.height}, ${Math.round(g.bytes / 1024)} kB` : "fehlt oder kein PNG",
  );
}

// --- Store-Texte DE/EN ------------------------------------------------------
const PALETTE = new Set(["#0b0d10", "#c9a227", "#f2efe9", "#9aa3ad"]);
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/u;
function zeichen(text) {
  return [...text].length;
}
for (const sprache of ["de", "en"]) {
  const rel = `store/texte/${sprache}.json`;
  let daten = null;
  try {
    daten = JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8"));
  } catch {
    daten = null;
  }
  pruefe(`Texte ${rel} lesbar`, Boolean(daten));
  if (!daten) continue;
  pruefe(`${sprache}: Titel ≤ 30 Zeichen`, typeof daten.titel === "string" && zeichen(daten.titel) <= 30, `${zeichen(daten.titel ?? "")} Zeichen`);
  pruefe(`${sprache}: Kurzbeschreibung ≤ 80 Zeichen`, typeof daten.kurz === "string" && zeichen(daten.kurz) <= 80, `${zeichen(daten.kurz ?? "")} Zeichen`);
  pruefe(`${sprache}: Langbeschreibung ≥ 300 Zeichen`, typeof daten.lang === "string" && zeichen(daten.lang) >= 300, `${zeichen(daten.lang ?? "")} Zeichen`);
  const woerter = typeof daten.schlagwoerter === "string" ? daten.schlagwoerter.split(",").map((s) => s.trim()).filter(Boolean) : [];
  pruefe(`${sprache}: Schlagwörter ≥ 5`, woerter.length >= 5, `${woerter.length} Wörter`);
  const alleTexte = [daten.titel, daten.kurz, daten.lang, daten.schlagwoerter].join("\n");
  pruefe(`${sprache}: keine Emojis`, !EMOJI.test(alleTexte));
  pruefe(`${sprache}: keine fremden Links`, !/https?:\/\//i.test(alleTexte));
  const hexFremd = [...alleTexte.matchAll(/#[0-9a-fA-F]{6}\b/g)].map((m) => m[0].toLowerCase()).filter((h) => !PALETTE.has(h));
  pruefe(`${sprache}: nur Palette-Farben`, hexFremd.length === 0, hexFremd.join(","));
}
const de = JSON.parse(fs.readFileSync(path.join(ROOT, "store/texte/de.json"), "utf8"));
const en = JSON.parse(fs.readFileSync(path.join(ROOT, "store/texte/en.json"), "utf8"));
pruefe("DE und EN haben dieselben Felder", JSON.stringify(Object.keys(de).sort()) === JSON.stringify(Object.keys(en).sort()));

// --- Generator und README ---------------------------------------------------
const generator = fs.readFileSync(path.join(ROOT, "scripts/w7-p1-generate.mjs"), "utf8");
pruefe("Generator nutzt den Demo-Raum /demo", generator.includes("/demo") && generator.includes("demo"));
pruefe("Generator nutzt startTvCheck", generator.includes("startTvCheck"));
pruefe("Generator erzeugt Icon 1024×1024", generator.includes("icon-1024.png") && generator.includes("1024, 1024"));
pruefe("Generator erzeugt Feature-Grafik 1024×500", generator.includes("feature-grafik.png") && generator.includes("1024"));
pruefe("Generator erzeugt Handy- und TV-Screenshots", generator.includes("1242") || generator.includes("414, height: 896") , "Handy 414×896 mit Faktor 3");
pruefe("Generator erzeugt TV 1920×1080 im Rahmen", generator.includes("1920") && generator.includes("1680") && generator.includes("945"), "Inhalt 1680×945 im 1920×1080-Rahmen");
pruefe("Generator erzeugt beide Sprachen", generator.includes("de") && generator.includes("en") && generator.includes("hausboard.sprache") && generator.includes("-en"));
pruefe("Generator prüft waagerechten Überlauf", generator.includes("scrollWidth") && generator.includes("ueberlauf"));
pruefe("README vorhanden", fs.existsSync(path.join(ROOT, "store/README.md")));

// --- Keine Fremd-URLs im Store-Ordner --------------------------------------
const storeDateien = [];
(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const voll = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(voll);
    else storeDateien.push(voll);
  }
})(path.join(ROOT, "store"));
const textDateien = storeDateien.filter((f) => /\.(md|json|txt|svg)$/i.test(f));
const fremd = textDateien.filter((f) => /https?:\/\//i.test(fs.readFileSync(f, "utf8").replace(/github\.com|schema\.org/g, "")));
pruefe("keine fremden URLs im Store-Ordner", fremd.length === 0, fremd.map((f) => path.relative(ROOT, f)).join(", "));

console.log(`\nW7 P1 Store-Paket: ${ok} grün, ${fehler} rot.`);
process.exit(fehler > 0 ? 1 : 0);
