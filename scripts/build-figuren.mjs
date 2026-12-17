#!/usr/bin/env node
/**
 * FamilieParty · Welle H: vier Spielfiguren als PBR-GLB mit Animation.
 *
 *   node scripts/build-figuren.mjs
 *
 * Erzeugt je Figur:
 *   public/assets/familieparty3d/figur-0X.glb
 *   public/assets/familieparty3d/figur-0X-generator.html
 *
 * Einheit ist 1 cm wie bei allen Assets der Serie. Der Ursprung liegt unten
 * mittig, die Unterkante auf y = 0. Alle vier Figuren sind 3,6 × 7,0 × 3,6 cm
 * groß. Palette: #0b0d10, #c9a227, #f2efe9, #9aa3ad – kein Neon.
 *
 * Jede Figur ist ein skinned Mesh mit fünf Knochen (Rumpf, zwei Arme, zwei
 * Beine) und zwei Animationen: „Walk" und „Idle". Ein PBR-Material mit
 * 128er-Stofftextur und Vertexfarben. Die -lod.glb entsteht danach mit
 * gltf-transform (WebP + Draco), siehe README.
 */
import { writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const ROOT = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const DIR = path.join(ROOT, "public", "assets", "familieparty3d");
mkdirSync(DIR, { recursive: true });

const INK = "#0b0d10";
const BRASS = "#c9a227";
const CREAM = "#f2efe9";
const SLATE = "#9aa3ad";

/* ------------------------------------------------------------------ *
 * 1. Vier Figuren: gleiche Hülle, andere Kleidung und Kopfbedeckung
 * ------------------------------------------------------------------ */
const FIGUREN = [
  {
    nr: 1,
    name: "Messing",
    notiz: "Mütze, Messingrock, dunkle Hose",
    coat: BRASS,
    legs: INK,
    hat: "cap",
    hatFarbe: BRASS,
    band: INK,
    hair: INK,
  },
  {
    nr: 2,
    name: "Elfenbein",
    notiz: "hohe Mütze, heller Rock, Dutt",
    coat: CREAM,
    legs: SLATE,
    hat: "tall",
    hatFarbe: SLATE,
    band: BRASS,
    hair: INK,
  },
  {
    nr: 3,
    name: "Schiefer",
    notiz: "Kapuze, Schieferrock, heller Schal",
    coat: SLATE,
    legs: INK,
    hat: "hood",
    hatFarbe: SLATE,
    band: CREAM,
    hair: INK,
  },
  {
    nr: 4,
    name: "Nachtwächter",
    notiz: "breite Hutkrempe, dunkler Mantel, Messingknöpfe",
    coat: INK,
    legs: SLATE,
    hat: "brim",
    hatFarbe: INK,
    band: BRASS,
    hair: INK,
  },
];

/* ------------------------------------------------------------------ *
 * 2. Geometrie in Bind-Pose (Weltkoordinaten der Figur, cm)
 * ------------------------------------------------------------------ */
function farbe(hex) {
  const c = new THREE.Color(hex).convertSRGBToLinear();
  return [c.r, c.g, c.b];
}

function faerbe(geometry, hex) {
  const [r, g, b] = farbe(hex);
  const count = geometry.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geometry;
}

function zusammen(teile) {
  const merged = mergeGeometries(teile, false);
  for (const teil of teile) teil.dispose();
  if (!merged) throw new Error("Figuren-Geometrie nicht zusammenlegbar");
  merged.computeBoundingBox();
  return merged;
}

function zylinder(oben, unten, hoehe, x, y, z, segmente, hex) {
  const g = new THREE.CylinderGeometry(oben, unten, hoehe, segmente);
  g.translate(x, y, z);
  return faerbe(g, hex);
}

function kugel(radius, x, y, z, breite, hoehe, hex) {
  const g = new THREE.SphereGeometry(radius, breite, hoehe);
  g.translate(x, y, z);
  return faerbe(g, hex);
}

function kasten(breite, hoehe, tiefe, x, y, z, hex) {
  const g = new THREE.BoxGeometry(breite, hoehe, tiefe);
  g.translate(x, y, z);
  return faerbe(g, hex);
}

/** Rumpf mit Sockel, Kopf und Kopfbedeckung: alles am Knochen „torso". */
function rumpf(figur) {
  const teile = [];
  // Sockel: dunkle Scheibe mit Messingring, 3,6 cm Durchmesser, 0,35 cm dick.
  teile.push(zylinder(1.8, 1.8, 0.35, 0, 0.175, 0, 8, INK));
  teile.push(zylinder(1.45, 1.45, 0.06, 0, 0.38, 0, 8, BRASS));
  // Rock / Mantel.
  teile.push(zylinder(0.92, 1.14, 2.1, 0, 3.2, 0, 8, figur.coat));
  // Gürtel.
  teile.push(zylinder(1.0, 1.04, 0.24, 0, 2.55, 0, 8, figur.band));
  // Hals und Kopf.
  teile.push(zylinder(0.36, 0.4, 0.3, 0, 4.38, 0, 6, CREAM));
  teile.push(kugel(0.82, 0, 5.15, 0, 8, 5, CREAM));
  // Nase als kleine Kugel, damit die Blickrichtung lesbar ist.
  teile.push(kugel(0.16, 0, 5.05, 0.8, 5, 3, CREAM));

  if (figur.hat === "cap") {
    teile.push(zylinder(1.12, 1.12, 0.12, 0, 6.02, 0, 8, figur.hatFarbe));
    teile.push(zylinder(0.74, 0.84, 0.86, 0, 6.57, 0, 8, figur.hatFarbe));
    teile.push(zylinder(0.86, 0.88, 0.14, 0, 6.12, 0, 6, figur.band));
  } else if (figur.hat === "tall") {
    // Dutt hinten am Kopf.
    teile.push(kugel(0.42, 0, 5.5, -0.82, 6, 4, figur.hair));
    teile.push(zylinder(1.0, 1.0, 0.1, 0, 5.96, 0, 8, figur.hatFarbe));
    teile.push(zylinder(0.6, 0.78, 0.94, 0, 6.53, 0, 8, figur.hatFarbe));
    teile.push(zylinder(0.8, 0.82, 0.16, 0, 6.12, 0, 6, figur.band));
  } else if (figur.hat === "hood") {
    // Kapuze: Kopfschale plus spitzer Zipfel bis y = 7,0.
    const schale = new THREE.SphereGeometry(0.98, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.62);
    schale.translate(0, 5.15, 0);
    teile.push(faerbe(schale, figur.hatFarbe));
    const zipfel = new THREE.ConeGeometry(0.72, 1.15, 8);
    zipfel.translate(0, 6.425, 0);
    teile.push(faerbe(zipfel, figur.hatFarbe));
    // Schal.
    teile.push(zylinder(0.86, 0.96, 0.26, 0, 4.32, 0, 6, figur.band));
  } else {
    // Nachtwächter: breite Krempe, hoher Hut, Messingband und Knöpfe.
    teile.push(zylinder(1.25, 1.25, 0.12, 0, 6.0, 0, 8, figur.hatFarbe));
    teile.push(zylinder(0.68, 0.8, 0.94, 0, 6.53, 0, 8, figur.hatFarbe));
    teile.push(zylinder(0.8, 0.82, 0.18, 0, 6.2, 0, 6, figur.band));
    for (const y of [2.9, 3.45]) {
      teile.push(kasten(0.18, 0.18, 0.14, 0, y, 1.0, BRASS));
    }
  }

  return zusammen(teile);
}

/** Arm oder Bein: senkrechte Röhre mit leichtem Schräge-Schnitt, plus Fuß. */
function armGeometrie(seite, figur) {
  const x = seite * 1.22;
  const g = new THREE.CylinderGeometry(0.28, 0.24, 1.65, 6);
  g.rotateZ(-seite * 0.1);
  g.translate(x + seite * 0.08, 3.3, 0);
  faerbe(g, figur.coat);
  const hand = kugel(0.27, x + seite * 0.16, 2.36, 0, 5, 3, CREAM);
  return zusammen([g, hand]);
}

function beinGeometrie(seite, figur) {
  const x = seite * 0.5;
  const teile = [];
  teile.push(zylinder(0.42, 0.34, 1.85, x, 1.275, 0, 8, figur.legs));
  teile.push(kasten(0.54, 0.24, 0.92, x, 0.47, 0.16, INK));
  return zusammen(teile);
}

/* ------------------------------------------------------------------ *
 * 3. Stofftextur als PNG (helle Körnung, multipliziert die Vertexfarben)
 * ------------------------------------------------------------------ */
function crc32(buf) {
  let c;
  const table =
    crc32.table ??
    (crc32.table = (() => {
      const t = new Uint32Array(256);
      for (let n = 0; n < 256; n += 1) {
        c = n;
        for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        t[n] = c >>> 0;
      }
      return t;
    })());
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) crc = table[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function stoffPng(size = 128, seed = 20261218) {
  let a = seed >>> 0;
  const rand = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), 1 | t);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y += 1) {
    const row = y * (size * 4 + 1);
    raw[row] = 0;
    for (let x = 0; x < size; x += 1) {
      const i = row + 1 + x * 4;
      const webung = (x % 4 < 2 ? 3 : -3) + (y % 4 < 2 ? 2 : -2);
      const grain = (rand() - 0.5) * 16;
      const v = Math.max(205, Math.min(255, 238 + webung + grain));
      raw[i] = v;
      raw[i + 1] = v;
      raw[i + 2] = v;
      raw[i + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

/* ------------------------------------------------------------------ *
 * 4. Animationen: Walk und Idle als Quaternion-Spuren der Knochen
 * ------------------------------------------------------------------ */
const GRAD = Math.PI / 180;

function quibX(grad) {
  const h = (grad * GRAD) / 2;
  return [Math.sin(h), 0, 0, Math.cos(h)];
}

function quibY(grad) {
  const h = (grad * GRAD) / 2;
  return [0, Math.sin(h), 0, Math.cos(h)];
}

function quibZ(grad) {
  const h = (grad * GRAD) / 2;
  return [0, 0, Math.sin(h), Math.cos(h)];
}

/**
 * Knochenreihenfolge in skin.joints:
 * 0 = torso (Knoten 1), 1 = armL (2), 2 = armR (3), 3 = legL (4), 4 = legR (5)
 */
function animationen() {
  const walkZeiten = [0, 0.2, 0.4, 0.6, 0.8];
  const phase = (index) => Math.sin((index / 4) * Math.PI * 2);
  const walk = {
    name: "Walk",
    times: walkZeiten,
    tracks: [
      { node: 2, path: "rotation", values: walkZeiten.map((_, i) => quibX(32 * phase(i))) },
      { node: 3, path: "rotation", values: walkZeiten.map((_, i) => quibX(-32 * phase(i))) },
      { node: 4, path: "rotation", values: walkZeiten.map((_, i) => quibX(-24 * phase(i))) },
      { node: 5, path: "rotation", values: walkZeiten.map((_, i) => quibX(24 * phase(i))) },
      {
        node: 1,
        path: "translation",
        values: walkZeiten.map((_, i) => [0, 2.15 + Math.abs(phase(i)) * 0.1, 0]),
      },
    ],
  };
  const idleZeiten = [0, 0.6, 1.2, 1.8, 2.4];
  const idlePhase = (index) => Math.sin((index / 4) * Math.PI * 2);
  const idle = {
    name: "Idle",
    times: idleZeiten,
    tracks: [
      { node: 2, path: "rotation", values: idleZeiten.map((_, i) => quibX(6 * idlePhase(i))) },
      { node: 3, path: "rotation", values: idleZeiten.map((_, i) => quibX(-5 * idlePhase(i))) },
      { node: 4, path: "rotation", values: idleZeiten.map((_, i) => quibX(2 * idlePhase(i))) },
      { node: 5, path: "rotation", values: idleZeiten.map((_, i) => quibX(-2 * idlePhase(i))) },
      { node: 1, path: "rotation", values: idleZeiten.map((_, i) => quibZ(1.6 * idlePhase(i))) },
      {
        node: 1,
        path: "translation",
        values: idleZeiten.map((_, i) => [0, 2.15 + Math.abs(idlePhase(i)) * 0.05, 0]),
      },
    ],
  };
  return [idle, walk];
}

/* ------------------------------------------------------------------ *
 * 5. GLB schreiben (skinned Mesh, Animationen, PBR)
 * ------------------------------------------------------------------ */
function schreibeGlb(figur, teile, png, slug) {
  // Ein Mesh aus fünf Teilen; jeder Vertex gehört zu genau einem Knochen.
  const knochenJeTeil = { rumpf: 0, armL: 1, armR: 2, legL: 3, legR: 4 };
  const positionen = [];
  const normalen = [];
  const uvs = [];
  const farben = [];
  const gelenke = [];
  const gewichte = [];
  const indizes = [];
  let basis = 0;

  for (const [name, geometry] of Object.entries(teile)) {
    const pos = geometry.attributes.position.array;
    const nor = geometry.attributes.normal.array;
    const uv = geometry.attributes.uv.array;
    const col = geometry.attributes.color.array;
    const idx = geometry.index.array;
    const count = geometry.attributes.position.count;
    const knochen = knochenJeTeil[name];
    for (let i = 0; i < count; i += 1) {
      positionen.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
      normalen.push(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]);
      uvs.push(uv[i * 2], uv[i * 2 + 1]);
      farben.push(col[i * 3], col[i * 3 + 1], col[i * 3 + 2]);
      gelenke.push(knochen, 0, 0, 0);
      gewichte.push(1, 0, 0, 0);
    }
    for (let i = 0; i < idx.length; i += 1) indizes.push(basis + idx[i]);
    basis += count;
    geometry.dispose();
  }

  const bb = new THREE.Box3();
  for (let i = 0; i < positionen.length; i += 3) {
    bb.expandByPoint(new THREE.Vector3(positionen[i], positionen[i + 1], positionen[i + 2]));
  }
  const min = [bb.min.x, bb.min.y, bb.min.z];
  const max = [bb.max.x, bb.max.y, bb.max.z];

  const chunks = [];
  let offset = 0;
  const views = [];
  const add = (typed, target) => {
    const bytes = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
    const pad = (4 - (bytes.length % 4)) % 4;
    const view = { buffer: 0, byteOffset: offset, byteLength: bytes.length };
    if (target) view.target = target;
    views.push(view);
    chunks.push(bytes, Buffer.alloc(pad));
    offset += bytes.length + pad;
    return views.length - 1;
  };

  const accessors = [];
  const accessor = (entry) => {
    accessors.push(entry);
    return accessors.length - 1;
  };

  const vPos = add(new Float32Array(positionen), 34962);
  const vNor = add(new Float32Array(normalen), 34962);
  const vUv = add(new Float32Array(uvs), 34962);
  const vCol = add(new Float32Array(farben), 34962);
  const vJnt = add(new Uint16Array(gelenke), 34962);
  const vWgt = add(new Float32Array(gewichte), 34962);
  const vIdx = add(new Uint32Array(indizes), 34963);
  const vImg = add(png);

  const aPos = accessor({
    bufferView: vPos,
    componentType: 5126,
    count: basis,
    type: "VEC3",
    min,
    max,
  });
  const aNor = accessor({ bufferView: vNor, componentType: 5126, count: basis, type: "VEC3" });
  const aUv = accessor({ bufferView: vUv, componentType: 5126, count: basis, type: "VEC2" });
  const aCol = accessor({ bufferView: vCol, componentType: 5126, count: basis, type: "VEC3" });
  const aJnt = accessor({ bufferView: vJnt, componentType: 5123, count: basis, type: "VEC4" });
  const aWgt = accessor({ bufferView: vWgt, componentType: 5126, count: basis, type: "VEC4" });
  const aIdx = accessor({
    bufferView: vIdx,
    componentType: 5125,
    count: indizes.length,
    type: "SCALAR",
  });

  // Inverse Bind-Matrizen der fünf Knochen (reine Verschiebungen).
  const knochenPositionen = [
    [0, 2.15, 0], // torso (Knoten 1)
    [-1.22, 4.15, 0], // armL (Knoten 2)
    [1.22, 4.15, 0], // armR (Knoten 3)
    [-0.5, 2.15, 0], // legL (Knoten 4)
    [0.5, 2.15, 0], // legR (Knoten 5)
  ];
  const ibm = new Float32Array(5 * 16);
  knochenPositionen.forEach(([x, y, z], index) => {
    const m = new THREE.Matrix4().makeTranslation(-x, -y, -z);
    ibm.set(m.elements, index * 16);
  });
  const vIbm = add(ibm);
  const aIbm = accessor({ bufferView: vIbm, componentType: 5126, count: 5, type: "MAT4" });

  // Animations-Zugriffe
  const animations = [];
  for (const clip of animationen()) {
    const timeBytes = new Float32Array(clip.times);
    const vTime = add(timeBytes);
    const aTime = accessor({
      bufferView: vTime,
      componentType: 5126,
      count: clip.times.length,
      type: "SCALAR",
      min: [Math.min(...clip.times)],
      max: [Math.max(...clip.times)],
    });
    const samplers = [];
    const channels = [];
    let samplerIndex = 0;
    for (const track of clip.tracks) {
      const flat = new Float32Array(track.values.flat());
      const vOut = add(flat);
      const output = accessor({
        bufferView: vOut,
        componentType: 5126,
        count: track.values.length,
        type: track.path === "rotation" ? "VEC4" : "VEC3",
      });
      samplers.push({ input: aTime, output, interpolation: "LINEAR" });
      channels.push({ sampler: samplerIndex, target: { node: track.node, path: track.path } });
      samplerIndex += 1;
    }
    animations.push({ name: clip.name, samplers, channels });
  }

  const json = {
    asset: { version: "2.0", generator: "FamilieParty build-figuren.mjs" },
    scene: 0,
    scenes: [{ name: slug, nodes: [0] }],
    nodes: [
      { name: slug, mesh: 0, skin: 0, children: [1, 2, 3, 4, 5] },
      { name: "torso", translation: [0, 2.15, 0] },
      { name: "armL", translation: [-1.22, 4.15, 0] },
      { name: "armR", translation: [1.22, 4.15, 0] },
      { name: "legL", translation: [-0.5, 2.15, 0] },
      { name: "legR", translation: [0.5, 2.15, 0] },
    ],
    skins: [
      {
        name: `${slug}_rig`,
        joints: [1, 2, 3, 4, 5],
        skeleton: 1,
        inverseBindMatrices: aIbm,
      },
    ],
    meshes: [
      {
        name: slug,
        primitives: [
          {
            attributes: {
              POSITION: aPos,
              NORMAL: aNor,
              TEXCOORD_0: aUv,
              COLOR_0: aCol,
              JOINTS_0: aJnt,
              WEIGHTS_0: aWgt,
            },
            indices: aIdx,
            material: 0,
          },
        ],
      },
    ],
    materials: [
      {
        name: `${slug}_pbr`,
        pbrMetallicRoughness: {
          baseColorTexture: { index: 0 },
          metallicFactor: 0.3,
          roughnessFactor: 0.65,
        },
      },
    ],
    textures: [{ source: 0, sampler: 0 }],
    samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }],
    images: [{ bufferView: vImg, mimeType: "image/png" }],
    animations,
    accessors,
    bufferViews: views,
    buffers: [{ byteLength: offset }],
  };

  const jsonBuf = Buffer.from(JSON.stringify(json), "utf8");
  const jsonPad = (4 - (jsonBuf.length % 4)) % 4;
  const jsonPadded = Buffer.concat([jsonBuf, Buffer.alloc(jsonPad, 0x20)]);
  const bin = Buffer.concat(chunks);
  const header = Buffer.alloc(12);
  header.write("glTF", 0, "ascii");
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(12 + 8 + jsonPadded.length + 8 + bin.length, 8);
  const jHead = Buffer.alloc(8);
  jHead.writeUInt32LE(jsonPadded.length, 0);
  jHead.write("JSON", 4, "ascii");
  const bHead = Buffer.alloc(8);
  bHead.writeUInt32LE(bin.length, 0);
  bHead.write("BIN\0", 4, "ascii");
  return { glb: Buffer.concat([header, jHead, jsonPadded, bHead, bin]), triangles: indizes.length / 3, min, max };
}

