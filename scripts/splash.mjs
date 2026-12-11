/**
 * Startbilder für die installierte App. Reines PNG ohne Bibliothek: dunkler
 * Grund, ein messingfarbener Ring. Kein Text, keine erfundene Grafik.
 *
 *   node scripts/splash.mjs
 */
import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";

const BG = [0x0b, 0x0d, 0x10];
const GOLD = [0xc9, 0xa2, 0x27];

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const name = Buffer.from(type, "ascii");
  const body = Buffer.concat([name, data]);
  const crcTable = [];
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crcTable[n] = c >>> 0;
  }
  let crc = 0xffffffff;
  for (const byte of body) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  crc = (crc ^ 0xffffffff) >>> 0;
  const crcBuffer = Buffer.alloc(4);
  crcBuffer.writeUInt32BE(crc, 0);
  return Buffer.concat([length, body, crcBuffer]);
}

function splash(width, height) {
  const rows = [];
  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.round(width * 0.18);
  const ring = Math.round(width * 0.035);

  for (let y = 0; y < height; y += 1) {
    const row = Buffer.alloc(1 + width * 3);
    row[0] = 0;
    for (let x = 0; x < width; x += 1) {
      const dx = x - cx;
      const dy = y - cy;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const inside = distance <= radius && distance >= radius - ring;
      const color = inside ? GOLD : BG;
      const offset = 1 + x * 3;
      row[offset] = color[0];
      row[offset + 1] = color[1];
      row[offset + 2] = color[2];
    }
    rows.push(row);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(Buffer.concat(rows), { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const sizes = [
  [1170, 2532],
  [1284, 2778],
  [1290, 2796],
];

for (const [width, height] of sizes) {
  const file = `public/icons/splash-${width}x${height}.png`;
  writeFileSync(file, splash(width, height));
  console.log(file);
}
