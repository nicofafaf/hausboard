#!/usr/bin/env node
/**
 * W6 P8: Icons, Splashscreens und Logos in der Palette erzeugen.
 *
 * Quelle sind die reinen SVG-Marken in public/brand/ (Haus-Linien in Messing,
 * Wortmarke als Linienzüge – keine Schriftart nötig). Dieses Skript rendert
 * daraus alle PNG-Größen mit sharp. Es braucht kein Netz und keine Fremdmarken.
 *
 * Aufruf: node scripts/w6-p8-generate.mjs
 * Ausgabe:
 *  - public/icons/icon-192.png, icon-512.png, icon-maskable-512.png,
 *    apple-touch-icon.png, favicon-16/32/48.png
 *  - app/icon.png (512)
 *  - public/brand/w6/logo-{klein,mittel,gross}-{dunkel,hell}.svg
 *  - screenshots/w6/logo-{klein,mittel,gross}-{dunkel,hell}.png
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const ICONS = path.join(ROOT, "public", "icons");
const BRAND = path.join(ROOT, "public", "brand");
const W6BRAND = path.join(BRAND, "w6");
const SHOTS = path.join(ROOT, "screenshots", "w6");
fs.mkdirSync(W6BRAND, { recursive: true });
fs.mkdirSync(SHOTS, { recursive: true });

export const FARBEN = {
  grund: "#0b0d10",
  messing: "#c9a227",
  messingHellgrund: "#7a5f12",
  warm: "#f2efe9",
};

/** Marke: 24×24 Raster, Linien mit runden Enden. */
const MARK_PFADE = [
  "M3.5 11.5 L12 4 L20.5 11.5",
  "M6 10.5 V20 H18 V10.5",
  "M9 14.25 H15",
  "M9 17.25 H15",
];

function markGruppe(x, y, scale, farbe) {
  const pfade = MARK_PFADE.map(
    (d) =>
      `<path d="${d}" fill="none" stroke="${farbe}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>`,
  ).join("");
  return `<g transform="translate(${x} ${y}) scale(${scale})">${pfade}</g>`;
}

/** Wortmarke „HausBoard" aus public/brand/hausboard-wordmark.svg (152×32, Linien). */
function wortmarkeGruppe(x, y, scale, farbe) {
  const quelle = fs.readFileSync(path.join(BRAND, "hausboard-wordmark.svg"), "utf8");
  const innen = quelle.replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
  const pfade = (innen.match(/<path\b[^>]*\/>/g) ?? []).map((tag) =>
    tag.replace(/stroke="#[0-9a-fA-F]{3,8}"/, `stroke="${farbe}"`),
  );
  return `<g transform="translate(${x} ${y}) scale(${scale})">${pfade.join("")}</g>`;
}

function svgLogo(b) {
  const { breite, hoehe, mark, wort, markFarbe, textFarbe } = b;
  const teile = [markGruppe(mark.x, mark.y, mark.scale, markFarbe)];
  if (wort) teile.push(wortmarkeGruppe(wort.x, wort.y, wort.scale, textFarbe));
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${breite}" height="${hoehe}" viewBox="0 0 ${breite} ${hoehe}" fill="none" role="img" aria-label="HausBoard">` +
    `<title>HausBoard</title>${teile.join("")}</svg>\n`
  );
}

/** Drei Größen, je für dunklen und hellen Grund. */
export const LOGOS = {
  klein: {
    breite: 64,
    hoehe: 64,
    mark: { x: 8, y: 8, scale: 2 },
    wort: null,
  },
  mittel: {
    breite: 320,
    hoehe: 96,
    mark: { x: 8, y: 24, scale: 2 },
    wort: { x: 72, y: 25.6, scale: 1.4 },
  },
  gross: {
    breite: 640,
    hoehe: 192,
    mark: { x: 16, y: 48, scale: 4 },
    wort: { x: 144, y: 51.2, scale: 2.8 },
  },
};

function logoVarianten(basis) {
  return {
    dunkel: {
      ...basis,
      markFarbe: FARBEN.messing,
      textFarbe: FARBEN.warm,
      grund: FARBEN.grund,
    },
    hell: {
      ...basis,
      markFarbe: FARBEN.messingHellgrund,
      textFarbe: FARBEN.grund,
      grund: FARBEN.warm,
    },
  };
}

async function rendereSvg(svg, breite, hoehe, ziel, hintergrund = null) {
  let bild = sharp(Buffer.from(svg), { density: 384 }).resize(breite, hoehe, { fit: "contain" });
  if (hintergrund) bild = bild.flatten({ background: hintergrund });
  await bild.png({ compressionLevel: 9 }).toFile(ziel);
}

async function main() {
  // 1. App-Icons aus den Brand-SVGs
  const iconSvg = fs.readFileSync(path.join(ICONS, "icon.svg"), "utf8");
  const maskSvg = fs.readFileSync(path.join(ICONS, "icon-maskable.svg"), "utf8");
  await rendereSvg(iconSvg, 192, 192, path.join(ICONS, "icon-192.png"));
  await rendereSvg(iconSvg, 512, 512, path.join(ICONS, "icon-512.png"));
  await rendereSvg(iconSvg, 512, 512, path.join(ROOT, "app", "icon.png"));
  await rendereSvg(maskSvg, 512, 512, path.join(ICONS, "icon-maskable-512.png"));
  // Apple-Touch: deckend quadratisch, Marke innerhalb der sicheren Fläche.
  await rendereSvg(maskSvg, 180, 180, path.join(ICONS, "apple-touch-icon.png"));
  for (const groesse of [16, 32, 48]) {
    await rendereSvg(iconSvg, groesse, groesse, path.join(ICONS, `favicon-${groesse}.png`));
  }

  // 2. Logos in drei Größen, dunkel und hell (SVG + PNG)
  for (const [name, basis] of Object.entries(LOGOS)) {
    for (const [grund, variante] of Object.entries(logoVarianten(basis))) {
      const svg = svgLogo(variante);
      fs.writeFileSync(path.join(W6BRAND, `logo-${name}-${grund}.svg`), svg);
      // PNG mit etwas Rand auf dem jeweiligen Grund, damit die Kante sauber ist.
      const randX = Math.round(variante.breite * 0.05);
      const randY = Math.round(variante.hoehe * 0.18);
      const b = variante.breite + randX * 2;
      const h = variante.hoehe + randY * 2;
      const png = path.join(SHOTS, `logo-${name}-${grund}.png`);
      await sharp(Buffer.from(svg), { density: 384 })
        .resize(variante.breite, variante.hoehe, { fit: "contain" })
        .extend({ top: randY, bottom: randY, left: randX, right: randX, background: variante.grund })
        .flatten({ background: variante.grund })
        .png({ compressionLevel: 9 })
        .toFile(png);
      console.log(`Logo ${name} ${grund}: ${variante.breite}×${variante.hoehe} → ${path.relative(ROOT, png)} (${b}×${h})`);
    }
  }
  console.log("W6 P8: Icons und Logos erzeugt.");
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
