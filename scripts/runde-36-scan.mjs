#!/usr/bin/env node
/**
 * Runde 36 – Farb-Scan für Welle 6 (Spiele, FamilieParty, Restfarben).
 *
 *   node scripts/runde-36-scan.mjs [--json pfad]
 *
 * Zwei Zahlen, beide müssen 0 sein:
 *   1. oldHits: alte Blau-/Türkis-/Neon-Werte (rgba wie in Runde 35 gezählt)
 *      in allen CSS-Dateien unter app/ und components/.
 *   2. strictForeign: Farben außerhalb der vier Palettenwerte
 *      #0b0d10, #c9a227, #f2efe9, #9aa3ad in den Welle-6-Dateien
 *      (Flächen als rgba dieser vier Farben).
 */
import fs from "node:fs";
import path from "node:path";

const PALETTE = ["#0b0d10", "#c9a227", "#f2efe9", "#9aa3ad"];
const PALETTE_RGB = [
  [11, 13, 16],
  [201, 162, 39],
  [242, 239, 233],
  [154, 163, 173],
];

function walk(dir, ext, list = []) {
  if (!fs.existsSync(dir)) return list;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".next") continue;
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(p, ext, list);
    else if (p.endsWith(ext)) list.push(p);
  }
  return list;
}

function stripComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, "");
}

function isOldBlueTealNeon(r, g, b) {
  const blueish = b > r + 25 && b > g + 5 && b > 60;
  const turquoise = g > 180 && b > 140 && r < 160;
  const neon = r > 215 && g > 180 && b < 90 && !(r >= 195 && r <= 210 && g >= 155 && g <= 170 && b >= 30 && b <= 50);
  const isGray = r === 154 && g === 163 && b === 173;
  return (blueish || turquoise || neon) && !isGray;
}

const allCss = [...walk("app", ".css"), ...walk("components", ".css")].sort();
const oldByFile = {};
let oldHits = 0;

for (const file of allCss) {
  const raw = stripComments(fs.readFileSync(file, "utf8"));
  let n = 0;
  for (const m of raw.matchAll(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/g)) {
    if (isOldBlueTealNeon(Number(m[1]), Number(m[2]), Number(m[3]))) n += 1;
  }
  for (const m of raw.matchAll(/#([0-9a-fA-F]{6})\b/g)) {
    const hex = m[0].toLowerCase();
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    if (isOldBlueTealNeon(r, g, b)) n += 1;
  }
  if (n > 0) {
    oldByFile[file] = n;
    oldHits += n;
  }
}

const moduleCss = walk("components/familieparty", ".css");
const strictFiles = new Set(
  [
    "app/familieparty.css",
    "app/spiele/welt/welt.css",
    "app/familieparty/brett/brett.css",
    "app/tv/familieparty/familieparty-tv.css",
    "app/globals.css",
    "app/design/tokens.css",
    "components/ui/hb/hb.css",
    "app/mein-verlauf/mein-verlauf.css",
    "components/settings/passkeySettings.css",
    "app/handy-welle5.css",
    "app/handy-welle6.css",
    "components/kisten/kisten.css",
    "app/wochenpack.css",
    ...moduleCss,
  ].filter((f) => fs.existsSync(f)),
);

const strictByFile = {};
let strictForeign = 0;
const rgbOk = (r, g, b) => PALETTE_RGB.some(([pr, pg, pb]) => pr === r && pg === g && pb === b);

for (const file of [...strictFiles].sort()) {
  const raw = stripComments(fs.readFileSync(file, "utf8"));
  const hits = [];
  for (const m of raw.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
    const token = m[0].toLowerCase();
    const base =
      token.length === 4
        ? `#${token[1]}${token[1]}${token[2]}${token[2]}${token[3]}${token[3]}`
        : token.slice(0, 7);
    if (!PALETTE.includes(base)) {
      hits.push({ color: token, line: raw.slice(0, m.index).split("\n").length });
    }
  }
  for (const m of raw.matchAll(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*[\d.]+)?\s*\)/g)) {
    const [r, g, b] = [Number(m[1]), Number(m[2]), Number(m[3])];
    if (!rgbOk(r, g, b)) {
      hits.push({ color: `rgb(${r}, ${g}, ${b})`, line: raw.slice(0, m.index).split("\n").length });
    }
  }
  if (hits.length > 0) {
    strictByFile[file] = hits;
    strictForeign += hits.length;
  }
}

const report = {
  cssFiles: allCss.length,
  oldHits,
  oldByFile,
  strictFiles: strictFiles.size,
  strictForeign,
  strictByFile,
};

const jsonIdx = process.argv.indexOf("--json");
if (jsonIdx !== -1 && process.argv[jsonIdx + 1]) {
  fs.writeFileSync(process.argv[jsonIdx + 1], JSON.stringify(report, null, 2));
}

console.log(`CSS-Dateien: ${report.cssFiles}`);
console.log(`Alte Blau-/Türkis-/Neon-Werte: ${oldHits}`);
for (const [file, n] of Object.entries(oldByFile)) console.log(`  ${String(n).padStart(2)}  ${file}`);
console.log(`Palette streng (${strictFiles.size} Dateien): ${strictForeign} Fremdfarben`);
for (const [file, hits] of Object.entries(strictByFile)) {
  const uniq = [...new Set(hits.map((h) => h.color))].slice(0, 8).join(", ");
  console.log(`  ${String(hits.length).padStart(3)}  ${file}  [${uniq}]`);
}
process.exit(oldHits === 0 && strictForeign === 0 ? 0 : 1);
