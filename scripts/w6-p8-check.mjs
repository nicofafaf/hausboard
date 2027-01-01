#!/usr/bin/env node
/**
 * W6 P8: Prüft Icons, Splashscreens und Logos.
 *
 *  - alle PNG-Größen werden aus dem IHDR-Kopf gelesen (kein Raten)
 *  - Maskable-Icon: Marke liegt in der sicheren Fläche (mittlere 80 %)
 *  - Palette: dunkler Grund #0b0d10, Marke in Messing #c9a227
 *  - Logos in drei Größen auf dunklem und hellem Grund, Kontrast ≥ 4,5:1
 *  - keine externen URLs in den Brand-SVGs
 *
 * Aufruf: node scripts/w6-p8-check.mjs   (Exit 0 = grün)
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const ROOT = process.cwd();
const ICONS = path.join(ROOT, "public", "icons");
const BRAND = path.join(ROOT, "public", "brand");
const W6BRAND = path.join(BRAND, "w6");
const SHOTS = path.join(ROOT, "screenshots", "w6");

const FARBEN = {
  grund: "#0b0d10",
  messing: "#c9a227",
  messingHellgrund: "#7a5f12",
  warm: "#f2efe9",
};

const results = [];
let fehler = 0;
function pruefe(name, ok, info = "") {
  results.push({ name, ok, info });
  if (!ok) fehler += 1;
}

/** Liest Breite/Höhe aus dem PNG-IHDR. */
function pngGroesse(datei) {
  const buf = fs.readFileSync(datei);
  if (buf.length < 24 || buf.toString("ascii", 1, 4) !== "PNG") return null;
  return { breite: buf.readUInt32BE(16), hoehe: buf.readUInt32BE(20) };
}

/** Dekodiert ein einfaches PNG (8 Bit, RGB/RGBA, kein Interlace) zu Pixeln. */
function pngPixel(datei) {
  const buf = fs.readFileSync(datei);
  let pos = 8;
  let breite = 0;
  let hoehe = 0;
  let farbtyp = 0;
  const idat = [];
  while (pos < buf.length) {
    const laenge = buf.readUInt32BE(pos);
    const typ = buf.toString("ascii", pos + 4, pos + 8);
    const start = pos + 8;
    if (typ === "IHDR") {
      breite = buf.readUInt32BE(start);
      hoehe = buf.readUInt32BE(start + 4);
      farbtyp = buf[start + 9];
    } else if (typ === "IDAT") {
      idat.push(buf.subarray(start, start + laenge));
    } else if (typ === "IEND") break;
    pos = start + laenge + 4;
  }
  const kanaele = farbtyp === 6 ? 4 : farbtyp === 2 ? 3 : 0;
  if (!kanaele) return null;
  const roh = zlib.inflateSync(Buffer.concat(idat));
  const stride = breite * kanaele;
  const out = Buffer.alloc(breite * hoehe * kanaele);
  for (let y = 0; y < hoehe; y += 1) {
    const filter = roh[y * (stride + 1)];
    const zeile = roh.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x += 1) {
      const a = x >= kanaele ? out[y * stride + x - kanaele] : 0;
      const b = y > 0 ? out[(y - 1) * stride + x] : 0;
      const c = x >= kanaele && y > 0 ? out[(y - 1) * stride + x - kanaele] : 0;
      let wert = zeile[x];
      if (filter === 1) wert += a;
      else if (filter === 2) wert += b;
      else if (filter === 3) wert += (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        wert += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      out[y * stride + x] = wert & 0xff;
    }
  }
  const px = (x, y) => {
    const i = (y * breite + x) * kanaele;
    return [out[i], out[i + 1], out[i + 2], kanaele === 4 ? out[i + 3] : 255];
  };
  return { breite, hoehe, px };
}

