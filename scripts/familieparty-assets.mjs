/**
 * FamilieParty-Asset-Generator.
 *
 * Start: npx tsx scripts/familieparty-assets.mjs
 *
 * Alle Farben, Strichstärken und Inhalte kommen aus lib/familieparty/design.ts.
 * Diese Datei erzeugt ausschließlich die SVGs und das Manifest; die drei
 * gelieferten Fotos (Hero, Kartenrücken, Bühne) bleiben Rasterbilder und
 * werden hier bewusst nicht erzeugt.
 */
import { existsSync } from "node:fs";
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  FP_CARD,
  FP_CARD_TYPES,
  FP_CARDS,
  FP_CURRENCIES,
  FP_ICON,
  FP_PALETTE as P,
  FP_SHOP_ITEMS,
  FP_STROKE as S,
  FP_TILE,
} from "../lib/familieparty/design.ts";

/* Viertel-Kacheln: dieselben fünf Viertel wie im Bestand, Töne aus der Palette. */
const FP_QUARTERS = [
  { id: "neckarsulm", name: "Neckarsulm", rangeLabel: "1–4", short: "Neckarsulm", motif: "viertel-neckarsulm", tone: P.brass },
  { id: "neckar", name: "Neckar & Schleuse", rangeLabel: "5–7 · 20", short: "Neckar", motif: "viertel-neckar", tone: P.creamMuted },
  { id: "heilbronn", name: "Heilbronn Mitte", rangeLabel: "8–11", short: "Heilbronn", motif: "viertel-heilbronn", tone: P.cream },
  { id: "bildung", name: "Bildung", rangeLabel: "12–15", short: "Bildung", motif: "viertel-bildung", tone: P.creamMuted },
  { id: "boeckingen", name: "Böckingen & draußen", rangeLabel: "16–19", short: "Böckingen", motif: "viertel-boeckingen", tone: P.brass },
];

const ROOT = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const OUT = path.join(ROOT, "public", "assets", "familieparty");

const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "system-ui, -apple-system, 'Segoe UI', sans-serif";

const esc = (value) =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

function svg(width, height, body, defs = "") {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" ` +
    `width="${width}" height="${height}" role="img">` +
    `<defs>${defs}</defs>${body}</svg>\n`
  );
}

/* --- Zeichen-Primitive --------------------------------------------------- */