/* ------------------------------------------------------------------ *
 * 6. Generator-Seite (Browser, Three.js lokal)
 * ------------------------------------------------------------------ */
function generatorHtml(figur) {
  const slug = `figur-0${figur.nr}`;
  return `<!doctype html>
<!--
  FamilieParty · 3D-Generator "${slug}" (Welle H, Figur ${figur.name})
  Einzeldatei ohne Build. three.js liegt lokal unter ./vendor/, deshalb über
  einen HTTP-Server öffnen: python3 -m http.server 8099
  Button "Als .glb speichern" exportiert ${slug}.glb (1 Einheit = 1 cm,
  Ursprung unten mittig, Unterkante y = 0, 3,6 × 7,0 × 3,6 cm, Animationen
  Idle + Walk). Palette #0b0d10 #c9a227 #f2efe9 #9aa3ad.
-->
<html lang="de">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>FamilieParty · ${slug} (${figur.name}, Welle H)</title>
    <style>
      * { box-sizing: border-box; }
      html, body { height: 100%; margin: 0; }
      body { background: radial-gradient(120% 90% at 50% 8%, #1a1d22 0%, #0b0d10 60%); color: #f2efe9; font: 14px/1.45 system-ui, sans-serif; overflow: hidden; }
      canvas { display: block; width: 100%; height: 100%; }
      #hud { position: fixed; top: 16px; left: 16px; width: 264px; background: rgba(11,13,16,0.88); border: 1px solid rgba(201,162,39,0.35); border-radius: 12px; padding: 14px; }
      h1 { margin: 0 0 4px; font-size: 14px; letter-spacing: 0.14em; text-transform: uppercase; }
      h1 span { color: #c9a227; }
      p { margin: 0 0 10px; font-size: 11.5px; color: #9aa3ad; }
      .row { display: flex; gap: 8px; }
      button { flex: 1; width: 100%; cursor: pointer; font: inherit; font-size: 12px; color: #f2efe9; background: #1a1f25; border: 1px solid rgba(201,162,39,0.5); border-radius: 8px; padding: 8px 10px; }
      button:hover { border-color: #c9a227; }
      #status { margin: 10px 0 0; font-size: 11px; color: #9aa3ad; min-height: 15px; }
    </style>
    <script type="importmap">
      { "imports": { "three": "./vendor/three.module.js", "three/addons/": "./vendor/addons/" } }
    </script>
  </head>
  <body>
    <canvas id="view"></canvas>
    <div id="hud">
      <h1>${slug} <span>· Welle H</span></h1>
      <p>${figur.name} · ${figur.notiz} · 3,6 × 7,0 × 3,6 cm · PBR, Idle + Walk</p>
      <div class="row">
        <button id="clip" type="button">Animation: Idle</button>
        <button id="save" class="primary" type="button">Als .glb speichern</button>
      </div>
      <p id="status">Bereit.</p>
    </div>
    <script type="module">
      import * as THREE from "three";
      import { OrbitControls } from "three/addons/controls/OrbitControls.js";
      import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
      import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

      const SLUG = "${slug}";
      const INK = "${INK}", BRASS = "${BRASS}", CREAM = "${CREAM}", SLATE = "${SLATE}";
      const FIGUR = ${JSON.stringify({ name: figur.name, coat: figur.coat, legs: figur.legs, hat: figur.hat, hatFarbe: figur.hatFarbe, band: figur.band, hair: figur.hair })};
      const statusEl = document.getElementById("status");

      function faerbe(geometry, hex) {
        const c = new THREE.Color(hex).convertSRGBToLinear();
        const count = geometry.attributes.position.count;
        const colors = new Float32Array(count * 3);
        for (let i = 0; i < count; i += 1) { colors[i*3] = c.r; colors[i*3+1] = c.g; colors[i*3+2] = c.b; }
        geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
        return geometry;
      }
      function zyl(oben, unten, h, x, y, z, seg, hex) {
        const g = new THREE.CylinderGeometry(oben, unten, h, seg); g.translate(x, y, z); return faerbe(g, hex);
      }
      function kugel(r, x, y, z, b, h, hex) {
        const g = new THREE.SphereGeometry(r, b, h); g.translate(x, y, z); return faerbe(g, hex);
      }
      function kasten(b, h, t, x, y, z, hex) {
        const g = new THREE.BoxGeometry(b, h, t); g.translate(x, y, z); return faerbe(g, hex);
      }

      // Ein skinnedMesh mit fünf Knochen; Bind-Pose wie in build-figuren.mjs.
      const rig = new THREE.Group();
      const knochen = {
        torso: new THREE.Bone(), armL: new THREE.Bone(), armR: new THREE.Bone(),
        legL: new THREE.Bone(), legR: new THREE.Bone(),
      };
      knochen.torso.position.set(0, 2.15, 0);
      knochen.armL.position.set(-1.22, 4.15, 0);
      knochen.armR.position.set(1.22, 4.15, 0);
      knochen.legL.position.set(-0.5, 2.15, 0);
      knochen.legR.position.set(0.5, 2.15, 0);
      rig.add(knochen.torso, knochen.armL, knochen.armR, knochen.legL, knochen.legR);
      knochen.torso.updateMatrixWorld(true);

      const teile = [];
      function teil(joint, geos) {
        const g = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
        const count = g.attributes.position.count;
        const j = new Uint16Array(count * 4);
        const w = new Float32Array(count * 4);
        const index = ["torso", "armL", "armR", "legL", "legR"].indexOf(joint);
        for (let i = 0; i < count; i += 1) { j[i*4] = index; w[i*4] = 1; }
        g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(j, 4));
        g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(w, 4));
        teile.push(g);
      }

      const rumpfTeile = [
        zyl(1.8, 1.8, 0.35, 0, 0.175, 0, 8, INK),
        zyl(1.45, 1.45, 0.06, 0, 0.38, 0, 8, BRASS),
        zyl(0.92, 1.14, 2.1, 0, 3.2, 0, 8, FIGUR.coat),
        zyl(1.0, 1.04, 0.24, 0, 2.55, 0, 8, FIGUR.band),
        zyl(0.36, 0.4, 0.3, 0, 4.38, 0, 6, CREAM),
        kugel(0.82, 0, 5.15, 0, 8, 5, CREAM),
        kugel(0.16, 0, 5.05, 0.8, 5, 3, CREAM),
      ];
      if (FIGUR.hat === "cap") {
        rumpfTeile.push(zyl(1.12, 1.12, 0.12, 0, 6.02, 0, 8, FIGUR.hatFarbe));
        rumpfTeile.push(zyl(0.74, 0.84, 0.86, 0, 6.57, 0, 8, FIGUR.hatFarbe));
        rumpfTeile.push(zyl(0.86, 0.88, 0.14, 0, 6.12, 0, 6, FIGUR.band));
      } else if (FIGUR.hat === "tall") {
        rumpfTeile.push(kugel(0.42, 0, 5.5, -0.82, 6, 4, FIGUR.hair));
        rumpfTeile.push(zyl(1.0, 1.0, 0.1, 0, 5.96, 0, 8, FIGUR.hatFarbe));
        rumpfTeile.push(zyl(0.6, 0.78, 0.94, 0, 6.53, 0, 8, FIGUR.hatFarbe));
        rumpfTeile.push(zyl(0.8, 0.82, 0.16, 0, 6.12, 0, 6, FIGUR.band));
      } else if (FIGUR.hat === "hood") {
        const schale = new THREE.SphereGeometry(0.98, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.62);
        schale.translate(0, 5.15, 0);
        rumpfTeile.push(faerbe(schale, FIGUR.hatFarbe));
        const zipfel = new THREE.ConeGeometry(0.72, 1.15, 8);
        zipfel.translate(0, 6.425, 0);
        rumpfTeile.push(faerbe(zipfel, FIGUR.hatFarbe));
        rumpfTeile.push(zyl(0.86, 0.96, 0.26, 0, 4.32, 0, 6, FIGUR.band));
      } else {
        rumpfTeile.push(zyl(1.25, 1.25, 0.12, 0, 6.0, 0, 8, FIGUR.hatFarbe));
        rumpfTeile.push(zyl(0.68, 0.8, 0.94, 0, 6.53, 0, 8, FIGUR.hatFarbe));
        rumpfTeile.push(zyl(0.8, 0.82, 0.18, 0, 6.2, 0, 6, FIGUR.band));
        for (const y of [2.9, 3.45]) rumpfTeile.push(kasten(0.18, 0.18, 0.14, 0, y, 1.0, BRASS));
      }
      teil("torso", rumpfTeile);

      for (const seite of [-1, 1]) {
        const arm = new THREE.CylinderGeometry(0.28, 0.24, 1.65, 6);
        arm.rotateZ(-seite * 0.1);
        arm.translate(seite * 1.22 + seite * 0.08, 3.3, 0);
        faerbe(arm, FIGUR.coat);
        teil(seite < 0 ? "armL" : "armR", [arm, kugel(0.27, seite * 1.38, 2.36, 0, 5, 3, CREAM)]);
        const bein = zyl(0.42, 0.34, 1.85, seite * 0.5, 1.275, 0, 6, FIGUR.legs);
        const fuss = kasten(0.54, 0.24, 0.92, seite * 0.5, 0.47, 0.16, INK);
        teil(seite < 0 ? "legL" : "legR", [bein, fuss]);
      }

      const geometry = mergeGeometries(teile, false);
      geometry.computeBoundingBox();
      const textur = (() => {
        const c = document.createElement("canvas"); c.width = c.height = 128;
        const ctx = c.getContext("2d");
        ctx.fillStyle = "#f2f2f2"; ctx.fillRect(0, 0, 128, 128);
        ctx.globalAlpha = 0.12;
        for (let y = 0; y < 128; y += 4) { ctx.fillStyle = y % 8 ? "#fff" : "#000"; ctx.fillRect(0, y, 128, 2); }
        ctx.globalAlpha = 1;
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
      })();
      const material = new THREE.MeshStandardMaterial({ map: textur, vertexColors: true, metalness: 0.3, roughness: 0.65 });
      const mesh = new THREE.SkinnedMesh(geometry, material);
      mesh.name = SLUG.replace("-", "_");
      mesh.bind(new THREE.Skeleton([knochen.torso, knochen.armL, knochen.armR, knochen.legL, knochen.legR]));
      rig.add(mesh);

      // Clips wie im GLB: Idle (2,4 s) und Walk (0,8 s).
      function qx(g) { return new THREE.Quaternion().setFromEuler(new THREE.Euler(g * Math.PI / 180, 0, 0)).toArray(); }
      function qz(g) { return new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, g * Math.PI / 180)).toArray(); }
      const idleTimes = [0, 0.6, 1.2, 1.8, 2.4];
      const idle = new THREE.AnimationClip("Idle", 2.4, [
        new THREE.QuaternionKeyframeTrack("armL.quaternion", idleTimes, idleTimes.map((_, i) => qx(6 * Math.sin(i / 4 * Math.PI * 2))).flat()),
        new THREE.QuaternionKeyframeTrack("armR.quaternion", idleTimes, idleTimes.map((_, i) => qx(-5 * Math.sin(i / 4 * Math.PI * 2))).flat()),
        new THREE.QuaternionKeyframeTrack("legL.quaternion", idleTimes, idleTimes.map((_, i) => qx(2 * Math.sin(i / 4 * Math.PI * 2))).flat()),
        new THREE.QuaternionKeyframeTrack("legR.quaternion", idleTimes, idleTimes.map((_, i) => qx(-2 * Math.sin(i / 4 * Math.PI * 2))).flat()),
        new THREE.QuaternionKeyframeTrack("torso.quaternion", idleTimes, idleTimes.map((_, i) => qz(1.6 * Math.sin(i / 4 * Math.PI * 2))).flat()),
        new THREE.VectorKeyframeTrack("torso.position", idleTimes, idleTimes.map((_, i) => [0, 2.15 + Math.abs(Math.sin(i / 4 * Math.PI * 2)) * 0.05, 0]).flat()),
      ]);
      const walkTimes = [0, 0.2, 0.4, 0.6, 0.8];
      const walk = new THREE.AnimationClip("Walk", 0.8, [
        new THREE.QuaternionKeyframeTrack("armL.quaternion", walkTimes, walkTimes.map((_, i) => qx(32 * Math.sin(i / 4 * Math.PI * 2))).flat()),
        new THREE.QuaternionKeyframeTrack("armR.quaternion", walkTimes, walkTimes.map((_, i) => qx(-32 * Math.sin(i / 4 * Math.PI * 2))).flat()),
        new THREE.QuaternionKeyframeTrack("legL.quaternion", walkTimes, walkTimes.map((_, i) => qx(-24 * Math.sin(i / 4 * Math.PI * 2))).flat()),
        new THREE.QuaternionKeyframeTrack("legR.quaternion", walkTimes, walkTimes.map((_, i) => qx(24 * Math.sin(i / 4 * Math.PI * 2))).flat()),
        new THREE.VectorKeyframeTrack("torso.position", walkTimes, walkTimes.map((_, i) => [0, 2.15 + Math.abs(Math.sin(i / 4 * Math.PI * 2)) * 0.1, 0]).flat()),
      ]);

      const canvas = document.getElementById("view");
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(window.innerWidth, window.innerHeight, false);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      const scene = new THREE.Scene();
      scene.background = new THREE.Color("#0b0d10");
      scene.add(new THREE.HemisphereLight("#f2efe9", "#0b0d10", 2.1));
      const key = new THREE.DirectionalLight("#ffe6bf", 3.0);
      key.position.set(7, 11, 9);
      scene.add(key);
      const rim = new THREE.DirectionalLight("#9aa3ad", 1.0);
      rim.position.set(-8, 5, -7);
      scene.add(rim);
      scene.add(rig);
      const camera = new THREE.PerspectiveCamera(32, window.innerWidth / window.innerHeight, 0.1, 200);
      camera.position.set(10, 8, 13);
      const controls = new OrbitControls(camera, canvas);
      controls.target.set(0, 3.4, 0);
      controls.update();

      const mixer = new THREE.AnimationMixer(rig);
      let modus = "Idle";
      const aktion = mixer.clipAction(idle);
      aktion.play();
      document.getElementById("clip").addEventListener("click", () => {
        modus = modus === "Idle" ? "Walk" : "Idle";
        mixer.stopAllAction();
        mixer.clipAction(modus === "Idle" ? idle : walk).reset().play();
        document.getElementById("clip").textContent = "Animation: " + modus;
      });

      document.getElementById("save").addEventListener("click", async () => {
        try {
          const exporter = new GLTFExporter();
          const data = await exporter.parseAsync(rig, { binary: true, onlyVisible: true, animations: [idle, walk] });
          const blob = new Blob([data], { type: "model/gltf-binary" });
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = url;
          link.download = SLUG + ".glb";
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 4000);
          statusEl.textContent = SLUG + ".glb · " + (blob.size / 1024).toFixed(0) + " KB";
        } catch (error) {
          statusEl.textContent = "Export fehlgeschlagen: " + error.message;
        }
      });

      window.addEventListener("resize", () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight, false);
      });
      let letzte = performance.now();
      renderer.setAnimationLoop(() => {
        const jetzt = performance.now();
        mixer.update((jetzt - letzte) / 1000);
        letzte = jetzt;
        controls.update();
        renderer.render(scene, camera);
      });
      window.__figur = { rig, mesh, geometry, material, idle, walk, SLUG };
    </script>
  </body>
</html>
`;
}

/* ------------------------------------------------------------------ *
 * 7. Lauf
 * ------------------------------------------------------------------ */
const png = stoffPng();
const report = [];
for (const figur of FIGUREN) {
  const slug = `figur-0${figur.nr}`;
  const teile = {
    rumpf: rumpf(figur),
    armL: armGeometrie(-1, figur),
    armR: armGeometrie(1, figur),
    legL: beinGeometrie(-1, figur),
    legR: beinGeometrie(1, figur),
  };
  const { glb, triangles, min, max } = schreibeGlb(figur, teile, png, slug);
  writeFileSync(path.join(DIR, `${slug}.glb`), glb);
  writeFileSync(path.join(DIR, `${slug}-generator.html`), generatorHtml(figur));
  report.push({
    slug,
    name: figur.name,
    triangles,
    size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]],
    min,
    max,
    bytes: glb.length,
  });
}
console.log(JSON.stringify(report, null, 2));
