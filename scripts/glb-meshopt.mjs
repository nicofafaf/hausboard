#!/usr/bin/env node
/**
 * GLB mit meshoptimizer (gltfpack) packen.
 *
 * Start:
 *   GLTFPACK=/pfad/zu/gltfpack node scripts/glb-meshopt.mjs [--probe]
 *
 * Packt zwei Gruppen:
 * 1. `public/assets/familieparty3d/*-lod.glb` – aus der jeweils vollen Fassung
 *    neu gebaut: vereinfacht (meshoptipc-Simplifier), Textur auf 160 px, WebP,
 *    EXT_meshopt_compression. Kein Draco mehr, kein Vereinfachen mehr im Browser.
 * 2. `public/3d/anim/ual1.glb` – Animationsbibliothek der Figuren, nur neu
 *    gepackt; alle 43 Clips bleiben mit Namen erhalten.
 *
 * Die vollen Fassungen (`*.glb` ohne `-lod`) bleiben unangetastet: sie sind die
 * Quelle der Generatoren und werden zur Laufzeit nicht geladen.
 *
 * gltfpack muss ein natives Binary sein (v1.3, Linux/Windows/macOS von
 * https://github.com/zeux/meshoptimizer/releases). Die npm-Fassung kann kein
 * WebP. `--probe` schreibt nichts ins Repo, sondern vergleicht nur die Größen.
 */
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdtempSync, readdirSync, readFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const DIR_3D = path.join(ROOT, "public", "assets", "familieparty3d");
const ANIM = path.join(ROOT, "public", "3d", "anim", "ual1.glb");
const PROBE = process.argv.includes("--probe");

const BIN = process.env.GLTFPACK ?? "gltfpack";
try {
  execFileSync(BIN, ["-h"], { stdio: "ignore" });
} catch {
  // -h endet je nach Build mit Code 0 oder 1; wichtig ist nur, dass es startet.
}

function readGlb(file) {
  const bytes = readFileSync(file);
  const length = bytes.readUInt32LE(12);
  return JSON.parse(bytes.subarray(20, 20 + length).toString("utf8"));
}

function triangles(json) {
  return (json.meshes ?? []).reduce(
    (sum, mesh) =>
      sum +
      mesh.primitives.reduce((part, prim) => {
        const indices = json.accessors?.[prim.indices];
        if (indices) return part + indices.count / 3;
        const position = json.accessors?.[prim.attributes?.POSITION];
        return part + (position ? position.count / 3 : 0);
      }, 0),
    0,
  );
}

/** Einfach, aber nachvollziehbar: große Modelle stark, kleine gar nicht. */
function lodOptions(fullTriangles) {
  // -cc (nicht -cz): erzeugt EXT_meshopt_compression; three.js 0.170 versteht
  // das neuere KHR_meshopt_compression noch nicht.
  const options = ["-cc", "-tw", "-tq", "8", "-tl", "160", "-vp", "12", "-vn", "7", "-vt", "10", "-vc", "8"];
  if (fullTriangles > 5_000) return [...options, "-sp", "-si", "0.06"];
  if (fullTriangles > 1_000) return [...options, "-sp", "-si", "0.5"];
  return options;
}

function pack(input, output, options) {
  execFileSync(BIN, ["-i", input, "-o", output, ...options], { stdio: ["ignore", "ignore", "pipe"] });
}

const scratch = mkdtempSync(path.join(tmpdir(), "gltfpack-"));
const rows = [];
let before = 0;
let after = 0;

for (const name of readdirSync(DIR_3D).filter((f) => f.endsWith(".glb") && !f.endsWith("-lod.glb")).sort()) {
  const full = path.join(DIR_3D, name);
  const slug = name.slice(0, -4);
  const lod = path.join(DIR_3D, `${slug}-lod.glb`);
  if (!existsSync(lod)) continue;
  const fullJson = readGlb(full);
  const fullTris = triangles(fullJson);
  const out = path.join(scratch, `${slug}-lod.glb`);
  pack(full, out, lodOptions(fullTris));
  const lodBefore = statSync(lod).size;
  const lodAfter = statSync(out).size;
  const lodJson = readGlb(out);
  rows.push({
    name: `${slug}-lod.glb`,
    before: lodBefore,
    after: lodAfter,
    trisBefore: Math.round(triangles(readGlb(lod))),
    trisAfter: Math.round(triangles(lodJson)),
    ext: (lodJson.extensionsUsed ?? []).join(" "),
  });
  before += lodBefore;
  after += lodAfter;
  if (!PROBE) copyFileSync(out, lod);
}

const ualBefore = statSync(ANIM).size;
const ualOut = path.join(scratch, "ual1.glb");
pack(ANIM, ualOut, ["-cc", "-tw", "-kn"]);
const ualAfter = statSync(ualOut).size;
const ualClipsBefore = (readGlb(ANIM).animations ?? []).length;
const ualClipsAfter = (readGlb(ualOut).animations ?? []).length;
if (!PROBE) copyFileSync(ualOut, ANIM);

const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
for (const row of rows) {
  console.log(
    `${row.name.padEnd(38)} ${String(row.before).padStart(8)} → ${String(row.after).padStart(7)} Bytes (${kb(row.before)} → ${kb(row.after)}), ` +
      `Dreiecke ${row.trisBefore} → ${row.trisAfter}`,
  );
}
console.log(`LOD gesamt: ${rows.length} Dateien, ${before} → ${after} Bytes (${((1 - after / before) * 100).toFixed(1)} % kleiner)`);
console.log(`ual1.glb: ${ualBefore} → ${ualAfter} Bytes (${((1 - ualAfter / ualBefore) * 100).toFixed(1)} % kleiner), Clips ${ualClipsBefore} → ${ualClipsAfter}`);
if (PROBE) console.log("Probelauf: keine Datei im Repo geändert.");
