#!/usr/bin/env node
/**
 * Prüft die 3D-Assets der FamilieParty unter public/assets/familieparty3d.
 *
 *   npm run assets:check
 *   node scripts/asset-check.mjs
 *
 * Geprüft wird für jede volle .glb:
 * - gültiger GLB-Container (glTF 2)
 * - Generator-Seite vorhanden
 * - PBR-Materialien mit Metall/Rauheit (Textur oder Faktoren)
 * - passende -lod.glb mit EXT_meshopt_compression und WebP (wo Texturen liegen),
 *   nicht mehr Dreiecken und gleicher Box (in Weltmaßen)
 * - die Pflichtdateien der Welle F (Fluss, Ufer, Weg, zwei Brücken, zwei Schilder)
 */
import { readdirSync, readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const DIR = path.join(ROOT, "public", "assets", "familieparty3d");

const GATE_G = [
  "sockel-01",
  "sockel-02",
  "sockel-03",
  "sockel-04",
  "sockel-05",
  "sockel-06",
  "sockel-07",
  "sockel-08",
];

const GATE_F = [
  "fluss",
  "ufer",
  "weg",
  "bruecke-neckarsteg",
  "bruecke-wartberg",
  "schild-neckarsteg",
  "schild-wartberg",
];

function parseGlb(file) {
  const buf = readFileSync(file);
  if (buf.length < 20) throw new Error("Datei zu klein");
  if (buf.toString("ascii", 0, 4) !== "glTF") throw new Error("kein glTF-Header");
  const version = buf.readUInt32LE(4);
  if (version !== 2) throw new Error(`glTF-Version ${version} statt 2`);
  const total = buf.readUInt32LE(8);
  if (total !== buf.length) throw new Error(`Länge ${buf.length} passt nicht zu Header ${total}`);
  let offset = 12;
  let json = null;
  while (offset + 8 <= total) {
    const length = buf.readUInt32LE(offset);
    const type = buf.toString("ascii", offset + 4, offset + 8);
    if (type === "JSON") {
      json = JSON.parse(buf.toString("utf8", offset + 8, offset + 8 + length));
    }
    offset += 8 + length;
  }
  if (!json) throw new Error("kein JSON-Chunk");
  return { json, bytes: buf.length };
}

function stats(json) {
  let triangles = 0;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const mesh of json.meshes ?? []) {
    for (const primitive of mesh.primitives ?? []) {
      const indexAccessor =
        primitive.indices !== undefined
          ? json.accessors?.[primitive.indices]
          : json.accessors?.[primitive.attributes?.POSITION];
      if (indexAccessor) triangles += indexAccessor.count / 3;
    }
  }
  // Box in Weltmaßen: quantisierte Meshes (KHR_mesh_quantization) tragen ihre
  // Lage und Größe im Knoten (Scale/Translation), nicht in den Accessoren.
  const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const multiply = (a, b) => {
    const r = new Array(16).fill(0);
    for (let c = 0; c < 4; c += 1)
      for (let row = 0; row < 4; row += 1)
        for (let k = 0; k < 4; k += 1) r[c * 4 + row] += a[k * 4 + row] * b[c * 4 + k];
    return r;
  };
  const local = (node) => {
    if (node.matrix) return node.matrix;
    const t = node.translation ?? [0, 0, 0];
    const q = node.rotation ?? [0, 0, 0, 1];
    const s = node.scale ?? [1, 1, 1];
    const [x, y, z, w] = q;
    const x2 = x + x, y2 = y + y, z2 = z + z;
    const xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2;
    const wx = w * x2, wy = w * y2, wz = w * z2;
    return [
      (1 - (yy + zz)) * s[0], (xy + wz) * s[0], (xz - wy) * s[0], 0,
      (xy - wz) * s[1], (1 - (xx + zz)) * s[1], (yz + wx) * s[1], 0,
      (xz + wy) * s[2], (yz - wx) * s[2], (1 - (xx + yy)) * s[2], 0,
      t[0], t[1], t[2], 1,
    ];
  };
  const apply = (m, p) => [
    m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12],
    m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
    m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14],
  ];
  const visit = (index, parent) => {
    const node = json.nodes?.[index];
    if (!node) return;
    const matrix = multiply(parent, local(node));
    if (node.mesh !== undefined) {
      for (const primitive of json.meshes[node.mesh].primitives ?? []) {
        const position = json.accessors?.[primitive.attributes?.POSITION];
        if (!position?.min || !position?.max) continue;
        for (const x of [position.min[0], position.max[0]])
          for (const y of [position.min[1], position.max[1]])
            for (const z of [position.min[2], position.max[2]]) {
              const p = apply(matrix, [x, y, z]);
              for (let i = 0; i < 3; i += 1) {
                min[i] = Math.min(min[i], p[i]);
                max[i] = Math.max(max[i], p[i]);
              }
            }
      }
    }
    for (const child of node.children ?? []) visit(child, matrix);
  };
  const scene = json.scenes?.[json.scene ?? 0];
  for (const root of scene?.nodes ?? []) visit(root, identity);
  if (!Number.isFinite(min[0])) {
    min.fill(0);
    max.fill(0);
  }
  return {
    triangles: Math.round(triangles),
    meshes: (json.meshes ?? []).length,
    materials: (json.materials ?? []).length,
    min,
    max,
    size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]],
  };
}

