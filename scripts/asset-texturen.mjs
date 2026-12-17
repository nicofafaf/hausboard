#!/usr/bin/env node
/**
 * FamilieParty · Texturen der 3D-Assets auf höchstens 256 px bringen.
 *
 *   node scripts/asset-texturen.mjs
 *   node scripts/asset-texturen.mjs --pruefen   (nur messen, nichts schreiben)
 *
 * Gate M verlangt Texturen ≤ 256 px. Die Generator-Seiten sind auf 256
 * umgestellt; dieses Skript zieht die bereits exportierten GLBs nach, ohne
 * Geometrie, Materialwerte oder die Draco-/WebP-Kodierung der LOD-Dateien
 * anzufassen. Jedes eingebettete Bild über 256 px wird im Browser-Canvas
 * verkleinert und im gleichen Format (PNG bzw. WebP) neu kodiert. Die
 * BufferViews bleiben in ihrer Reihenfolge; nur Bild-BufferViews ändern
 * Länge und Offset.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const DIR = path.join(ROOT, "public", "assets", "familieparty3d");
const MAX = 256;
const PRUEFEN = process.argv.includes("--pruefen");

function parseGlb(buf) {
  if (buf.toString("ascii", 0, 4) !== "glTF") throw new Error("kein glTF-Header");
  let offset = 12;
  let json = null;
  let bin = Buffer.alloc(0);
  while (offset + 8 <= buf.length) {
    const length = buf.readUInt32LE(offset);
    const type = buf.toString("ascii", offset + 4, offset + 8);
    const start = offset + 8;
    if (type === "JSON") json = JSON.parse(buf.toString("utf8", start, start + length));
    else if (type === "BIN\0") bin = buf.subarray(start, start + length);
    offset = start + length;
  }
  if (!json) throw new Error("kein JSON-Chunk");
  return { json, bin };
}

function imageSize(buf) {
  if (buf[0] === 0x89 && buf[1] === 0x50) {
    return [buf.readUInt32BE(16), buf.readUInt32BE(20)];
  }
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
    const art = buf.toString("ascii", 12, 16);
    if (art === "VP8X") {
      return [1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16)), 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16))];
    }
    if (art === "VP8 ") return [buf.readUInt16LE(26) & 0x3fff, buf.readUInt16LE(28) & 0x3fff];
    if (art === "VP8L") {
      const bits = buf.readUInt32LE(21);
      return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1];
    }
  }
  throw new Error("Bildformat nicht erkannt");
}

function buildGlb(json, bin) {
  let jsonBuf = Buffer.from(JSON.stringify(json), "utf8");
  const jsonPad = (4 - (jsonBuf.length % 4)) % 4;
  if (jsonPad) jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jsonPad, 0x20)]);
  const binPad = (4 - (bin.length % 4)) % 4;
  const binBuf = binPad ? Buffer.concat([bin, Buffer.alloc(binPad)]) : bin;
  const head = Buffer.alloc(12);
  head.write("glTF", 0, "ascii");
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(12 + 8 + jsonBuf.length + 8 + binBuf.length, 8);
  const jsonHead = Buffer.alloc(8);
  jsonHead.writeUInt32LE(jsonBuf.length, 0);
  jsonHead.write("JSON", 4, "ascii");
  const binHead = Buffer.alloc(8);
  binHead.writeUInt32LE(binBuf.length, 0);
  binHead.write("BIN\0", 4, "ascii");
  return Buffer.concat([head, jsonHead, jsonBuf, binHead, binBuf]);
}

const files = readdirSync(DIR)
  .filter((name) => name.endsWith(".glb"))
  .sort();

const browser = await chromium.launch({
  executablePath: process.env.QA_CHROME || undefined,
  args: ["--no-sandbox"],
});
const page = await browser.newPage();

async function verkleinern(bytes, mime) {
  const ergebnis = await page.evaluate(
    async ({ dataUrl, mime, max }) => {
      const bild = new Image();
      bild.src = dataUrl;
      await bild.decode();
      const faktor = Math.min(1, max / Math.max(bild.width, bild.height));
      const breite = Math.max(1, Math.round(bild.width * faktor));
      const hoehe = Math.max(1, Math.round(bild.height * faktor));
      const canvas = document.createElement("canvas");
      canvas.width = breite;
      canvas.height = hoehe;
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(bild, 0, 0, breite, hoehe);
      const blob = await new Promise((fertig) => canvas.toBlob(fertig, mime, 0.82));
      const buf = new Uint8Array(await blob.arrayBuffer());
      let roh = "";
      for (let i = 0; i < buf.length; i += 1) roh += String.fromCharCode(buf[i]);
      return { b64: btoa(roh), breite, hoehe, bytes: buf.length };
    },
    { dataUrl: `data:${mime};base64,${bytes.toString("base64")}`, mime, max: MAX },
  );
  return { daten: Buffer.from(ergebnis.b64, "base64"), breite: ergebnis.breite, hoehe: ergebnis.hoehe };
}

let geaendert = 0;
for (const name of files) {
  const datei = path.join(DIR, name);
  const buf = readFileSync(datei);
  const { json, bin } = parseGlb(buf);
  const bilder = new Map();
  let groesste = [0, 0];
  for (const bild of json.images ?? []) {
    if (bild.bufferView === undefined) continue;
    const view = json.bufferViews[bild.bufferView];
    const start = view.byteOffset ?? 0;
    const roh = bin.subarray(start, start + view.byteLength);
    const [w, h] = imageSize(roh);
    groesste = [Math.max(groesste[0], w), Math.max(groesste[1], h)];
    if (Math.max(w, h) <= MAX) continue;
    const mime = bild.mimeType ?? "image/png";
    const neu = await verkleinern(roh, mime);
    bilder.set(bild.bufferView, neu.daten);
    if (PRUEFEN) continue;
    console.log(`${name}: ${w}×${h} → ${neu.breite}×${neu.hoehe} (${roh.length} → ${neu.daten.length} B)`);
  }
  if (PRUEFEN) {
    if (groesste[0] > MAX || groesste[1] > MAX) console.log(`${name}: ${groesste[0]}×${groesste[1]} ZU GROSS`);
    continue;
  }
  if (bilder.size === 0) continue;

  // Binärblock neu zusammensetzen: BufferViews in alter Reihenfolge, Bilder ersetzt.
  const teile = [];
  let offset = 0;
  for (const view of json.bufferViews) {
    const start = view.byteOffset ?? 0;
    let daten = bilder.get(json.bufferViews.indexOf(view)) ?? bin.subarray(start, start + view.byteLength);
    const pad = (4 - (offset % 4)) % 4;
    if (pad) {
      teile.push(Buffer.alloc(pad));
      offset += pad;
    }
    view.byteOffset = offset;
    view.byteLength = daten.length;
    teile.push(daten);
    offset += daten.length;
  }
  const neuerBin = Buffer.concat(teile);
  json.buffers[0].byteLength = neuerBin.length;
  writeFileSync(datei, buildGlb(json, neuerBin));
  geaendert += 1;
}
await browser.close();
if (!PRUEFEN) console.log(`\n${geaendert} Dateien neu geschrieben.`);
