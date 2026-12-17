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
 * - passende -lod.glb mit WebP und Draco, nicht mehr Dreiecken und gleicher Box
 * - die Pflichtdateien der Welle F (Fluss, Ufer, Weg, zwei Brücken, zwei Schilder)
 * - Welle I: zehn Kulissen mit LOD, je ein Mesh und ein Material, und 18 Platzierungen
 * - Welle J: acht eigene Kartenmotive für die Duell-Bühnen, vier Ortsfotos
 */
import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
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

const GATE_H = ["figur-01", "figur-02", "figur-03", "figur-04"];

const GATE_I = [
  "kulisse-01",
  "kulisse-02",
  "kulisse-03",
  "kulisse-04",
  "kulisse-05",
  "kulisse-06",
  "kulisse-07",
  "kulisse-08",
  "kulisse-09",
  "kulisse-10",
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
  let bin = Buffer.alloc(0);
  while (offset + 8 <= total) {
    const length = buf.readUInt32LE(offset);
    const type = buf.toString("ascii", offset + 4, offset + 8);
    if (type === "JSON") {
      json = JSON.parse(buf.toString("utf8", offset + 8, offset + 8 + length));
    } else if (type === "BIN\0") {
      bin = buf.subarray(offset + 8, offset + 8 + length);
    }
    offset += 8 + length;
  }
  if (!json) throw new Error("kein JSON-Chunk");
  return { json, bin, bytes: buf.length };
}

/** Größte eingebettete Texturkante in Pixeln (PNG oder WebP). */
function bildGroesse(buf) {
  if (buf[0] === 0x89 && buf[1] === 0x50) return [buf.readUInt32BE(16), buf.readUInt32BE(20)];
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
    const art = buf.toString("ascii", 12, 16);
    if (art === "VP8X") {
      return [
        1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16)),
        1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16)),
      ];
    }
    if (art === "VP8 ") return [buf.readUInt16LE(26) & 0x3fff, buf.readUInt16LE(28) & 0x3fff];
    if (art === "VP8L") {
      const bits = buf.readUInt32LE(21);
      return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1];
    }
  }
  return [0, 0];
}