const stroke = (d, color, w = S.motif, extra = "") =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${extra ? ` ${extra}` : ""}/>`;
const fill = (d, color, extra = "") => `<path d="${d}" fill="${color}"${extra ? ` ${extra}` : ""}/>`;
const line = (x1, y1, x2, y2, color, w = S.motif) =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
const circle = (cx, cy, r, color, w = S.motif, extra = "") =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${color}" stroke-width="${w}"${extra ? ` ${extra}` : ""}/>`;
const dot = (cx, cy, r, color) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}"/>`;
const rect = (x, y, w, h, color, sw = S.motif, rx = 6) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="none" stroke="${color}" stroke-width="${sw}"/>`;

/** Wasser: drei Wellenlinien, überall gleich gezeichnet. */
function water(x, y, w, color = P.teal, step = 26) {
  const waves = [];
  for (let offset = 0; offset < 3; offset += 1) {
    const base = y + offset * step;
    waves.push(
      stroke(
        `M ${x} ${base} q ${w / 8} -14 ${w / 4} 0 t ${w / 4} 0 t ${w / 4} 0 t ${w / 4} 0`,
        color,
        S.line,
      ),
    );
  }
  return waves.join("");
}

/** Turm-Silhouette: Körper, Dach, Fenster. */
function tower(x, y, w, h, color = P.cream, roofColor = P.wine) {
  const body = rect(x, y, w, h, color);
  const roof = fill(`M ${x - 14} ${y} L ${x + w / 2} ${y - 54} L ${x + w + 14} ${y} Z`, roofColor);
  const windows = [0.25, 0.55, 0.8]
    .map((t) => `<rect x="${x + w * 0.36}" y="${y + h * t}" width="${w * 0.28}" height="${h * 0.12}" rx="6" fill="${P.ink}"/>`)
    .join("");
  return body + roof + windows;
}

/** Haus mit Satteldach. */
function house(x, y, w, h, color = P.cream, roofColor = P.ember) {
  return (
    rect(x, y, w, h, color) +
    fill(`M ${x - 18} ${y} L ${x + w / 2} ${y - h * 0.45} L ${x + w + 18} ${y} Z`, roofColor) +
    `<rect x="${x + w * 0.38}" y="${y + h * 0.45}" width="${w * 0.24}" height="${h * 0.55}" fill="${P.ink}" opacity="0.55"/>`
  );
}

/** Schlüssel in Seitenansicht; Bart rechts. */
function key(x, y, scale = 1, color = P.brass) {
  const t = (px, py) => `${x + px * scale} ${y + py * scale}`;
  return (
    circle(x, y, 26 * scale, color, S.motif) +
    line(x, y, x + 150 * scale, y, color, S.motif) +
    `<path d="M ${t(108, 0)} L ${t(108, 34)} M ${t(132, 0)} L ${t(132, 26)}" fill="none" stroke="${color}" stroke-width="${S.motif}" stroke-linecap="round"/>`
  );
}

/** Laterne: Pfosten, Kopf, Lichtkegel. */
function lantern(x, y, h, color = P.brass, glow = P.brassBright) {
  return (
    line(x, y, x, y + h, color, S.bold) +
    `<ellipse cx="${x}" cy="${y + h}" rx="26" ry="8" fill="none" stroke="${color}" stroke-width="${S.line}"/>` +
    `<path d="M ${x - 26} ${y} L ${x - 18} ${y - 46} L ${x + 18} ${y - 46} L ${x + 26} ${y} Z" fill="${glow}" opacity="0.85"/>` +
    `<circle cx="${x}" cy="${y - 22}" r="8" fill="${P.ink}"/>` +
    stroke(`M ${x - 40} ${y - 40} L ${x} ${y - 60} L ${x + 40} ${y - 40}`, color, S.line)
  );
}

/** Straße/Pfad als Doppellinie mit Mittelstrich. */
function road(d, color = P.creamMuted) {
  return (
    stroke(d, color, S.bold) +
    stroke(d, P.inkRaised, S.line, 'stroke-dasharray="18 22"')
  );
}

/** Stern/Spark für Ereignisse. */
function spark(x, y, r, color = P.brassBright) {
  return fill(
    `M ${x} ${y - r} L ${x + r * 0.28} ${y - r * 0.28} L ${x + r} ${y} L ${x + r * 0.28} ${y + r * 0.28} L ${x} ${y + r} L ${x - r * 0.28} ${y + r * 0.28} L ${x - r} ${y} L ${x - r * 0.28} ${y - r * 0.28} Z`,
    color,
  );
}

/* --- Kartenrahmen und Muster -------------------------------------------- */

function framePath(shape, x, y, w, h) {
  if (shape === "notched") {
    const c = 54;
    return `M ${x + c} ${y} H ${x + w - c} L ${x + w} ${y + c} V ${y + h - c} L ${x + w - c} ${y + h} H ${x + c} L ${x} ${y + h - c} V ${y + c} Z`;
  }
  if (shape === "chevron") {
    const p = 46;
    return `M ${x} ${y + p} L ${x + w / 2} ${y} L ${x + w} ${y + p} V ${y + h - p} L ${x + w / 2} ${y + h} L ${x} ${y + h - p} Z`;
  }
  if (shape === "badge") {
    const r = 70;
    return `M ${x + r} ${y} H ${x + w - r} Q ${x + w} ${y} ${x + w} ${y + r} V ${y + h - r} Q ${x + w} ${y + h} ${x + w - r} ${y + h} H ${x + r} Q ${x} ${y + h} ${x} ${y + h - r} V ${y + r} Q ${x} ${y} ${x + r} ${y} Z`;
  }
  return `M ${x + 8} ${y} H ${x + w - 8} V ${y + h - 8} H ${x + 8} Z`;
}

function patternDef(kind, id, accent, accentDeep) {
  if (kind === "keyhole") {
    return (
      `<pattern id="${id}" width="64" height="64" patternUnits="userSpaceOnUse">` +
      `<circle cx="32" cy="24" r="9" fill="none" stroke="${accent}" stroke-width="1.6" opacity="0.5"/>` +
      `<path d="M 27 32 L 30 52 H 34 L 37 32 Z" fill="${accent}" opacity="0.32"/></pattern>`
    );
  }
  if (kind === "stripes") {
    return (
      `<pattern id="${id}" width="40" height="40" patternUnits="userSpaceOnUse" patternTransform="rotate(28)">` +
      `<rect width="12" height="40" fill="${accent}" opacity="0.22"/>` +
      `<rect x="24" width="5" height="40" fill="${accentDeep}" opacity="0.5"/></pattern>`
    );
  }
  if (kind === "dots") {
    return (
      `<pattern id="${id}" width="34" height="34" patternUnits="userSpaceOnUse">` +
      `<circle cx="9" cy="9" r="3.2" fill="${accent}" opacity="0.42"/>` +
      `<circle cx="26" cy="26" r="2.2" fill="${accent}" opacity="0.28"/></pattern>`
    );
  }
  return (
    `<pattern id="${id}" width="44" height="44" patternUnits="userSpaceOnUse">` +
    `<path d="M 0 0 L 44 44 M 44 0 L 0 44" stroke="${accent}" stroke-width="1.4" opacity="0.3"/>` +
    `<circle cx="22" cy="22" r="2" fill="${accentDeep}" opacity="0.55"/></pattern>`
  );
}

/** Typ-Signet: eigene Form je Kartentyp, nie nur Farbe. */
function signet(shape, x, y, accent) {
  if (shape === "notched") {
    return fill(`M ${x} ${y} H ${x + 34} L ${x + 46} ${y + 12} V ${y + 46} H ${x + 12} L ${x} ${y + 34} Z`, accent);
  }
  if (shape === "chevron") {
    return fill(`M ${x} ${y + 12} L ${x + 23} ${y} L ${x + 46} ${y + 12} V ${y + 40} L ${x + 23} ${y + 46} L ${x} ${y + 40} Z`, accent);
  }
  if (shape === "badge") {
    return `<circle cx="${x + 23}" cy="${y + 23}" r="23" fill="${accent}"/>`;
  }
  return fill(`M ${x + 4} ${y} H ${x + 42} V ${y + 46} H ${x + 4} Z`, accent) + fill(`M ${x + 14} ${y + 12} H ${x + 32} V ${y + 34} H ${x + 14} Z`, P.ink);
}

/* --- Motiv-Zeichnungen (30 eigene Bilder) -------------------------------- */

const MOTIFS = {
  museum: () =>
    fill("M 70 400 H 610 V 420 H 70 Z", P.inkRaised) +
    [0, 1, 2, 3, 4]
      .map((i) => rect(110 + i * 100, 230, 44, 170, P.cream))
      .join("") +
    fill("M 80 230 L 340 130 L 600 230 Z", P.slate) +
    stroke("M 96 230 H 584", P.brass, S.line) +
    circle(250, 340, 44, P.brass) +
    circle(250, 340, 14, P.brass, S.line) +
    stroke("M 206 340 H 150 M 330 316 L 400 300", P.brass, S.line),

  kirche: () =>
    house(120, 250, 210, 160, P.cream, P.wine) +
    tower(380, 170, 120, 240, P.cream, P.wine) +
    stroke("M 440 150 V 100 M 420 118 H 460", P.brass, S.line) +
    stroke("M 440 170 V 186", P.cream, S.line) +
    stroke("M 170 330 q 30 -40 60 0", P.wine, S.line) +
    water(90, 440, 520, P.teal, 24),

  "kirche-turm": () =>
    tower(300, 120, 150, 300, P.cream, P.slate) +
    circle(375, 210, 34, P.brass, S.line) +
    stroke("M 375 210 L 375 190 M 375 210 L 392 218", P.ink, S.line) +
    `<path d="M 250 420 q 40 -50 90 -30 q 50 20 110 -10 q 40 -18 60 10" fill="none" stroke="${P.olive}" stroke-width="${S.motif}"/>` +
    dot(230, 430, 12, P.oliveDeep) +
    dot(560, 415, 16, P.oliveDeep),

  turm: () =>
    rect(300, 180, 140, 250, P.cream) +
    [0, 1, 2, 3].map((i) => fill(`M ${298 + i * 38} 180 h 24 v -28 h -24 Z`, P.slate)).join("") +
    `<rect x="348" y="270" width="44" height="70" rx="22" fill="${P.ink}" opacity="0.6"/>` +
    water(70, 450, 620, P.teal, 22) +
    stroke("M 60 380 q 90 -30 190 0", P.olive, S.line),

  bank: () =>
    `<rect x="150" y="330" width="420" height="26" rx="8" fill="${P.brassDeep}"/>` +
    `<rect x="190" y="356" width="22" height="90" fill="${P.brassDeep}"/>` +
    `<rect x="508" y="356" width="22" height="90" fill="${P.brassDeep}"/>` +
    key(250, 300, 1.1, P.brass) +
    stroke("M 120 470 H 620", P.olive, S.line) +
    fill("M 560 470 q 26 -70 52 0 Z", P.oliveDeep),

  see: () =>
    `<ellipse cx="360" cy="350" rx="250" ry="110" fill="${P.tealDeep}"/>` +
    stroke("M 110 350 q 60 -26 120 0 t 120 0 t 120 0 t 120 0", P.teal, S.line) +
    stroke("M 180 390 q 60 -22 120 0 t 120 0 t 120 0", P.teal, S.line) +
    [0, 1, 2].map((i) => `<path d="M ${180 + i * 60} 300 q 12 -70 8 -100" fill="none" stroke="${P.olive}" stroke-width="${S.line}"/>`).join("") +
    dot(520, 430, 16, P.slate) +
    dot(560, 445, 10, P.slate) +
    key(420, 300, 0.7, P.brassDeep),

  fund: () =>
    [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
      const a = (Math.PI * 2 * i) / 8;
      return line(360 + Math.cos(a) * 120, 300 + Math.sin(a) * 90, 360 + Math.cos(a) * 190, 300 + Math.sin(a) * 150, P.brassDeep, S.line);
    }).join("") +
    circle(360, 300, 96, P.brass, S.bold) +
    key(280, 300, 1.15, P.brassBright),

  kies: () =>
    fill("M 90 430 q 90 -110 270 -90 q 190 22 250 90 Z", P.slateDeep) +
    [0, 1, 2, 3, 4, 5].map((i) => `<ellipse cx="${150 + i * 80}" cy="${400 + (i % 3) * 16}" rx="${26 - i}" ry="${12 - i * 0.6}" fill="${P.slate}"/>`).join("") +
    `<g transform="rotate(-18 360 340)">${key(280, 340, 1, P.brassDeep)}</g>` +
    water(90, 462, 560, P.teal, 20),

  hafen: () =>
    water(60, 300, 620, P.teal, 26) +
    line(180, 300, 180, 140, P.brassDeep, S.bold) +
    stroke("M 180 150 L 330 190 L 180 230", P.brass, S.bold) +
    line(430, 300, 430, 170, P.brassDeep, S.bold) +
    stroke("M 430 180 L 560 220 L 430 250", P.brass, S.bold) +
    `<ellipse cx="300" cy="330" rx="70" ry="16" fill="${P.inkRaised}" stroke="${P.brass}" stroke-width="${S.line}"/>` +
    dot(300, 318, 10, P.brassBright),

  "kai-nord": () =>
    water(40, 150, 300, P.teal, 30) +
    fill("M 250 460 L 660 250 L 700 290 L 300 500 Z", P.slate) +
    [0, 1, 2, 3, 4].map((i) => line(300 + i * 80, 470 - i * 44, 320 + i * 80, 500 - i * 44, P.slateDeep, S.line)).join("") +
    line(640, 250, 640, 160, P.brassDeep, S.line) +
    dot(640, 152, 12, P.brass),

  "kai-sued": () =>
    water(60, 140, 620, P.teal, 30) +
    fill("M 90 470 L 620 470 L 620 420 L 90 440 Z", P.slate) +
    [0, 1, 2, 3].map((i) => circle(180 + i * 120, 300, 16 + i * 4, P.brass, S.line)).join("") +
    stroke("M 150 300 H 560", P.brassDeep, S.line) +
    `<circle cx="560" cy="140" r="46" fill="${P.ember}" opacity="0.7"/>`,

  "tor-west": () =>
    fill("M 150 460 V 260 q 0 -110 210 -110 q 210 0 210 110 V 460 H 500 V 270 q 0 -50 -140 -50 q -140 0 -140 50 V 460 Z", P.slate) +
    stroke("M 150 460 V 260 q 0 -110 210 -110 q 210 0 210 110 V 460", P.brassDeep) +
    `<path d="M 300 380 H 470 M 340 340 L 300 380 L 340 420" fill="none" stroke="${P.brass}" stroke-width="${S.bold}" stroke-linecap="round" stroke-linejoin="round"/>` +
    water(90, 470, 580, P.teal, 20),

  "schleuse-ost": () =>
    water(60, 200, 620, P.teal, 40) +
    rect(170, 180, 40, 280, P.cream) +
    rect(540, 180, 40, 280, P.cream) +
    stroke("M 210 320 H 540", P.brass, S.bold) +
    [0, 1, 2].map((i) => line(250 + i * 90, 320, 250 + i * 90, 240, P.brassDeep, S.line)).join("") +
    stroke("M 170 180 H 580", P.brassDeep, S.line),

  "nacht-laterne": () =>
    fill("M 60 470 H 690 V 250 H 60 Z", P.inkRaised) +
    `<circle cx="640" cy="140" r="52" fill="${P.brassBright}" opacity="0.35"/>` +
    lantern(240, 300, 170, P.brass) +
    lantern(500, 330, 140, P.brassDeep) +
    spark(140, 150, 20, P.brassBright) +
    spark(400, 110, 14, P.creamMuted) +
    water(70, 452, 600, P.teal, 18),

  regen: () =>
    [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => {
      const x = 110 + i * 62;
      return line(x, 120 + (i % 3) * 30, x - 26, 230 + (i % 4) * 28, P.slate, S.line);
    }).join("") +
    fill("M 120 450 L 660 450 L 660 400 L 120 420 Z", P.slateDeep) +
    water(80, 460, 600, P.teal, 16) +
    lantern(560, 300, 150, P.brassDeep),

  binnenhafen: () =>
    water(60, 330, 620, P.teal, 26) +
    house(110, 190, 170, 130, P.cream, P.wine) +
    house(320, 210, 150, 110, P.cream, P.ember) +
    rect(520, 220, 120, 110, P.cream) +
    stroke("M 520 250 H 640 M 520 290 H 640", P.slateDeep, S.line) +
    `<path d="M 90 340 q 140 -50 280 0" fill="none" stroke="${P.brassDeep}" stroke-width="${S.bold}"/>` +
    `<rect x="90" y="300" width="20" height="70" fill="${P.brassDeep}"/>` +
    `<rect x="350" y="300" width="20" height="70" fill="${P.brassDeep}"/>`,

  schleuse: () =>
    rect(200, 160, 350, 280, P.cream) +
    stroke("M 200 240 H 550 M 200 360 H 550", P.slateDeep, S.line) +
    stroke("M 260 160 V 440 M 480 160 V 440", P.brassDeep, S.line) +
    `<rect x="330" y="240" width="90" height="120" fill="${P.tealDeep}"/>` +
    stroke("M 330 300 H 420 M 330 340 H 420", P.brass, S.line) +
    [0, 1, 2, 3].map((i) => line(240 + i * 24, 180, 240 + i * 24, 210, P.slate, S.hair)).join("") +
    water(120, 455, 520, P.teal, 18),

  glocke: () =>
    fill("M 230 300 q 0 -150 130 -150 q 130 0 130 150 Z", P.brass) +
    fill("M 210 300 H 520 V 320 H 210 Z", P.brassDeep) +
    circle(360, 350, 22, P.brassDeep, S.line) +
    line(360, 150, 360, 90, P.brassDeep, S.line) +
    stroke("M 360 400 q -30 40 0 60", P.creamMuted, S.line) +
    [0, 1, 2].map((i) => circle(150 + i * 210, 430, 22 + i * 6, P.olive, S.line)).join(""),

  bass: () =>
    `<path d="M 400 180 q -90 0 -90 70 q 0 60 60 60 q 40 0 40 -34 q 0 -26 -26 -26" fill="none" stroke="${P.cream}" stroke-width="${S.bold}"/>` +
    circle(384, 380, 22, P.cream, S.bold) +
    [0, 1, 2].map((i) => `<rect x="${180 + i * 120}" y="${330 - i * 30}" width="18" height="${130 + i * 30}" rx="9" fill="${P.olive}"/>`).join("") +
    stroke("M 160 440 H 560", P.oliveDeep, S.line),

  blitz: () =>
    circle(360, 290, 160, P.brass, S.bold) +
    fill("M 380 150 L 280 310 H 350 L 320 440 L 450 270 H 372 Z", P.brassBright) +
    [0, 1, 2, 3].map((i) => spark(140 + i * 150, 470, 14, P.brassDeep)).join(""),

  stoppuhr: () =>
    circle(360, 300, 150, P.cream, S.bold) +
    `<path d="M 360 300 L 452 214" fill="none" stroke="${P.ember}" stroke-width="${S.bold}" stroke-linecap="round"/>` +
    dot(360, 300, 14, P.ember) +
    [0, 1, 2, 3].map((i) => {
      const a = (Math.PI / 6) * i;
      return line(360 + Math.cos(a) * 118, 300 + Math.sin(a) * 118, 360 + Math.cos(a) * 140, 300 + Math.sin(a) * 140, P.creamMuted, S.line);
    }).join("") +
    `<rect x="330" y="120" width="60" height="26" rx="8" fill="${P.cream}"/>` +
    line(360, 146, 360, 160, P.cream, S.line),

  zahlen: () =>
    [0, 1, 2, 3, 4, 5, 6, 7, 8]
      .map((i) => {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const hot = i === 8;
        return (
          `<rect x="${170 + col * 140}" y="${150 + row * 110}" width="104" height="84" rx="12" fill="${hot ? P.brass : P.inkCard}" stroke="${P.brassDeep}" stroke-width="${S.line}"/>` +
          `<text x="${222 + col * 140}" y="${204 + row * 110}" text-anchor="middle" font-family="${SANS}" font-size="42" font-weight="700" fill="${hot ? P.ink : P.creamMuted}">${[7, 12, 24, 31, 48, 56, 63, 71, 99][i]}</text>`
        );
      })
      .join("") +
    stroke("M 150 470 H 590", P.brassDeep, S.line) +
    stroke("M 150 128 q 60 -26 120 0 t 120 0 t 120 0", P.brass, S.line),

  folge: () =>
    [0, 1, 2, 3, 4, 5, 6, 7, 8]
      .map((i) => {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const on = [0, 4, 7, 5].includes(i);
        return `<circle cx="${210 + col * 150}" cy="${170 + row * 130}" r="${on ? 34 : 24}" fill="${on ? P.moss : "none"}" stroke="${on ? P.cream : P.slate}" stroke-width="${S.line}"/>`;
      })
      .join("") +
    stroke("M 210 170 L 360 300 L 510 360 L 360 430", P.brass, S.line),

  duell: () =>
    stroke("M 140 420 L 320 240", P.brass, S.bold) +
    stroke("M 580 420 L 400 240", P.ember, S.bold) +
    `<path d="M 300 220 l 60 -60 l 60 60 l -60 60 Z" fill="${P.brassDeep}" opacity="0.8"/>` +
    spark(360, 190, 40, P.brassBright) +
    [0, 1, 2].map((i) => circle(220 + i * 140, 470, 16, P.creamMuted, S.line)).join("") +
    line(120, 460, 600, 460, P.brassDeep, S.line),

  ereignis: () =>
    `<path d="M 360 130 L 560 300 L 360 470 L 160 300 Z" fill="${P.inkCard}" stroke="${P.slate}" stroke-width="${S.bold}"/>` +
    `<text x="360" y="360" text-anchor="middle" font-family="${SERIF}" font-size="180" fill="${P.brass}">?</text>` +
    spark(180, 170, 22, P.brassBright) +
    spark(540, 430, 16, P.slate),

  shop: () =>
    fill("M 170 230 H 550 V 260 H 170 Z", P.wine) +
    [0, 1, 2, 3].map((i) => `<path d="M ${180 + i * 92} 260 q 22 34 46 0 q 22 34 46 0 Z" fill="${i % 2 ? P.wineDeep : P.ember}"/>`).join("") +
    rect(180, 300, 360, 150, P.cream) +
    stroke("M 180 350 H 540", P.slateDeep, S.line) +
    `<rect x="250" y="370" width="70" height="60" rx="8" fill="${P.brass}" opacity="0.5"/>` +
    `<path d="M 430 340 l 40 0 l -20 44 Z" fill="${P.brassDeep}"/>` +
    line(430, 340, 430, 310, P.brassDeep, S.line),

  nacht: () =>
    fill("M 60 470 H 690 V 220 H 60 Z", P.inkRaised) +
    `<path d="M 470 150 a 90 90 0 1 0 70 150 a 70 70 0 1 1 -70 -150 Z" fill="${P.brassBright}" opacity="0.85"/>` +
    spark(180, 180, 16, P.cream) +
    spark(260, 240, 10, P.creamMuted) +
    spark(620, 120, 12, P.cream) +
    `<path d="M 80 400 q 120 -60 240 -10 q 120 50 260 -20" fill="none" stroke="${P.olive}" stroke-width="${S.motif}"/>` +
    lantern(300, 330, 120, P.brassDeep) +
    water(70, 455, 600, P.teal, 16),

  gabelung: () =>
    road("M 360 470 L 360 330") +
    road("M 360 330 q -10 -90 -150 -160") +
    road("M 360 330 q 10 -90 150 -160") +
    circle(360, 330, 26, P.brass, S.bold) +
    `<path d="M 210 170 l 40 -20 M 510 170 l -40 -20" stroke="${P.brass}" stroke-width="${S.bold}" stroke-linecap="round"/>` +
    spark(360, 300, 18, P.brassBright),

  finale: () =>
    fill("M 150 470 H 600 V 200 H 150 Z", P.tealDeep) +
    stroke("M 150 200 H 600 V 470", P.brass, S.bold) +
    stroke("M 375 200 V 470 M 150 300 H 600", P.brassDeep, S.line) +
    [0, 1, 2].map((i) => `<g transform="translate(${220 + i * 120} 360) rotate(-24)">${key(0, 0, 0.5, P.brass)}</g>`).join("") +
    water(170, 480, 420, P.teal, 16),

  zielmarke: () =>
    circle(360, 300, 120, P.brass, S.bold) +
    circle(360, 300, 70, P.brassDeep, S.line) +
    dot(360, 300, 26, P.ember) +
    line(360, 300, 360, 470, P.brassDeep, S.bold) +
    `<path d="M 360 150 l 90 40 l -90 40 Z" fill="${P.ember}"/>` +
    [0, 1, 2].map((i) => spark(180 + i * 180, 440, 12, P.brass)).join(""),
};

function motifMarkup(id, card) {
  const draw = MOTIFS[card.motif];
  if (typeof draw !== "function") {
    throw new Error(`Unbekanntes Motiv: ${card.motif}`);
  }
  return `<g data-motif="${card.motif}" clip-path="url(#clip-${id})">${draw()}</g>`;
}

/* --- Karten -------------------------------------------------------------- */

function wrapText(text, maxChars) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length > maxChars && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function textLines(
  lines,
  x,
  y,
  size,
  leading,
  color,
  font = SERIF,
  weight = "400",
  anchor = "start",
  maxWidth = 0,
) {
  return lines
    .map((entry, index) => {
      // Lange Titel duerfen nicht aus der Karte laufen: geschaetzte Breite
      // pruefen und den Text sonst auf die Innenbreite stauchen.
      const estimated = String(entry).length * size * 0.55;
      const fit =
        maxWidth > 0 && estimated > maxWidth
          ? ` textLength="${maxWidth}" lengthAdjust="spacingAndGlyphs"`
          : "";
      return `<text x="${x}" y="${y + index * leading}" font-family="${font}" font-size="${size}" font-weight="${weight}" fill="${color}" text-anchor="${anchor}"${fit}>${esc(entry)}</text>`;
    })
    .join("");
}

function buildCard(card) {
  const type = FP_CARD_TYPES[card.type];
  const id = card.id;
  const W = FP_CARD.width;
  const H = FP_CARD.height;

  const outer = framePath(type.shape, 22, 22, W - 44, H - 44);
  const inner = framePath(type.shape, 52, 52, W - 104, H - 104);

  const motifBox = { x: 74, y: 74, w: W - 148, h: 452 };
  const defs =
    patternDef(type.pattern, `pat-${id}`, type.accent, type.accentDeep) +
    `<clipPath id="clip-${id}"><rect x="${motifBox.x}" y="${motifBox.y}" width="${motifBox.w}" height="${motifBox.h}" rx="16"/></clipPath>`;

  const titleLines = wrapText(card.name, 24).slice(0, 2);
  const effectLines = wrapText(card.effect, 42).slice(0, 4);
  const valueText =
    card.taler !== null
      ? `${card.taler} Taler`
      : card.key === "golden"
        ? "1 goldener Schlüssel"
        : card.key === "haus"
          ? "1 Hausschlüssel"
          : card.key === "rostig"
            ? "1 rostiger Schlüssel"
            : type.label;

  const body = [
    `<rect width="${W}" height="${H}" fill="${P.inkCard}"/>`,
    `<path d="${outer}" fill="${P.inkRaised}" stroke="${type.accent}" stroke-width="${S.frame}"/>`,
    `<path d="${inner}" fill="none" stroke="${P.brassDeep}" stroke-width="${S.line}"/>`,
    // Motivzone
    `<g data-zone="motif">`,
    `<rect x="${motifBox.x}" y="${motifBox.y}" width="${motifBox.w}" height="${motifBox.h}" rx="16" fill="url(#pat-${id})"/>`,
    `<rect x="${motifBox.x}" y="${motifBox.y}" width="${motifBox.w}" height="${motifBox.h}" rx="16" fill="none" stroke="${P.brassDeep}" stroke-width="${S.line}"/>`,
    motifMarkup(id, card),
    `</g>`,
    // Typ-Signet (Form, nicht nur Farbe)
    signet(type.shape, 96, 96, type.accent),
    // Kicker + Titel
    `<g data-zone="title">`,
    textLines([card.kicker.toUpperCase()], 74, 566, 24, 26, type.accent, SANS, "600"),
    textLines(titleLines, 74, 624, 52, 56, P.cream, SERIF, "700", "start", W - 148),
    `</g>`,
    // Wirkung
    `<g data-zone="effect">`,
    line(74, 726, W - 74, 726, P.brassDeep, S.hair),
    textLines(effectLines, 74, 772, 30, 38, P.creamMuted, SANS, "400", "start", W - 148),
    `</g>`,
    // Wert / Taler
    `<g data-zone="value">`,
    `<rect x="74" y="884" width="${W - 148}" height="56" rx="28" fill="${P.ink}" opacity="0.55" stroke="${type.accent}" stroke-width="${S.line}"/>`,
    textLines([valueText], 100, 921, 28, 28, P.cream, SANS, "600"),
    `<text x="${W - 100}" y="921" text-anchor="end" font-family="${SANS}" font-size="22" fill="${type.accent}">${esc(type.label)}</text>`,
    `</g>`,
    // Typ als Text für Screenreader
    `<desc>${esc(`${type.label}: ${card.name}. ${card.effect} Wert: ${valueText}.`)}</desc>`,
  ].join("");

  return svg(W, H, body, defs);
}

/* --- Kartenrücken -------------------------------------------------------- */

function buildCardBack({ overlay }) {
  const W = FP_CARD.width;
  const H = FP_CARD.height;
  const defs =
    `<pattern id="back-vine" width="120" height="120" patternUnits="userSpaceOnUse">` +
    `<path d="M 10 110 q 30 -60 60 -40 q 30 20 40 -30" fill="none" stroke="${P.brass}" stroke-width="1.6" opacity="0.4"/>` +
    `<circle cx="34" cy="66" r="4" fill="${P.brass}" opacity="0.5"/></pattern>`;

  const frame =
    `<path d="${framePath("notched", 36, 36, W - 72, H - 72)}" fill="none" stroke="${P.brass}" stroke-width="${S.frame}"/>` +
    `<path d="${framePath("notched", 68, 68, W - 136, H - 136)}" fill="none" stroke="${P.brassDeep}" stroke-width="${S.line}"/>` +
    `<path d="M 375 150 L 600 500 L 375 850 L 150 500 Z" fill="none" stroke="${P.brass}" stroke-width="${S.line}"/>` +
    `<path d="M 375 200 L 550 500 L 375 800 L 200 500 Z" fill="none" stroke="${P.brassDeep}" stroke-width="${S.hair}"/>` +
    [0, 1, 2, 3]
      .map((corner) => {
        const x = corner % 2 === 0 ? 120 : W - 120;
        const y = corner < 2 ? 120 : H - 120;
        return `<g transform="translate(${x} ${y})"><path d="M -40 20 q 40 -60 80 -20" fill="none" stroke="${P.brass}" stroke-width="${S.line}"/><circle cx="-6" cy="-8" r="5" fill="${P.brass}"/></g>`;
      })
      .join("");

  const signetBlock =
    `<circle cx="375" cy="500" r="126" fill="none" stroke="${P.brass}" stroke-width="${S.bold}"/>` +
    `<circle cx="375" cy="470" r="30" fill="none" stroke="${P.brassBright}" stroke-width="${S.motif}"/>` +
    `<path d="M 355 492 L 365 580 H 385 L 395 492 Z" fill="${P.brassBright}" opacity="0.9"/>` +
    `<g transform="translate(215 520) rotate(-12)">${key(0, 0, 0.62, P.brassDeep)}</g>` +
    `<g transform="translate(430 640) rotate(168)">${key(0, 0, 0.54, P.brassDeep)}</g>` +
    `<ellipse cx="375" cy="640" rx="46" ry="14" fill="${P.brassDeep}" opacity="0.85"/>`;

  const background = overlay
    ? ""
    : `<rect width="${W}" height="${H}" fill="${P.teal}"/>` +
      `<rect width="${W}" height="${H}" fill="url(#back-vine)"/>` +
      `<rect x="20" y="20" width="${W - 40}" height="${H - 40}" rx="26" fill="none" stroke="${P.tealDeep}" stroke-width="${S.bold}"/>`;

  const body =
    background +
    frame +
    (overlay ? "" : signetBlock) +
    `<desc>${esc("FamilieParty-Kartenrücken: Doppelrahmen, Mittelraute, Schlüsselloch.")}</desc>`;

  return svg(W, H, body, defs);
}

/* --- Shop-Icons ---------------------------------------------------------- */

const SHOP_MOTIFS = {
  fahrkarte: () =>
    `<rect x="52" y="86" width="152" height="84" rx="10" fill="${P.inkCard}" stroke="${P.cream}" stroke-width="${S.motif}"/>` +
    `<circle cx="70" cy="128" r="8" fill="${P.inkRaised}" stroke="${P.cream}" stroke-width="${S.line}"/>` +
    `<circle cx="186" cy="128" r="8" fill="${P.inkRaised}" stroke="${P.cream}" stroke-width="${S.line}"/>` +
    line(96, 112, 160, 112, P.brass, S.line) +
    line(96, 144, 140, 144, P.brassDeep, S.line),

  taschenlampe: () =>
    `<rect x="100" y="90" width="56" height="110" rx="18" fill="${P.slateDeep}" stroke="${P.cream}" stroke-width="${S.motif}"/>` +
    `<path d="M 96 90 L 160 90 L 176 52 L 80 52 Z" fill="${P.brass}" stroke="${P.cream}" stroke-width="${S.motif}"/>` +
    `<path d="M 80 46 L 40 20 M 176 46 L 216 20" stroke="${P.brassBright}" stroke-width="${S.line}" stroke-linecap="round"/>` +
    line(128, 132, 128, 176, P.brass, S.line),

  wuerfel: () =>
    `<path d="M 128 54 L 204 96 L 128 138 L 52 96 Z" fill="${P.cream}" stroke="${P.ink}" stroke-width="${S.line}"/>` +
    `<path d="M 52 96 L 128 138 L 128 210 L 52 168 Z" fill="${P.creamMuted}" stroke="${P.ink}" stroke-width="${S.line}"/>` +
    `<path d="M 204 96 L 128 138 L 128 210 L 204 168 Z" fill="${P.brass}" stroke="${P.ink}" stroke-width="${S.line}"/>` +
    dot(128, 96, 8, P.ink) +
    dot(96, 132, 7, P.ink) +
    dot(160, 132, 7, P.ink) +
    dot(128, 180, 7, P.ink),

  funkgeraet: () =>
    `<rect x="62" y="108" width="132" height="98" rx="12" fill="${P.slateDeep}" stroke="${P.cream}" stroke-width="${S.motif}"/>` +
    line(150, 108, 186, 40, P.brass, S.line) +
    dot(186, 38, 6, P.brassBright) +
    `<rect x="78" y="126" width="62" height="34" rx="6" fill="${P.ink}" stroke="${P.brassDeep}" stroke-width="${S.line}"/>` +
    circle(160, 176, 12, P.brass, S.line) +
    `<path d="M 200 96 q 22 -20 0 -40" fill="none" stroke="${P.brassBright}" stroke-width="${S.line}"/>` +
    `<path d="M 214 108 q 34 -30 0 -64" fill="none" stroke="${P.brassDeep}" stroke-width="${S.line}"/>`,

  bootsschluessel: () =>
    `<path d="M 60 156 q 48 54 128 54 q 46 0 64 -20" fill="none" stroke="${P.cream}" stroke-width="${S.motif}"/>` +
    `<path d="M 88 156 V 200" stroke="${P.cream}" stroke-width="${S.motif}"/>` +
    `<g transform="translate(112 96) rotate(20)">${key(0, 0, 0.66, P.brass)}</g>` +
    water(48, 214, 168, P.teal, 14),

  brezel: () =>
    `<path d="M 128 208 q -76 -20 -76 -92 q 0 -60 60 -60 q 46 0 16 52 q -26 44 20 44 q 56 0 56 -56 q 0 -40 -40 -40" fill="none" stroke="${P.brassBright}" stroke-width="${S.bold}" stroke-linecap="round"/>` +
    dot(96, 106, 9, P.creamMuted) +
    dot(158, 154, 8, P.creamMuted) +
    dot(70, 152, 7, P.creamMuted),

  stadtplan: () =>
    `<path d="M 46 96 L 104 74 L 176 96 L 214 74 L 214 178 L 176 200 L 104 178 L 46 200 Z" fill="${P.cream}" stroke="${P.ink}" stroke-width="${S.line}"/>` +
    `<path d="M 104 74 V 178 M 176 96 V 200" stroke="${P.creamMuted}" stroke-width="${S.line}"/>` +
    `<path d="M 66 168 q 40 -50 62 -30 q 30 26 68 -34" fill="none" stroke="${P.ember}" stroke-width="${S.motif}" stroke-dasharray="10 8"/>` +
    circle(196, 106, 10, P.ember, S.line),

  armband: () =>
    `<path d="M 78 96 q -30 60 4 110 q 34 50 96 30" fill="none" stroke="${P.wine}" stroke-width="18" stroke-linecap="round"/>` +
    `<path d="M 78 96 q -30 60 4 110 q 34 50 96 30" fill="none" stroke="${P.ember}" stroke-width="${S.line}" stroke-dasharray="6 10"/>` +
    `<rect x="150" y="150" width="62" height="58" rx="10" fill="${P.brass}" stroke="${P.ink}" stroke-width="${S.line}"/>` +
    `<text x="181" y="192" text-anchor="middle" font-family="${SERIF}" font-size="34" font-weight="700" fill="${P.ink}">B</text>`,

  marke: () =>
    circle(128, 128, 76, P.brass, S.bold) +
    circle(128, 128, 60, P.brassDeep, S.line) +
    `<path d="M 84 152 V 108 q 0 -26 44 -26 q 44 0 44 26 V 152" fill="none" stroke="${P.ink}" stroke-width="${S.motif}"/>` +
    line(84, 152, 172, 152, P.ink, S.motif) +
    dot(128, 120, 7, P.brassBright),
};

function buildShopIcon(item) {
  const draw = SHOP_MOTIFS[item.motif];
  if (typeof draw !== "function") throw new Error(`Unbekanntes Shop-Motiv: ${item.motif}`);
  const size = FP_ICON.width;
  const body =
    `<rect width="${size}" height="${size}" fill="none"/>` +
    circle(size / 2, size / 2, 116, P.brass, S.bold) +
    circle(size / 2, size / 2, 100, P.inkRaised, S.line) +
    `<ellipse cx="${size / 2}" cy="196" rx="56" ry="12" fill="${P.ink}" opacity="0.55"/>` +
    `<g data-motif="${item.motif}">${draw()}</g>` +
    `<desc>${esc(`${item.name}: ${item.effect} Preis ${item.price} Taler.`)}</desc>`;
  return svg(size, size, body);
}

/* --- Taler und Schlüssel ------------------------------------------------- */

const CURRENCY_MOTIFS = {
  taler: () =>
    circle(128, 128, 84, P.brass, S.bold) +
    circle(128, 128, 68, P.brassDeep, S.line) +
    `<text x="128" y="160" text-anchor="middle" font-family="${SERIF}" font-size="96" font-weight="700" fill="${P.brassBright}">1</text>` +
    [0, 1, 2, 3, 4, 5].map((i) => {
      const a = (Math.PI * 2 * i) / 6 - Math.PI / 2;
      return line(128 + Math.cos(a) * 74, 128 + Math.sin(a) * 74, 128 + Math.cos(a) * 88, 128 + Math.sin(a) * 88, P.brassDeep, S.line);
    }).join(""),

  "key-haus": () => key(54, 128, 0.9, P.cream) + `<text x="196" y="212" text-anchor="middle" font-family="${SERIF}" font-size="42" font-weight="700" fill="${P.brass}">1</text>`,
  "key-golden": () => key(54, 128, 0.9, P.brassBright) + `<text x="196" y="212" text-anchor="middle" font-family="${SERIF}" font-size="42" font-weight="700" fill="${P.brass}">1</text>`,
  "key-rostig": () => key(54, 128, 0.9, P.ember) + `<text x="196" y="212" text-anchor="middle" font-family="${SERIF}" font-size="42" font-weight="700" fill="${P.brass}">1</text>`,
};

function buildCurrency(currency) {
  const draw = CURRENCY_MOTIFS[currency.motif];
  if (typeof draw !== "function") throw new Error(`Unbekanntes Währungsmotiv: ${currency.motif}`);
  const body =
    `<g data-motif="${currency.motif}">${draw()}</g>` +
    `<desc>${esc(`${currency.name}. ${currency.note}`)}</desc>`;
  return svg(FP_ICON.width, FP_ICON.height, body);
}

/* --- Viertel-Kacheln ----------------------------------------------------- */

const TILE_SHAPES = {
  mitte: "M 60 140 L 140 60 L 340 60 L 420 140 L 420 340 L 340 420 L 140 420 L 60 340 Z",
  sued: "M 40 150 q 60 -50 120 0 t 120 0 t 120 0 t 60 0 V 400 q -60 50 -120 0 t -120 0 t -120 0 t -60 0 Z",
  heilbronn: "M 240 40 L 440 240 L 240 440 L 40 240 Z",
  boeckingen: "M 40 100 L 240 40 L 440 100 L 440 380 L 240 440 L 40 380 Z",
  horkheim: "M 40 140 H 100 V 80 H 160 V 140 H 220 V 80 H 280 V 140 H 340 V 80 H 400 V 140 H 440 V 340 H 40 Z",
};

const TILE_PATTERNS = {
  mitte: (tone) =>
    `<pattern id="tile-mitte" width="40" height="46" patternUnits="userSpaceOnUse">` +
    `<path d="M 20 0 L 40 12 L 40 34 L 20 46 L 0 34 L 0 12 Z" fill="none" stroke="${tone}" stroke-width="1.6" opacity="0.45"/></pattern>`,
  sued: (tone) =>
    `<pattern id="tile-sued" width="48" height="32" patternUnits="userSpaceOnUse">` +
    `<path d="M 0 16 q 12 -14 24 0 t 24 0" fill="none" stroke="${tone}" stroke-width="1.8" opacity="0.5"/></pattern>`,
  heilbronn: (tone) =>
    `<pattern id="tile-heilbronn" width="40" height="40" patternUnits="userSpaceOnUse">` +
    `<path d="M 20 0 L 40 20 L 20 40 L 0 20 Z" fill="none" stroke="${tone}" stroke-width="1.6" opacity="0.5"/></pattern>`,
  boeckingen: (tone) =>
    `<pattern id="tile-boeckingen" width="44" height="28" patternUnits="userSpaceOnUse">` +
    `<path d="M 0 22 L 11 6 L 22 22 L 33 6 L 44 22" fill="none" stroke="${tone}" stroke-width="1.8" opacity="0.5"/></pattern>`,
  horkheim: (tone) =>
    `<pattern id="tile-horkheim" width="56" height="26" patternUnits="userSpaceOnUse">` +
    `<path d="M 0 24 H 56 M 0 12 H 28 M 28 24 V 12" fill="none" stroke="${tone}" stroke-width="1.6" opacity="0.5"/></pattern>`,
};

function buildTile(quarter) {
  const W = FP_TILE.width;
  const H = FP_TILE.height;
  const key = quarter.id.split("-").pop();
  const shape = TILE_SHAPES[key] ?? TILE_SHAPES.mitte;
  const pattern = TILE_PATTERNS[key] ?? TILE_PATTERNS.mitte;
  const defs = pattern(quarter.tone);
  const patternId = `tile-${key}`;
  const body =
    `<rect width="${W}" height="${H}" fill="none"/>` +
    `<path d="${shape}" fill="${P.inkRaised}" stroke="${P.brass}" stroke-width="${S.bold}"/>` +
    `<path d="${shape}" fill="url(#${patternId})"/>` +
    `<path d="${shape}" fill="none" stroke="${quarter.tone}" stroke-width="${S.line}" opacity="0.8"/>` +
    `<text x="240" y="200" text-anchor="middle" font-family="${SERIF}" font-size="96" font-weight="700" fill="${P.cream}">${quarter.rangeLabel}</text>` +
    `<text x="240" y="256" text-anchor="middle" font-family="${SANS}" font-size="30" fill="${P.creamMuted}">${esc(quarter.name)}</text>` +
    `<text x="240" y="300" text-anchor="middle" font-family="${SANS}" font-size="22" fill="${P.brass}" letter-spacing="3">VIERTEL ${esc(quarter.short.toUpperCase())}</text>` +
    `<desc>${esc(`Viertel ${quarter.name}, Felder ${quarter.rangeLabel}.`)}</desc>`;
  return svg(W, H, body, defs);
}

/* --- Manifest ------------------------------------------------------------ */

const USED_WHERE = {
  schluessel:
    "vorgesehen: Schlüsselfeld-Karte am TV; heute nur im Kartenstapel (Einbindung folgt)",
  rennen:
    "im Einsatz: Album-Reihe am TV nach dem Minispiel, Zuordnung über den Minispiel-Titel",
  uebung:
    "im Einsatz: Album-Reihe am TV nach dem Minispiel, Zuordnung über den Minispiel-Titel",
  sonder:
    "vorgesehen: Sonderfeld-Übersicht am TV (noch keine Einbaustelle)",
};

function buildManifest(files) {
  return {
    generatedBy: "scripts/familieparty-assets.mjs",
    command: "npx tsx scripts/familieparty-assets.mjs",
    source: "lib/familieparty/design.ts",
    palette: P,
    stroke: S,
    photos: [
      {
        file: "keyart-mainmenu.jpg",
        purpose: "Hero im Hauptmenü",
        usedWhere: "im Einsatz: Hero der Komponente FamiliePartyMainMenu",
        raster: true,
        delivered: existsSync(path.join(OUT, "keyart-mainmenu.jpg")),
      },
      {
        file: "card-back.jpg",
        purpose: "Kartenrücken der Handkarten (3:4)",
        usedWhere: "im Einsatz: Kartenrücken in FamiliePartyCard (faceDown), Rahmen aus card-back-frame.svg",
        raster: true,
        delivered: existsSync(path.join(OUT, "card-back.jpg")),
      },
      {
        file: "backdrop-neckar.jpg",
        purpose: "Bühne unter dem Brett",
        usedWhere: "im Einsatz: Hintergrund von .fp-board (app/familieparty.css)",
        raster: true,
        delivered: existsSync(path.join(OUT, "backdrop-neckar.jpg")),
      },
    ],
    files,
  };
}

/* --- Lauf ---------------------------------------------------------------- */

async function main() {
  for (const group of ["cards", "shop", "currency", "tiles"]) {
    await rm(path.join(OUT, group), { recursive: true, force: true });
    await mkdir(path.join(OUT, group), { recursive: true });
  }

  const files = [];

  for (const card of FP_CARDS) {
    const file = `cards/${card.id}.svg`;
    await writeFile(path.join(OUT, file), buildCard(card), "utf8");
    files.push({
      file,
      name: card.name,
      size: `${FP_CARD.width}×${FP_CARD.height}`,
      purpose: `${FP_CARD_TYPES[card.type].label} „${card.name}“: ${card.effect}`,
      usedWhere: USED_WHERE[card.type],
      type: card.type,
      motif: card.motif,
    });
  }

  await writeFile(path.join(OUT, "card-back.svg"), buildCardBack({ overlay: false }), "utf8");
  files.push({
    file: "card-back.svg",
    name: "Kartenrücken",
    size: `${FP_CARD.width}×${FP_CARD.height}`,
    purpose: "Vektor-Kartenrücken mit Doppelrahmen, Mittelraute und Schlüsselloch, vollständig ohne Foto",
    usedWhere: "vorgesehen: Rückseite der Handkarten am Handy im 3:4-Format (Einbindung folgt)",
    type: "back",
    motif: "card-back",
  });

  await writeFile(path.join(OUT, "card-back-frame.svg"), buildCardBack({ overlay: true }), "utf8");
  files.push({
    file: "card-back-frame.svg",
    name: "Kartenrücken-Rahmen",
    size: `${FP_CARD.width}×${FP_CARD.height}`,
    purpose: "Transparentes Rahmen-Overlay, das über das Foto card-back.jpg gelegt wird",
    usedWhere: "vorgesehen: Rahmen-Overlay über card-back.jpg am Handy (Einbindung folgt)",
    type: "back",
    motif: "card-back-frame",
  });

  for (const item of FP_SHOP_ITEMS) {
    const file = `shop/${item.id}.svg`;
    await writeFile(path.join(OUT, file), buildShopIcon(item), "utf8");
    files.push({
      file,
      name: item.name,
      size: `${FP_ICON.width}×${FP_ICON.height}`,
      purpose: `Shop-Icon „${item.name}“ für ${item.price} Taler: ${item.effect}`,
      usedWhere: "vorgesehen: Shop-Liste mit Preis und Wirkung (Einbindung folgt)",
      type: "shop",
      motif: item.motif,
    });
  }

  for (const currency of FP_CURRENCIES) {
    const file = `currency/${currency.id}.svg`;
    await writeFile(path.join(OUT, file), buildCurrency(currency), "utf8");
    files.push({
      file,
      name: currency.name,
      size: `${FP_ICON.width}×${FP_ICON.height}`,
      purpose: `Währungs-Icon „${currency.name}“ mit Wert 1 (${currency.note})`,
      usedWhere: "vorgesehen: Taler- und Schlüsselzähler in TV-HUD und Handy-Kopfzeile (Einbindung folgt)",
      type: "currency",
      motif: currency.motif,
    });
  }

  for (const quarter of FP_QUARTERS) {
    const file = `tiles/${quarter.id}.svg`;
    await writeFile(path.join(OUT, file), buildTile(quarter), "utf8");
    files.push({
      file,
      name: quarter.name,
      size: `${FP_TILE.width}×${FP_TILE.height}`,
      purpose: `Feldkachel für das Viertel ${quarter.name}, Felder ${quarter.rangeLabel}`,
      usedWhere: "im Einsatz: TV-Brett, Viertel-Emblem in der Legende (app/familieparty.css)",
      type: "tile",
      motif: quarter.motif,
    });
  }

  await writeFile(path.join(OUT, "manifest.json"), `${JSON.stringify(buildManifest(files), null, 2)}\n`, "utf8");

  const counts = files.reduce((acc, entry) => {
    acc[entry.type] = (acc[entry.type] ?? 0) + 1;
    return acc;
  }, {});
  console.log(`FamilieParty-Assets: ${files.length} SVG-Dateien`);
  console.log(JSON.stringify(counts, null, 2));
  console.log(`Ausgabe: ${OUT}`);
}

await main();
