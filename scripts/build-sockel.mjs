#!/usr/bin/env node
/**
 * FamilieParty · Welle G: acht Feld-Sockel als PBR-GLB.
 *
 *   node scripts/build-sockel.mjs
 *
 * Erzeugt je Typ sockel-01..08:
 *   public/assets/familieparty3d/sockel-0X.glb
 *   public/assets/familieparty3d/sockel-0X-generator.html
 *
 * Einheit ist 1 cm wie bei allen Assets der Serie. Der Ursprung liegt unten
 * mittig, die Unterkante auf y = 0. Palette: #0b0d10, #c9a227, #f2efe9,
 * #9aa3ad – kein Neon. Ein Mesh, ein PBR-Material, eine 256er-Textur.
 *
 * Die -lod.glb entsteht danach mit gltf-transform (WebP + Draco), siehe
 * README. Dieses Skript schreibt nur die volle Fassung und die Generator-Seite.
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

/* ------------------------------------------------------------------ *
 * 1. Typen: acht Sockel für die zwanzig Felder
 * ------------------------------------------------------------------ */
const STEIN = "#5c626b";
const STEIN_HELL = "#8b939d";
const MESSING = "#c9a227";
const LICHT = "#f2efe9";
const DUNKEL = "#1a1f25";

// [Art, Maße, Position, Drehung, Farbe]
// b = Box (b, h, t), c = Zylinder (r oben, r unten, h, seg), t = Torus (R, r, seg)
const TYPEN = [
  {
    nr: 1,
    name: "Start",
    teile: [
      ["t", [4.55, 0.16, 8, 8], [0, 0.9, 0], MESSING],
      ["c", [1.5, 1.7, 0.14, 8], [0, 0.95, 0], STEIN_HELL],
      ["c", [0.55, 0.55, 0.18, 8], [0, 1.02, 0], MESSING],
    ],
  },
  {
    nr: 2,
    name: "Taler",
    teile: [
      ["t", [4.3, 0.13, 6, 8], [0, 0.9, 0], MESSING],
      ["c", [0.28, 0.32, 0.15, 6], [3.4, 0.96, 0], MESSING],
      ["c", [0.28, 0.32, 0.15, 6], [-1.7, 0.96, 2.95], MESSING],
      ["c", [0.28, 0.32, 0.15, 6], [-1.7, 0.96, -2.95], MESSING],
    ],
  },
  {
    nr: 3,
    name: "Schlüssel",
    teile: [
      ["t", [4.45, 0.12, 6, 8], [0, 0.9, 0], MESSING],
      ["b", [2.6, 0.12, 0.42], [0, 0.95, 0], 0, MESSING],
      ["b", [0.7, 0.12, 1.2], [0.95, 0.95, 0.6], 0, MESSING],
      ["c", [0.8, 0.8, 0.12, 8], [-1.1, 0.94, 0], LICHT],
    ],
  },
  {
    nr: 4,
    name: "Duell",
    teile: [
      ["b", [5.4, 0.12, 0.44], [0, 0.95, 0], Math.PI / 4, MESSING],
      ["b", [5.4, 0.12, 0.44], [0, 0.95, 0], -Math.PI / 4, MESSING],
      ["c", [0.55, 0.6, 0.16, 8], [0, 0.98, 0], LICHT],
      ["c", [0.24, 0.26, 0.12, 6], [3.5, 0.95, 3.5], STEIN_HELL],
      ["c", [0.24, 0.26, 0.12, 6], [-3.5, 0.95, 3.5], STEIN_HELL],
      ["c", [0.24, 0.26, 0.12, 6], [3.5, 0.95, -3.5], STEIN_HELL],
      ["c", [0.24, 0.26, 0.12, 6], [-3.5, 0.95, -3.5], STEIN_HELL],
    ],
  },
  {
    nr: 5,
    name: "Nacht",
    teile: [
      ["t", [4.4, 0.12, 6, 8], [0, 0.9, 0], STEIN_HELL],
      ["c", [1.9, 2.0, 0.1, 10], [0.3, 0.94, 0], DUNKEL],
      ["c", [1.25, 1.3, 0.14, 10], [1.05, 0.97, 0], LICHT],
    ],
  },
  {
    nr: 6,
    name: "Ereignis",
    teile: [
      ["b", [4.2, 0.12, 0.38], [0, 0.95, 1.05], 0, LICHT],
      ["b", [3.4, 0.12, 0.38], [0, 0.95, -0.25], Math.PI / 3, LICHT],
      ["b", [3.4, 0.12, 0.38], [0, 0.95, -0.25], -Math.PI / 3, LICHT],
      ["c", [0.42, 0.45, 0.14, 8], [0, 0.98, 0.15], MESSING],
    ],
  },
  {
    nr: 7,
    name: "Handel",
    teile: [
      ["b", [5.2, 0.12, 0.4], [0, 0.95, 1.65], 0, MESSING],
      ["b", [5.2, 0.12, 0.4], [0, 0.95, -1.65], 0, MESSING],
      ["c", [0.3, 0.34, 0.16, 6], [2.35, 0.96, 0], MESSING],
      ["c", [0.3, 0.34, 0.16, 6], [-2.35, 0.96, 0], MESSING],
      ["c", [1.1, 1.2, 0.12, 8], [0, 0.95, 0], STEIN_HELL],
    ],
  },
  {
    nr: 8,
    name: "Weg",
    teile: [
      ["b", [3.9, 0.12, 0.42], [1.2, 0.95, 0], Math.PI / 5, MESSING],
      ["b", [3.9, 0.12, 0.42], [-1.2, 0.95, 0], -Math.PI / 5, MESSING],
      ["c", [0.9, 1.0, 0.16, 8], [0, 0.97, -1.25], LICHT],
      ["t", [4.35, 0.1, 6, 8], [0, 0.9, 0], STEIN_HELL],
    ],
  },
];