function hexRgb(hex) {
  const h = hex.replace("#", "");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function luminanz([r, g, b]) {
  const lin = (v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function kontrast(a, b) {
  const l1 = luminanz(hexRgb(a));
  const l2 = luminanz(hexRgb(b));
  const hell = Math.max(l1, l2);
  const dunkel = Math.min(l1, l2);
  return (hell + 0.05) / (dunkel + 0.05);
}

function nahe(a, b, toleranz = 12) {
  return Math.abs(a[0] - b[0]) <= toleranz && Math.abs(a[1] - b[1]) <= toleranz && Math.abs(a[2] - b[2]) <= toleranz;
}

// 1. Icons: Größen aus dem IHDR
const iconSoll = [
  ["icon-192.png", 192],
  ["icon-512.png", 512],
  ["icon-maskable-512.png", 512],
  ["apple-touch-icon.png", 180],
  ["favicon-16.png", 16],
  ["favicon-32.png", 32],
  ["favicon-48.png", 48],
];
for (const [datei, groesse] of iconSoll) {
  const p = path.join(ICONS, datei);
  const g = fs.existsSync(p) ? pngGroesse(p) : null;
  pruefe(`Icon ${datei} ${groesse}x${groesse}`, Boolean(g && g.breite === groesse && g.hoehe === groesse), g ? `${g.breite}x${g.hoehe}` : "fehlt");
}
const appIcon = pngGroesse(path.join(ROOT, "app", "icon.png"));
pruefe("App-Icon app/icon.png 512x512", Boolean(appIcon && appIcon.breite === 512 && appIcon.hoehe === 512), appIcon ? `${appIcon.breite}x${appIcon.hoehe}` : "fehlt");

// 2. Splashscreens: vorhanden, deckend dunkel
for (const [datei, b, h] of [
  ["splash-1170x2532.png", 1170, 2532],
  ["splash-1284x2778.png", 1284, 2778],
  ["splash-1290x2796.png", 1290, 2796],
]) {
  const p = path.join(ICONS, datei);
  const g = fs.existsSync(p) ? pngGroesse(p) : null;
  pruefe(`Splash ${datei}`, Boolean(g && g.breite === b && g.hoehe === h), g ? `${g.breite}x${g.hoehe}` : "fehlt");
}
const splashPx = pngPixel(path.join(ICONS, "splash-1170x2532.png"));
pruefe(
  "Splash Grund #0b0d10",
  Boolean(splashPx && nahe(splashPx.px(8, 8), hexRgb(FARBEN.grund), 6)),
  splashPx ? `Pixel(8,8)=${splashPx.px(8, 8).slice(0, 3).join(",")}` : "nicht lesbar",
);

// 3. Palette + Maskable-Sicherheitszone aus den Pixeln
const maskPx = pngPixel(path.join(ICONS, "icon-maskable-512.png"));
if (maskPx) {
  const ecken = [maskPx.px(2, 2), maskPx.px(509, 2), maskPx.px(2, 509), maskPx.px(509, 509)];
  pruefe(
    "Maskable: Ecken deckend #0b0d10",
    ecken.every((p) => p[3] === 255 && nahe(p, hexRgb(FARBEN.grund), 6)),
    ecken.map((p) => p.slice(0, 3).join(",")).join(" | "),
  );
  // Bounding-Box der Marke (Pixels, die nicht Grundfarbe sind)
  let minX = maskPx.breite;
  let maxX = -1;
  let minY = maskPx.hoehe;
  let maxY = -1;
  let messingPixel = 0;
  for (let y = 0; y < maskPx.hoehe; y += 1) {
    for (let x = 0; x < maskPx.breite; x += 1) {
      const p = maskPx.px(x, y);
      if (!nahe(p, hexRgb(FARBEN.grund), 10)) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        if (nahe(p, hexRgb(FARBEN.messing), 24)) messingPixel += 1;
      }
    }
  }
  const rand = Math.round(maskPx.breite * 0.1); // sichere Fläche: mittlere 80 %
  const sicher = minX >= rand && maxX <= maskPx.breite - 1 - rand && minY >= rand && maxY <= maskPx.hoehe - 1 - rand;
  pruefe(
    "Maskable: Marke in sicherer Fläche (80 %)",
    sicher,
    `Marke x ${minX}..${maxX}, y ${minY}..${maxY}; sicher ${rand}..${maskPx.breite - 1 - rand}`,
  );
  pruefe("Maskable: Marke in Messing #c9a227", messingPixel > 2000, `${messingPixel} Messing-Pixel`);
} else {
  pruefe("Maskable lesbar", false, "kein RGBA-PNG");
}

const iconPx = pngPixel(path.join(ICONS, "icon-512.png"));
if (iconPx) {
  const mitte = iconPx.px(256, 256);
  pruefe("Icon 512: Grund #0b0d10", nahe(mitte, hexRgb(FARBEN.grund), 6), mitte.slice(0, 3).join(","));
} else {
  pruefe("Icon 512 lesbar", false, "kein RGBA-PNG");
}

// 4. Logos in drei Größen, dunkel und hell
const logoMasse = { klein: [64, 64], mittel: [320, 96], gross: [640, 192] };
for (const [name, [b, h]] of Object.entries(logoMasse)) {
  for (const grund of ["dunkel", "hell"]) {
    const svg = path.join(W6BRAND, `logo-${name}-${grund}.svg`);
    const png = path.join(SHOTS, `logo-${name}-${grund}.png`);
    const svgDa = fs.existsSync(svg);
    const g = svgDa ? pngGroesse(png) : null;
    pruefe(`Logo ${name} ${grund}: SVG`, svgDa, path.relative(ROOT, svg));
    pruefe(`Logo ${name} ${grund}: PNG`, Boolean(g && g.breite >= b && g.hoehe >= h), g ? `${g.breite}x${g.hoehe}` : "fehlt");
    if (svgDa) {
      const text = fs.readFileSync(svg, "utf8");
      pruefe(
        `Logo ${name} ${grund}: SVG-Maße`,
        text.includes(`width="${b}"`) && text.includes(`height="${h}"`) && text.includes(`viewBox="0 0 ${b} ${h}"`),
        `${b}x${h}`,
      );
      pruefe(`Logo ${name} ${grund}: keine externen URLs`, !/https?:\/\//.test(text.replace(/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, "")), "");
    }
  }
}

// 5. Kontraste (gerechnet, nicht geschätzt)
const kontraste = [
  ["Marke Messing auf dunklem Grund", FARBEN.messing, FARBEN.grund],
  ["Wortmarke warm auf dunklem Grund", FARBEN.warm, FARBEN.grund],
  ["Marke dunkles Messing auf hellem Grund", FARBEN.messingHellgrund, FARBEN.warm],
  ["Wortmarke dunkel auf hellem Grund", FARBEN.grund, FARBEN.warm],
];
for (const [name, vg, bg] of kontraste) {
  const wert = kontrast(vg, bg);
  pruefe(`Kontrast ${name} ≥ 4,5:1`, wert >= 4.5, `${wert.toFixed(2)}:1 (${vg} auf ${bg})`);
}

// 6. Manifest zeigt auf vorhandene Icons
const manifestQuelle = fs.readFileSync(path.join(ROOT, "app", "manifest.ts"), "utf8");
for (const datei of ["icon-192.png", "icon-512.png", "icon-maskable-512.png"]) {
  pruefe(
    `Manifest verweist auf ${datei}`,
    manifestQuelle.includes(`/icons/${datei}`) && fs.existsSync(path.join(ICONS, datei)),
    "",
  );
}
pruefe("Manifest: purpose maskable", manifestQuelle.includes('purpose: "maskable"'), "");
pruefe("Manifest: theme #0b0d10", manifestQuelle.includes('"#0b0d10"'), "");

// 7. Keine fremden URLs in den Brand-SVGs
for (const datei of fs.readdirSync(BRAND).filter((f) => f.endsWith(".svg"))) {
  const text = fs.readFileSync(path.join(BRAND, datei), "utf8").replace(/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, "");
  pruefe(`Brand ${datei}: lokal`, !/https?:\/\//.test(text), "");
}

for (const r of results) console.log(`${r.ok ? "OK  " : "FAIL"} ${r.name}${r.info ? ` – ${r.info}` : ""}`);
const fehlend = results.filter((r) => !r.ok).length;
console.log(`\nW6 P8: ${results.length - fehlend}/${results.length} Prüfungen grün.`);
if (fehler > 0) {
  console.error(`\n${fehler} Fehler.`);
  process.exit(1);
}