function pbrOk(json) {
  const materials = json.materials ?? [];
  if (materials.length === 0) return false;
  return materials.every((material) => {
    const pbr = material.pbrMetallicRoughness;
    if (!pbr) return false;
    const hasTexture = pbr.metallicRoughnessTexture !== undefined;
    const hasFactors =
      typeof pbr.metallicFactor === "number" && typeof pbr.roughnessFactor === "number";
    return hasTexture || hasFactors;
  });
}

function sameBox(a, b, tolerance = 0.05) {
  for (let i = 0; i < 3; i += 1) {
    if (Math.abs(a.min[i] - b.min[i]) > tolerance) return false;
    if (Math.abs(a.max[i] - b.max[i]) > tolerance) return false;
  }
  return true;
}

const errors = [];
const lines = [];
const files = readdirSync(DIR)
  .filter((name) => name.endsWith(".glb") && !name.endsWith("-lod.glb"))
  .sort();

for (const name of files) {
  const slug = name.slice(0, -4);
  const fullPath = path.join(DIR, name);
  const lodPath = path.join(DIR, `${slug}-lod.glb`);
  const generatorPath = path.join(DIR, `${slug}-generator.html`);
  try {
    if (!existsSync(generatorPath)) errors.push(`${slug}: Generator-Seite fehlt`);
    const full = parseGlb(fullPath);
    const fullStats = stats(full.json);
    if (!pbrOk(full.json)) errors.push(`${slug}: PBR-Metall/Rauheit fehlt`);
    if (!existsSync(lodPath)) {
      errors.push(`${slug}: ${slug}-lod.glb fehlt`);
      lines.push(`${name}: ${fullStats.triangles} Dreiecke, ${fullStats.meshes} Meshes, ${fullStats.materials} Materialien`);
      continue;
    }
    const lod = parseGlb(lodPath);
    const lodStats = stats(lod.json);
    const extensions = new Set(lod.json.extensionsUsed ?? []);
    if (!extensions.has("EXT_meshopt_compression")) {
      errors.push(`${slug}-lod: EXT_meshopt_compression fehlt`);
    }
    const images = lod.json.images ?? [];
    if (images.length > 0) {
      if (!extensions.has("EXT_texture_webp")) errors.push(`${slug}-lod: EXT_texture_webp fehlt`);
      if (images.some((image) => image.mimeType !== "image/webp")) {
        errors.push(`${slug}-lod: Textur ist nicht WebP`);
      }
    }
    if (lodStats.triangles > fullStats.triangles) {
      errors.push(`${slug}-lod: ${lodStats.triangles} Dreiecke > ${fullStats.triangles}`);
    }
    if (!sameBox(fullStats, lodStats)) errors.push(`${slug}-lod: Box weicht von der vollen Fassung ab`);
    lines.push(
      `${name}: ${fullStats.triangles} Dreiecke, ${fullStats.meshes} Meshes, ${fullStats.materials} Materialien, ` +
        `${(full.bytes / 1024).toFixed(0)} KB · LOD ${lodStats.triangles} Dreiecke, ` +
        `${(lod.bytes / 1024).toFixed(0)} KB · Maße ${fullStats.size.map((v) => v.toFixed(2)).join(" × ")} cm`,
    );
  } catch (error) {
    errors.push(`${name}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

for (const slug of GATE_F) {
  if (!existsSync(path.join(DIR, `${slug}.glb`))) errors.push(`Welle F: ${slug}.glb fehlt`);
  if (!existsSync(path.join(DIR, `${slug}-lod.glb`))) errors.push(`Welle F: ${slug}-lod.glb fehlt`);
  if (!existsSync(path.join(DIR, `${slug}-generator.html`))) {
    errors.push(`Welle F: ${slug}-generator.html fehlt`);
  }
}

for (const slug of GATE_G) {
  if (!existsSync(path.join(DIR, `${slug}.glb`))) errors.push(`Welle G: ${slug}.glb fehlt`);
  if (!existsSync(path.join(DIR, `${slug}-lod.glb`))) errors.push(`Welle G: ${slug}-lod.glb fehlt`);
  if (!existsSync(path.join(DIR, `${slug}-generator.html`))) {
    errors.push(`Welle G: ${slug}-generator.html fehlt`);
  }
}

console.log(`FamilieParty 3D-Assets: ${files.length} volle Dateien, ${files.length} LOD-Dateien`);
for (const line of lines) console.log(`  ${line}`);
if (errors.length > 0) {
  console.error(`\n${errors.length} Fehler:`);
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}
console.log("\nAlle Prüfungen bestanden.");