function groessteTextur(parsed) {
  let groesste = 0;
  for (const bild of parsed.json.images ?? []) {
    if (bild.bufferView === undefined) continue;
    const view = parsed.json.bufferViews?.[bild.bufferView];
    if (!view) continue;
    const start = view.byteOffset ?? 0;
    const [w, h] = bildGroesse(parsed.bin.subarray(start, start + view.byteLength));
    groesste = Math.max(groesste, w, h);
  }
  return groesste;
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
      const position = json.accessors?.[primitive.attributes?.POSITION];
      if (position?.min && position?.max) {
        for (let i = 0; i < 3; i += 1) {
          min[i] = Math.min(min[i], position.min[i]);
          max[i] = Math.max(max[i], position.max[i]);
        }
      }
    }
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
    const fullTex = groessteTextur(full);
    if (fullTex > 256) errors.push(`${slug}: Textur ${fullTex} px > 256 px (Gate M)`);
    if (!existsSync(lodPath)) {
      errors.push(`${slug}: ${slug}-lod.glb fehlt`);
      lines.push(`${name}: ${fullStats.triangles} Dreiecke, ${fullStats.meshes} Meshes, ${fullStats.materials} Materialien`);
      continue;
    }
    const lod = parseGlb(lodPath);
    const lodStats = stats(lod.json);
    const lodTex = groessteTextur(lod);
    if (lodTex > 256) errors.push(`${slug}-lod: Textur ${lodTex} px > 256 px (Gate M)`);
    const extensions = new Set(lod.json.extensionsUsed ?? []);
    if (!extensions.has("EXT_texture_webp")) errors.push(`${slug}-lod: EXT_texture_webp fehlt`);
    if (!extensions.has("KHR_draco_mesh_compression")) {
      errors.push(`${slug}-lod: KHR_draco_mesh_compression fehlt`);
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

for (const slug of GATE_H) {
  for (const suffix of ["", "-lod"]) {
    const file = `${slug}${suffix}.glb`;
    if (!existsSync(path.join(DIR, file))) {
      errors.push(`Welle H: ${file} fehlt`);
      continue;
    }
    try {
      const parsed = parseGlb(path.join(DIR, file));
      const names = (parsed.json.animations ?? []).map((clip) => clip.name);
      if (names.length < 2 || !names.includes("Walk") || !names.includes("Idle")) {
        errors.push(`Welle H: ${file} hat keine Idle-/Walk-Animation`);
      }
      if (!(parsed.json.skins ?? []).length) errors.push(`Welle H: ${file} hat kein Skelett`);
    } catch (error) {
      errors.push(`Welle H: ${file}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  if (!existsSync(path.join(DIR, `${slug}-generator.html`))) {
    errors.push(`Welle H: ${slug}-generator.html fehlt`);
  }
}

for (const slug of GATE_I) {
  for (const suffix of ["", "-lod"]) {
    const file = `${slug}${suffix}.glb`;
    const filePath = path.join(DIR, file);
    if (!existsSync(filePath)) {
      errors.push(`Welle I: ${file} fehlt`);
      continue;
    }
    try {
      const parsed = parseGlb(filePath);
      const s = stats(parsed.json);
      if (s.meshes !== 1) errors.push(`Welle I: ${file} hat ${s.meshes} Meshes statt 1`);
      if (s.materials !== 1) errors.push(`Welle I: ${file} hat ${s.materials} Materialien statt 1`);
      if (s.triangles > 1000) errors.push(`Welle I: ${file} hat ${s.triangles} Dreiecke (Grenze 1000)`);
      if (s.min[1] < -0.05) errors.push(`Welle I: ${file} steht unter y = 0 (${s.min[1].toFixed(2)})`);
    } catch (error) {
      errors.push(`Welle I: ${file}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  if (!existsSync(path.join(DIR, `${slug}-generator.html`))) {
    errors.push(`Welle I: ${slug}-generator.html fehlt`);
  }
}

/* Welle-I-Budget: zehn Typen, 18 Instanzen, 18 Zeichenaufrufe mit je einem Material. */
const b = readFileSync(path.join(ROOT, "lib", "familieparty", "brett-layout.ts"), "utf8");
const kulissenBloecke = b.match(/"kulisse-\d{2}",/g) ?? [];
if (kulissenBloecke.length < 18) errors.push(`Welle I: nur ${kulissenBloecke.length} Kulissen-Platzierungen`);
const kulissenTypen = new Set(kulissenBloecke);
if (kulissenTypen.size !== 10) errors.push(`Welle I: ${kulissenTypen.size} Kulissen-Typen statt 10`);

/* Welle J: acht Bühnen-Motive (Karten 23–30) und die vier belegten Ortsfotos. */
const MOTIV_DIR = path.join(ROOT, "public", "assets", "icons", "karten");
for (let nummer = 23; nummer <= 30; nummer += 1) {
  const datei = `karte-${String(nummer).padStart(2, "0")}.svg`;
  if (!existsSync(path.join(MOTIV_DIR, datei))) errors.push(`Welle J: Motiv ${datei} fehlt`);
}
const fotoEintraege = JSON.parse(readFileSync(path.join(ROOT, "data", "familieparty", "orts_fotos.json"), "utf8")).fotos;
if (!Array.isArray(fotoEintraege) || fotoEintraege.length < 4) {
  errors.push("Welle J: zu wenige belegte Ortsfotos");
} else {
  for (const foto of fotoEintraege) {
    const datei = path.join(ROOT, "public", String(foto.src).replace(/^\//, ""));
    if (!existsSync(datei)) errors.push(`Welle J: Ortsfoto ${foto.src} fehlt`);
  }
}
if (!existsSync(path.join(ROOT, "components", "familieparty", "PhotoFrame.tsx"))) {
  errors.push("Welle J: PhotoFrame.tsx fehlt");
}

/* Welle K: eigene SVGs der zehn Zustands- und Ereignis-Screens Z-01 bis Z-10. */
const ZUSTAND_DIR = path.join(ROOT, "public", "assets", "familieparty", "zustand");
const GATE_K = [
  "kabel-getrennt",
  "pfeil-rechts",
  "pfeil-links",
  "pfeil-vor",
  "thron-messing",
  "silh-figur",
  "silh-wuerfel",
  "silh-taler",
  "schluessel-z07",
  "figur-laufrad",
];
const K_FARBEN = new Set(["#0b0d10", "#c9a227", "#f2efe9", "#9aa3ad", "#131a22", "#8f7448"]);
for (const slug of GATE_K) {
  const datei = path.join(ZUSTAND_DIR, `${slug}.svg`);
  if (!existsSync(datei)) {
    errors.push(`Welle K: ${slug}.svg fehlt`);
    continue;
  }
  const text = readFileSync(datei, "utf8");
  if (!/<svg\b[^>]*viewBox=/.test(text)) errors.push(`Welle K: ${slug}.svg ohne viewBox`);
  if (!text.includes("<desc>")) errors.push(`Welle K: ${slug}.svg ohne Beschreibung`);
  for (const farbe of text.match(/#[0-9a-fA-F]{3,8}\b/g) ?? []) {
    if (!K_FARBEN.has(farbe.toLowerCase())) {
      errors.push(`Welle K: ${slug}.svg nutzt fremde Farbe ${farbe}`);
    }
  }
  for (const verboten of ["<image", "data:image", "<script"]) {
    if (text.includes(verboten)) errors.push(`Welle K: ${slug}.svg enthält ${verboten}`);
  }
}
for (let nummer = 1; nummer <= 10; nummer += 1) {
  const id = `Z-${String(nummer).padStart(2, "0")}`;
  const datei = path.join(
    ROOT,
    "components",
    "familieparty",
    "zustand",
    `Z${String(nummer).padStart(2, "0")}${["Laden", "Verbindung", "Rundenstart", "ZugAnkuendigung", "Duell", "ShopTheke", "Schluessel", "Podest", "Silhouette", "SpielErklaerung"][nummer - 1]}.tsx`,
  );
  if (!existsSync(datei)) errors.push(`Welle K: Screen ${id} fehlt (${path.basename(datei)})`);
}
if (!existsSync(path.join(ROOT, "app", "dev", "styleguide", "page.tsx"))) {
  errors.push("Welle K: /dev/styleguide fehlt");
}

/* Welle L: Audio-Matrix A-01 bis A-12 als echte CC0-Dateien (OGG + MP3, je ≤ 50 KB). */
const AUDIO_DIR = path.join(ROOT, "public", "assets", "familieparty", "audio");
const AUDIO_MAX_BYTES = 50 * 1024;
const AUDIO_MATRIX_IDS = Array.from({ length: 12 }, (_, i) => `A-${String(i + 1).padStart(2, "0")}`);
const CREDITS_PATH = path.join(ROOT, "AUDIO_CREDITS.md");
let audioClips = 0;
const audioArten = new Set();
if (!existsSync(AUDIO_DIR)) {
  errors.push("Welle L: Ordner public/assets/familieparty/audio fehlt");
} else {
  const messungPath = path.join(AUDIO_DIR, "messung.json");
  if (!existsSync(messungPath)) {
    errors.push("Welle L: audio/messung.json fehlt");
  } else {
    let messung = null;
    try {
      messung = JSON.parse(readFileSync(messungPath, "utf8"));
    } catch (error) {
      errors.push(`Welle L: messung.json unlesbar (${error instanceof Error ? error.message : String(error)})`);
    }
    const clips = messung?.clips ?? {};
    audioClips = Object.keys(clips).length;
    if (audioClips < 12) errors.push(`Welle L: nur ${audioClips} Audio-Clips statt mindestens 12`);
    for (const [clipId, eintrag] of Object.entries(clips)) {
      if (typeof eintrag?.art === "string") audioArten.add(eintrag.art);
      for (const fmt of ["ogg", "mp3"]) {
        const datei = eintrag?.files?.[fmt];
        if (!datei?.file) {
          errors.push(`Welle L: ${clipId}.${fmt} fehlt in messung.json`);
          continue;
        }
        const filePath = path.join(AUDIO_DIR, datei.file);
        if (!existsSync(filePath)) {
          errors.push(`Welle L: ${datei.file} fehlt`);
          continue;
        }
        const bytes = statSync(filePath).size;
        if (bytes === 0) errors.push(`Welle L: ${datei.file} ist leer`);
        if (bytes > AUDIO_MAX_BYTES) {
          errors.push(`Welle L: ${datei.file} ist ${bytes} B > ${AUDIO_MAX_BYTES} B`);
        }
        const head = readFileSync(filePath).subarray(0, 4);
        if (fmt === "ogg") {
          if (head.toString("ascii", 0, 4) !== "OggS") errors.push(`Welle L: ${datei.file} hat keinen OGG-Header`);
        } else {
          const id3 = head.toString("ascii", 0, 3) === "ID3";
          const frame = head[0] === 0xff && (head[1] & 0xe0) === 0xe0;
          if (!id3 && !frame) errors.push(`Welle L: ${datei.file} hat keinen MP3-Header`);
        }
        if (!(typeof datei.lufs === "number" || typeof datei.rmsDb === "number")) {
          errors.push(`Welle L: ${datei.file} hat keinen Lautheits-Messwert`);
        }
        if (!(typeof datei.duration === "number" && datei.duration > 0)) {
          errors.push(`Welle L: ${datei.file} hat keine Dauer`);
        }
        if (datei.bytes !== bytes) {
          errors.push(`Welle L: ${datei.file} Größe in messung.json (${datei.bytes}) weicht von Datei (${bytes}) ab`);
        }
      }
    }
    for (const id of AUDIO_MATRIX_IDS) {
      if (!audioArten.has(id)) errors.push(`Welle L: Matrix ${id} hat keinen Clip`);
    }
    // Keine ungemessenen Tondateien im Ordner.
    const gemessen = new Set(
      Object.values(clips).flatMap((eintrag) =>
        [eintrag?.files?.ogg?.file, eintrag?.files?.mp3?.file].filter(Boolean),
      ),
    );
    for (const name of readdirSync(AUDIO_DIR)) {
      if ((name.endsWith(".ogg") || name.endsWith(".mp3")) && !gemessen.has(name)) {
        errors.push(`Welle L: ${name} steht nicht in messung.json`);
      }
    }
  }
}
if (!existsSync(CREDITS_PATH)) {
  errors.push("Welle L: AUDIO_CREDITS.md fehlt");
} else {
  const credits = readFileSync(CREDITS_PATH, "utf8");
  if (!/CC0|CC-BY/.test(credits)) errors.push("Welle L: AUDIO_CREDITS.md nennt keine CC0-/CC-BY-Lizenz");
  if (!/https:\/\//.test(credits)) errors.push("Welle L: AUDIO_CREDITS.md nennt keine Quell-URL");
  for (const id of AUDIO_MATRIX_IDS) {
    if (!credits.includes(id)) errors.push(`Welle L: AUDIO_CREDITS.md nennt Matrix ${id} nicht`);
  }
  if (audioClips > 0) {
    for (const clipId of Object.keys(JSON.parse(readFileSync(path.join(AUDIO_DIR, "messung.json"), "utf8")).clips ?? {})) {
      if (!credits.includes(`\`${clipId}\``)) errors.push(`Welle L: AUDIO_CREDITS.md nennt Clip ${clipId} nicht`);
    }
  }
}
if (!existsSync(path.join(ROOT, "lib", "familieparty", "audio-matrix.ts"))) {
  errors.push("Welle L: lib/familieparty/audio-matrix.ts fehlt");
}
if (audioClips > 0) {
  const audioLines = [`Welle L Audio: ${audioClips} Clips, ${audioClips * 2} Dateien (OGG + MP3), je ≤ 50 KB, Matrix A-01 bis A-12`];
  lines.push(...audioLines);
}

/* Gate M: Ladegewicht der Szene (TV volle Modelle) und LOD-Grenze prüfen. */
const KERN = [
  "fluss", "ufer", "weg", "bruecke-neckarsteg", "bruecke-wartberg",
  "schild-neckarsteg", "schild-wartberg", "finale-schleuse-horkheim",
  ...GATE_G,
  ...GATE_I,
];
const GATE_M_TV_MAX_BYTES = 10_000_000;
let tvBytes = 0;
let lodBytes = 0;
for (const slug of KERN) {
  const voll = path.join(DIR, `${slug}.glb`);
  const lod = path.join(DIR, `${slug}-lod.glb`);
  if (!existsSync(voll)) {
    errors.push(`Gate M: ${slug}.glb fehlt`);
    continue;
  }
  tvBytes += statSync(voll).size;
  if (existsSync(lod)) lodBytes += statSync(lod).size;
}
if (tvBytes >= GATE_M_TV_MAX_BYTES) {
  errors.push(`Gate M: TV-Ladegewicht ${tvBytes} B >= ${GATE_M_TV_MAX_BYTES} B`);
}
lines.push(
  `Gate M: TV ${(tvBytes / 1e6).toFixed(2)} MB (${KERN.length} volle GLBs), ` +
    `Handy ${(lodBytes / 1e6).toFixed(2)} MB (LOD), Texturen alle ≤ 256 px`,
);

console.log(`FamilieParty 3D-Assets: ${files.length} volle Dateien, ${files.length} LOD-Dateien`);
for (const line of lines) console.log(`  ${line}`);
if (errors.length > 0) {
  console.error(`\n${errors.length} Fehler:`);
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}
console.log("\nAlle Prüfungen bestanden.");
