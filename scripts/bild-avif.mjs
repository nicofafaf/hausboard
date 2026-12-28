import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

// Konvertiert Keyarts, Ortsfotos und die KOPFGELD-Bühne nach AVIF (480/960/original)
// und schreibt lib/bild/hero-daten.ts. Aufruf: node scripts/bild-avif.mjs
const ROOT = process.cwd();

function walkJpg(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkJpg(full));
    else if (/\.jpe?g$/i.test(entry.name)) out.push(full);
  }
  return out.sort();
}

const keyart = walkJpg(path.join(ROOT, "public/art/keyart/start"));
const places = walkJpg(path.join(ROOT, "public/images/wo-liegt-was/places"));
const kopfgeld = path.join(ROOT, "public/kulissen/kopfgeld-tisch.png");
const schwarzmarkt = walkJpg(path.join(ROOT, "public/kulissen/schwarzmarkt")).filter((f) => !f.endsWith("schwarzmarkt-tisch.jpg"));

function widthsFor(origWidth, list) {
  const uniq = new Set();
  for (const w of list) if (w <= origWidth) uniq.add(w);
  uniq.add(origWidth);
  return [...uniq].sort((a, b) => a - b);
}

const QUALITY = 55;

async function encode(src, widths) {
  const meta = await sharp(src).metadata();
  const base = src.replace(/\.(jpe?g|png)$/i, "");
  const out = [];
  for (const w of widthsFor(meta.width, widths)) {
    const dst = `${base}-${w}.avif`;
    const info = await sharp(src)
      .resize({ width: w, withoutEnlargement: true })
      .avif({ quality: QUALITY, effort: 1, chromaSubsampling: "4:2:0" })
      .toFile(dst);
    out.push({ w, file: dst, bytes: info.size, width: info.width, height: info.height });
  }
  return { src, meta, out };
}

const results = [];
for (const f of keyart) results.push(await encode(f, [480, 960]));
for (const f of places) results.push(await encode(f, [480, 960]));
results.push(await encode(kopfgeld, [480, 960]));
for (const f of schwarzmarkt) results.push(await encode(f, [480, 960]));
console.log(`konvertiert: ${results.length} Quellen, ${results.reduce((n, r) => n + r.out.length, 0)} AVIF-Dateien`);

// PSNR: Original (auf Zielbreite skaliert) gegen AVIF (größte Variante bzw. 960).
async function rawAt(file, width) {
  const img = sharp(file).resize({ width, withoutEnlargement: true }).removeAlpha().toColourspace("srgb");
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
  return { data, channels: info.channels };
}
function psnr(a, b) {
  const n = Math.min(a.data.length, b.data.length);
  let se = 0;
  for (let i = 0; i < n; i += 1) {
    const d = a.data[i] - b.data[i];
    se += d * d;
  }
  const mse = se / n;
  if (mse === 0) return 99;
  return Math.round(10 * Math.log10((255 * 255) / mse) * 10) / 10;
}

const report = [];
for (const r of results) {
  const rel = path.relative(ROOT, r.src);
  const origBytes = fs.statSync(r.src).size;
  const largest = r.out[r.out.length - 1];
  const cmpW = largest.width;
  const before = await rawAt(r.src, cmpW);
  const after = await rawAt(largest.file, cmpW);
  const p = psnr(before, after);
  const big = origBytes > 200 * 1024;
  report.push({
    rel,
    origBytes,
    origW: r.meta.width,
    origH: r.meta.height,
    variants: r.out.map((o) => ({ w: o.w, bytes: o.bytes })),
    largestKB: Math.round(largest.bytes / 1024),
    savedPct: Math.round((1 - largest.bytes / origBytes) * 100),
    psnr: p,
    big,
  });
}


// Hero-Mapping für alle Keyarts erzeugen.
const lines = [];
for (const r of results.filter((r) => r.src.includes("/art/keyart/start/"))) {
  const rel = "/" + path.relative(path.join(ROOT, "public"), r.src).split(path.sep).join("/");
  const srcSet = r.out
    .map((o) => `/${path.relative(path.join(ROOT, "public"), o.file).split(path.sep).join("/")} ${o.w}w`)
    .join(", ");
  lines.push(
    `  ${JSON.stringify(rel)}: { src: ${JSON.stringify(rel)}, srcSet: ${JSON.stringify(srcSet)}, sizes: "100vw", width: ${r.meta.width}, height: ${r.meta.height} },`,
  );
}
lines.push(
  `  "/kulissen/kopfgeld-tisch.png": { src: "/kulissen/kopfgeld-tisch.png", srcSet: ${JSON.stringify(
    results
      .find((r) => r.src.endsWith("kopfgeld-tisch.png"))
      .out.map((o) => `/kulissen/${path.basename(o.file)} ${o.w}w`)
      .join(", "),
  )}, sizes: "100vw", width: 1392, height: 752 },`,
);
for (const r of results.filter((r) => r.src.includes("/kulissen/schwarzmarkt/"))) {
  const rel = "/" + path.relative(path.join(ROOT, "public"), r.src).split(path.sep).join("/");
  const srcSet = r.out
    .map((o) => `/${path.relative(path.join(ROOT, "public"), o.file).split(path.sep).join("/")} ${o.w}w`)
    .join(", ");
  lines.push(
    `  ${JSON.stringify(rel)}: { src: ${JSON.stringify(rel)}, srcSet: ${JSON.stringify(srcSet)}, sizes: "100vw", width: ${r.meta.width}, height: ${r.meta.height} },`,
  );
}
lines.sort((a, b) => a.localeCompare(b));
fs.writeFileSync(
  path.join(ROOT, "tmp/hero-daten.ts"),
  `/** Erzeugt von scripts/bild-avif.mjs: Keyarts als AVIF in mehreren Breiten. */\nexport const HERO_DATEN: Record<string, { src: string; srcSet: string; sizes: string; width: number; height: number }> = {\n${lines.join("\n")}\n};\n`,
);

const big = report.filter((r) => r.big);
console.log(`große Bilder (>200 KB) konvertiert: ${big.length}`);
for (const r of big) {
  console.log(
    `${String(Math.round(r.origBytes / 1024)).padStart(4)} KB -> ${String(r.largestKB).padStart(4)} KB (${r.savedPct}% kleiner, PSNR ${r.psnr} dB)  ${r.rel}  [${r.variants.map((v) => v.w + ":" + Math.round(v.bytes / 1024) + "KB").join(" ")}]`,
  );
}
console.log("PSNR min:", Math.min(...report.map((r) => r.psnr)), "median:", report.map((r) => r.psnr).sort((a, b) => a - b)[Math.floor(report.length / 2)]);