const BASIS_PROFIL = [
  [0.0001, 0],
  [4.9, 0],
  [5.15, 0.05],
  [5.4, 0.28],
  [5.7, 0.55],
  [5.92, 0.78],
  [5.9508, 0.8],
  [5.9508, 0.87],
  [5.86, 0.9],
  [0.0001, 0.9],
];

/* ------------------------------------------------------------------ *
 * 2. Geometrie in Node bauen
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

function baueGeometrie(typ) {
  const teile = [];
  const profil = BASIS_PROFIL.map(([r, y]) => new THREE.Vector2(r, y));
  const basis = new THREE.LatheGeometry(profil, 8);
  basis.rotateY(Math.PI / 8);
  teile.push(faerbe(basis, STEIN));
  for (const teil of typ.teile) {
    const [art, masse, pos, wert] = teil;
    let geo;
    if (art === "b") {
      geo = new THREE.BoxGeometry(masse[0], masse[1], masse[2]);
      geo.rotateY(wert ?? 0);
      geo.translate(pos[0], pos[1], pos[2]);
      teile.push(faerbe(geo, teil[4]));
    } else if (art === "c") {
      geo = new THREE.CylinderGeometry(masse[0], masse[1], masse[2], masse[3]);
      geo.translate(pos[0], pos[1], pos[2]);
      teile.push(faerbe(geo, teil[4]));
    } else {
      const [R, r, seg, seg2] = masse;
      geo = new THREE.TorusGeometry(R, r, seg, seg2);
      geo.rotateX(Math.PI / 2);
      geo.translate(pos[0], pos[1], pos[2]);
      teile.push(faerbe(geo, wert));
    }
  }
  const merged = mergeGeometries(teile, false);
  for (const teil of teile) teil.dispose();
  if (!merged) throw new Error("Sockel-Geometrie nicht zusammenlegbar");
  merged.computeBoundingBox();
  return merged;
}

/* ------------------------------------------------------------------ *
 * 3. Textur als PNG (Stein mit feiner Körnung)
 * ------------------------------------------------------------------ */
