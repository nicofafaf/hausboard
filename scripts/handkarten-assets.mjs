/**
 * Erzeugt die 12 Handkarten-SVGs (128×128).
 *
 * Start: npx tsx scripts/handkarten-assets.mjs
 * Die Daten kommen aus `lib/familieparty/handkarten.ts`; hier steht nur die
 * Zeichnung. Kein Text außer Name, Kosten und Zeitpunkt, damit die Karte auch
 * am Handy in einem Griff lesbar bleibt.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FP_HANDKARTEN } from "../lib/familieparty/design.ts";

const ROOT = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const OUT = path.join(ROOT, "public", "assets", "familieparty", "hand");

const SANS = "system-ui, -apple-system, 'Segoe UI', sans-serif";
const SERIF = "Georgia, 'Times New Roman', serif";

const esc = (value) =>
  String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

const FARBEN = {
  schritt: "#7fd1b9",
  "taler-geben": "#f0c36a",
  "taler-nehmen": "#e08a6a",
  position: "#8fb8f0",
  schutz: "#a6d48c",
  zoll: "#c8a97e",
  "extra-wurf": "#d8a6f0",
};

function glyph(card) {
  const farbe = FARBEN[card.wirkung] ?? "#f4ead6";
  const strich = `fill="none" stroke="${farbe}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"`;
  switch (card.wirkung) {
    case "schritt":
      return `<path d="M38 56 H82 M70 44 L84 56 L70 68" ${strich}/>`;
    case "taler-geben":
      return `<circle cx="64" cy="56" r="20" ${strich}/><path d="M64 46 V66 M54 56 H74" ${strich}/>`;
    case "taler-nehmen":
      return `<circle cx="64" cy="56" r="20" ${strich}/><path d="M54 56 H74" ${strich}/>`;
    case "position":
      return `<path d="M48 40 V72 M36 60 L48 72 L60 60" ${strich}/><path d="M80 72 V40 M68 52 L80 40 L92 52" ${strich}/>`;
    case "schutz":
      return `<path d="M64 32 L86 42 V58 C86 72 76 80 64 84 C52 80 42 72 42 58 V42 Z" ${strich}/><path d="M54 56 L62 64 L76 48" ${strich}/>`;
    case "zoll":
      return `<path d="M40 78 V50 M64 78 V50 M88 78 V50 M32 44 H96 M32 78 H96" ${strich}/><path d="M64 36 L64 44" ${strich}/>`;
    case "extra-wurf":
      return `<rect x="42" y="34" width="44" height="44" rx="8" ${strich}/><circle cx="54" cy="46" r="3" fill="${farbe}"/><circle cx="74" cy="46" r="3" fill="${farbe}"/><circle cx="64" cy="56" r="3" fill="${farbe}"/><circle cx="54" cy="66" r="3" fill="${farbe}"/><circle cx="74" cy="66" r="3" fill="${farbe}"/>`;
    default:
      return "";
  }
}

function build(card) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128" role="img" aria-label="${esc(card.name)}">
  <rect width="128" height="128" rx="14" fill="#0f1620"/>
  <rect x="3" y="3" width="122" height="122" rx="11" fill="none" stroke="${FARBEN[card.wirkung] ?? "#c8a97e"}" stroke-width="3"/>
  <rect x="14" y="14" width="100" height="4" rx="2" fill="${FARBEN[card.wirkung] ?? "#c8a97e"}"/>
  <text x="64" y="30" text-anchor="middle" font-family="${SANS}" font-size="9" letter-spacing="1.2" fill="#c8a97e">AKTIONSKARTE</text>
  ${glyph(card)}
  <text x="64" y="100" text-anchor="middle" font-family="${SERIF}" font-size="12" fill="#f4ead6">${esc(card.name)}</text>
  <circle cx="104" cy="112" r="11" fill="#1b2634" stroke="#c8a97e" stroke-width="2"/>
  <text x="104" y="116" text-anchor="middle" font-family="${SANS}" font-size="11" font-weight="700" fill="#f0c36a">${card.kosten}</text>
  <text x="16" y="116" font-family="${SANS}" font-size="8" fill="#a9b6c4">${card.zeit === "vorwurf" ? "VOR DEM WURF" : "NACH DEM WURF"}</text>
</svg>
`;
}

await mkdir(OUT, { recursive: true });
for (const card of FP_HANDKARTEN) {
  await writeFile(path.join(OUT, `${card.id}.svg`), build(card), "utf8");
}
console.log(`Handkarten: ${FP_HANDKARTEN.length} SVGs in ${OUT}`);
