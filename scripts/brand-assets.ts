/**
 * Erzeugt alle Marken-Assets der Welle V aus dem handgezeichneten SVG in
 * `lib/brand/marke.ts`. Keine Fremdbilder, keine KI-Bilder.
 *
 *   npm run brand:assets
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import {
  BRAND_COLORS,
  appIconSvg,
  fullLogoSvg,
  markSvg,
  ogLogoSvg,
  splashSvg,
  wordmarkSvg,
} from "../lib/brand/marke";

const ROOT = process.cwd();
const BRAND = path.join(ROOT, "public", "brand");
const ICONS = path.join(ROOT, "public", "icons");
const OG = path.join(ROOT, "public", "og");
fs.mkdirSync(BRAND, { recursive: true });
fs.mkdirSync(ICONS, { recursive: true });
fs.mkdirSync(OG, { recursive: true });

function write(file: string, content: string | Buffer) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

async function png(svg: string, file: string, width?: number, height?: number) {
  let image = sharp(Buffer.from(svg), { density: 384 });
  if (width && height) image = image.resize(width, height, { fit: "fill" });
  const buffer = await image.png({ compressionLevel: 9 }).toBuffer();
  write(file, buffer);
  return buffer;
}

function ico(entries: { size: number; png: Buffer }[]): Buffer {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(entries.length, 4);
  const dir = Buffer.alloc(entries.length * 16);
  let offset = 6 + dir.length;
  entries.forEach((entry, index) => {
    const base = index * 16;
    dir.writeUInt8(entry.size >= 256 ? 0 : entry.size, base);
    dir.writeUInt8(entry.size >= 256 ? 0 : entry.size, base + 1);
    dir.writeUInt8(0, base + 2);
    dir.writeUInt8(0, base + 3);
    dir.writeUInt16LE(1, base + 4);
    dir.writeUInt16LE(32, base + 6);
    dir.writeUInt32LE(entry.png.length, base + 8);
    dir.writeUInt32LE(offset, base + 12);
    offset += entry.png.length;
  });
  return Buffer.concat([header, dir, ...entries.map((entry) => entry.png)]);
}

async function main() {
  // 1) SVG-Quellen
  write(path.join(BRAND, "hausboard-full.svg"), fullLogoSvg());
  write(path.join(BRAND, "hausboard-mark.svg"), markSvg({ color: BRAND_COLORS.brass }));
  write(path.join(BRAND, "hausboard-mark-light.svg"), markSvg({ color: BRAND_COLORS.light }));
  write(path.join(BRAND, "hausboard-mark-dark.svg"), markSvg({ color: BRAND_COLORS.dark }));
  write(path.join(BRAND, "hausboard-wordmark.svg"), wordmarkSvg({ color: BRAND_COLORS.light }));
  const appSvg = appIconSvg({ maskable: false });
  const maskSvg = appIconSvg({ maskable: true });
  write(path.join(BRAND, "hausboard-app-icon.svg"), appSvg);
  write(path.join(BRAND, "hausboard-app-icon-maskable.svg"), maskSvg);
  write(path.join(ICONS, "icon.svg"), appSvg);
  write(path.join(ICONS, "icon-maskable.svg"), maskSvg);

  // 2) App-Symbole als PNG
  await png(appSvg, path.join(ICONS, "icon-192.png"), 192, 192);
  await png(appSvg, path.join(ICONS, "icon-512.png"), 512, 512);
  await png(maskSvg, path.join(ICONS, "icon-maskable-512.png"), 512, 512);

  // 3) Apple-Touch-Icon: randlos dunkel, Zeichen mittig (Apple maskiert selbst).
  const appleSvg = markSvg({
    size: 180,
    color: BRAND_COLORS.brass,
    background: BRAND_COLORS.bg,
    padding: 24,
    title: "HausBoard",
  });
  await png(appleSvg, path.join(ICONS, "apple-touch-icon.png"), 180, 180);

  // 4) Favicon-Set: 16, 32 und ICO mit beiden Größen.
  const faviconSvg = (size: number) =>
    markSvg({
      size,
      color: BRAND_COLORS.brass,
      background: BRAND_COLORS.bg,
      padding: Math.round(size * 0.14),
      round: Math.round(size * 0.2),
    });
  const fav16 = await png(faviconSvg(16), path.join(ICONS, "favicon-16.png"), 16, 16);
  const fav32 = await png(faviconSvg(32), path.join(ICONS, "favicon-32.png"), 32, 32);
  const fav48 = await png(faviconSvg(48), path.join(ICONS, "favicon-48.png"), 48, 48);
  write(path.join(ROOT, "public", "favicon.ico"), ico([
    { size: 16, png: fav16 },
    { size: 32, png: fav32 },
    { size: 48, png: fav48 },
  ]));

  // 5) Startbilder für iOS (dieselben Pfade wie bisher, neu gezeichnet).
  const splashes: [string, number, number, number][] = [
    ["splash-1170x2532.png", 1170, 2532, 360],
    ["splash-1284x2778.png", 1284, 2778, 390],
    ["splash-1290x2796.png", 1290, 2796, 390],
  ];
  for (const [name, width, height, mark] of splashes) {
    await png(splashSvg({ width, height, markSize: mark }), path.join(ICONS, name), width, height);
  }

  // 6) Open-Graph-Vorschaubild 1200×630.
  await png(ogLogoSvg(), path.join(OG, "hausboard-og.png"), 1200, 630);

  const expected: [string, number, number][] = [
    [path.join(ICONS, "icon-192.png"), 192, 192],
    [path.join(ICONS, "icon-512.png"), 512, 512],
    [path.join(ICONS, "icon-maskable-512.png"), 512, 512],
    [path.join(ICONS, "apple-touch-icon.png"), 180, 180],
    [path.join(OG, "hausboard-og.png"), 1200, 630],
  ];
  for (const [file, w, h] of expected) {
    const meta = await sharp(file).metadata();
    if (meta.width !== w || meta.height !== h) {
      throw new Error(`${path.relative(ROOT, file)}: ${meta.width}×${meta.height} statt ${w}×${h}`);
    }
  }
  console.log(`Marken-Assets erzeugt: ${expected.length} PNG geprüft, Favicon-Set, Splash-Bilder, SVG-Quellen.`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