function crc32(buf) {
  let c;
  const table = crc32.table ?? (crc32.table = (() => {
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

function steinPng(size = 256, seed = 20261217) {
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
      const welle = Math.sin(x * 0.11 + Math.sin(y * 0.07) * 2) * 8;
      const grain = (rand() - 0.5) * 22;
      const v = Math.max(120, Math.min(235, 186 + welle + grain));
      const gold = rand() < 0.012;
      raw[i] = gold ? Math.min(255, v + 22) : v;
      raw[i + 1] = gold ? Math.min(255, v + 8) : v;
      raw[i + 2] = gold ? Math.max(0, v - 34) : v;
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
 * 4. GLB schreiben (eigenständig, ohne Browser)
 * ------------------------------------------------------------------ */
function schreibeGlb(geometry, png, name) {
  const pos = geometry.attributes.position.array;
  const nor = geometry.attributes.normal.array;
  const uv = geometry.attributes.uv.array;
  const col = geometry.attributes.color.array;
  const index = geometry.index.array;
  const count = geometry.attributes.position.count;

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

  const vPos = add(new Float32Array(pos), 34962);
  const vNor = add(new Float32Array(nor), 34962);
  const vUv = add(new Float32Array(uv), 34962);
  const vCol = add(new Float32Array(col), 34962);
  const vIdx = add(new Uint32Array(index), 34963);
  const vImg = add(png);

  const bb = geometry.boundingBox;
  const min = [bb.min.x, bb.min.y, bb.min.z];
  const max = [bb.max.x, bb.max.y, bb.max.z];
  const json = {
    asset: { version: "2.0", generator: "FamilieParty build-sockel.mjs" },
    scene: 0,
    scenes: [{ name, nodes: [0] }],
    nodes: [{ name, mesh: 0 }],
    meshes: [
      {
        name,
        primitives: [
          {
            attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2, COLOR_0: 3 },
            indices: 4,
            material: 0,
          },
        ],
      },
    ],
    materials: [
      {
        name: "sockel_stein_messing",
        pbrMetallicRoughness: {
          baseColorTexture: { index: 0 },
          metallicFactor: 0.55,
          roughnessFactor: 0.62,
        },
      },
    ],
    textures: [{ source: 0, sampler: 0 }],
    samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }],
    images: [{ bufferView: vImg, mimeType: "image/png" }],
    accessors: [
      { bufferView: vPos, componentType: 5126, count, type: "VEC3", min, max },
      { bufferView: vNor, componentType: 5126, count, type: "VEC3" },
      { bufferView: vUv, componentType: 5126, count, type: "VEC2" },
      { bufferView: vCol, componentType: 5126, count, type: "VEC3" },
      { bufferView: vIdx, componentType: 5125, count: index.length, type: "SCALAR" },
    ],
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
  return Buffer.concat([header, jHead, jsonPadded, bHead, bin]);
}

/* ------------------------------------------------------------------ *
 * 5. Generator-Seite (Browser, Three.js lokal)
 * ------------------------------------------------------------------ */
function generatorHtml(typ) {
  const teileJson = JSON.stringify(typ.teile);
  const profilJson = JSON.stringify(BASIS_PROFIL);
  const slug = `sockel-0${typ.nr}`;
  return `<!doctype html>
<!--
  FamilieParty · 3D-Generator "${slug}" (Welle G, ${typ.name}-Sockel)
  Einzeldatei ohne Build. three.js liegt lokal unter ./vendor/, deshalb über
  einen HTTP-Server öffnen: python3 -m http.server 8099
  Button "Als .glb speichern" exportiert ${slug}.glb (1 Einheit = 1 cm,
  Ursprung unten mittig, Unterkante y = 0). palette #0b0d10 #c9a227 #f2efe9 #9aa3ad.
-->
<html lang="de">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>FamilieParty · ${slug} (${typ.name}, Welle G)</title>
    <style>
      * { box-sizing: border-box; }
      html, body { height: 100%; margin: 0; }
      body { background: radial-gradient(120% 90% at 50% 8%, #1a1d22 0%, #0b0d10 60%); color: #f2efe9; font: 14px/1.45 system-ui, sans-serif; overflow: hidden; }
      canvas { display: block; width: 100%; height: 100%; }
      #hud { position: fixed; top: 16px; left: 16px; width: 260px; background: rgba(11,13,16,0.88); border: 1px solid rgba(201,162,39,0.35); border-radius: 12px; padding: 14px; }
      h1 { margin: 0 0 4px; font-size: 14px; letter-spacing: 0.14em; text-transform: uppercase; }
      h1 span { color: #c9a227; }
      p { margin: 0 0 10px; font-size: 11.5px; color: #9aa3ad; }
      button { width: 100%; cursor: pointer; font: inherit; font-size: 12px; color: #f2efe9; background: #1a1f25; border: 1px solid rgba(201,162,39,0.5); border-radius: 8px; padding: 8px 10px; }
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
      <h1>${slug} <span>· Welle G</span></h1>
      <p>${typ.name}-Sockel · 11 × 0,9 × 11 cm · ein Mesh, ein PBR-Material</p>
      <button id="save">Als .glb speichern</button>
      <p id="status">Bereit.</p>
    </div>
    <script type="module">
      import * as THREE from "three";
      import { OrbitControls } from "three/addons/controls/OrbitControls.js";
      import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
      import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

      const SLUG = "${slug}";
      const PROFILE = ${profilJson};
      const TEILE = ${teileJson};
      const STEIN = "${STEIN}", STEIN_HELL = "${STEIN_HELL}", MESSING = "${MESSING}", LICHT = "${LICHT}", DUNKEL = "${DUNKEL}";
      const statusEl = document.getElementById("status");

      function faerbe(geometry, hex) {
        const c = new THREE.Color(hex).convertSRGBToLinear();
        const count = geometry.attributes.position.count;
        const colors = new Float32Array(count * 3);
        for (let i = 0; i < count; i += 1) { colors[i*3] = c.r; colors[i*3+1] = c.g; colors[i*3+2] = c.b; }
        geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
        return geometry;
      }

      // Farben je Teil sauber aus der Datenzeile lesen (Box/Zylinder 5, Torus 4 Felder).
      function baueSockel() {
        const teile = [];
        const basis = new THREE.LatheGeometry(PROFILE.map(([r, y]) => new THREE.Vector2(r, y)), 8);
        basis.rotateY(Math.PI / 8);
        teile.push(faerbe(basis, STEIN));
        for (const row of TEILE) {
          const art = row[0], masse = row[1], pos = row[2];
          let g;
          if (art === "b") {
            g = new THREE.BoxGeometry(masse[0], masse[1], masse[2]);
            g.rotateY(row[3] || 0);
            g.translate(pos[0], pos[1], pos[2]);
            teile.push(faerbe(g, row[4]));
          } else if (art === "c") {
            g = new THREE.CylinderGeometry(masse[0], masse[1], masse[2], masse[3]);
            g.translate(pos[0], pos[1], pos[2]);
            teile.push(faerbe(g, row[4]));
          } else {
            g = new THREE.TorusGeometry(masse[0], masse[1], masse[2], masse[3]);
            g.rotateX(Math.PI / 2);
            g.translate(pos[0], pos[1], pos[2]);
            teile.push(faerbe(g, row[3]));
          }
        }
        return mergeGeometries(teile, false);
      }

      function steinTextur() {
        const size = 256;
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = size;
        const c = canvas.getContext("2d");
        c.fillStyle = "#b4b4b4";
        c.fillRect(0, 0, size, size);
        let a = 20261217;
        const rand = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), 1 | t); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
        for (let i = 0; i < 9000; i += 1) {
          const v = Math.round(150 + rand() * 75);
          c.fillStyle = "rgba(" + v + "," + v + "," + v + ",0.35)";
          c.fillRect(rand() * size, rand() * size, 1 + rand() * 2, 1 + rand() * 2);
        }
        for (let i = 0; i < 90; i += 1) {
          c.fillStyle = "rgba(201,162,39,0.25)";
          c.fillRect(rand() * size, rand() * size, 1.5, 1.5);
        }
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        return tex;
      }

      const geometry = baueSockel();
      const material = new THREE.MeshStandardMaterial({
        map: steinTextur(),
        vertexColors: true,
        metalness: 0.55,
        roughness: 0.62,
      });
      const model = new THREE.Mesh(geometry, material);
      model.name = SLUG.replace("-", "_");

      const canvas = document.getElementById("view");
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(window.innerWidth, window.innerHeight, false);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      const scene = new THREE.Scene();
      scene.background = new THREE.Color("#0b0d10");
      scene.add(new THREE.HemisphereLight("#f2efe9", "#0b0d10", 2.1));
      const key = new THREE.DirectionalLight("#ffe6bf", 3.2);
      key.position.set(8, 12, 9);
      scene.add(key);
      const rim = new THREE.DirectionalLight("#9aa3ad", 1.0);
      rim.position.set(-9, 5, -8);
      scene.add(rim);
      scene.add(model);
      const camera = new THREE.PerspectiveCamera(32, window.innerWidth / window.innerHeight, 0.1, 200);
      camera.position.set(14, 12, 17);
      const controls = new OrbitControls(camera, canvas);
      controls.target.set(0, 0.5, 0);
      controls.update();

      document.getElementById("save").addEventListener("click", async () => {
        try {
          const exporter = new GLTFExporter();
          const data = await exporter.parseAsync(model, { binary: true, onlyVisible: true });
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
      renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera); });
      window.__sockel = { model, geometry, material, SLUG };
    </script>
  </body>
</html>
`;
}

/* ------------------------------------------------------------------ *
 * 6. Lauf
 * ------------------------------------------------------------------ */
const png = steinPng();
const report = [];
for (const typ of TYPEN) {
  const slug = `sockel-0${typ.nr}`;
  const geometry = baueGeometrie(typ);
  const glb = schreibeGlb(geometry, png, slug);
  writeFileSync(path.join(DIR, `${slug}.glb`), glb);
  writeFileSync(path.join(DIR, `${slug}-generator.html`), generatorHtml(typ));
  const tris = geometry.index ? geometry.index.count / 3 : geometry.attributes.position.count / 3;
  const size = new THREE.Vector3();
  geometry.boundingBox.getSize(size);
  report.push({
    slug,
    name: typ.name,
    triangles: tris,
    vertices: geometry.attributes.position.count,
    size: [size.x, size.y, size.z],
    bytes: glb.length,
  });
  geometry.dispose();
}
console.log(JSON.stringify(report, null, 2));
