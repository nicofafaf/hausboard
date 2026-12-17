#!/usr/bin/env node
/**
 * FamilieParty · Welle I: zehn Kulissen als PBR-GLB.
 *
 *   node scripts/build-kulissen.mjs
 *
 * Erzeugt je Typ kulisse-01..10:
 *   public/assets/familieparty3d/kulisse-XX.glb
 *   public/assets/familieparty3d/kulisse-XX-generator.html
 *
 * Einheit ist 1 cm wie bei allen Assets der Serie. Der Ursprung liegt unten
 * mittig, die Unterkante auf y = 0. Palette: #0b0d10, #c9a227, #f2efe9,
 * #9aa3ad plus gedämpftes Stein/Backstein/Holz – kein Neon. Ein Mesh, ein
 * PBR-Material, eine 256er-Textur mit Vertexfarben.
 *
 * Die -lod.glb entsteht danach mit gltf-transform (simplify, WebP, Draco),
 * siehe README.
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

const STEIN = "#6e757e";
const STEIN_HELL = "#9aa3ad";
const DUNKEL = "#1a1f25";
const MESSING = "#c9a227";
const LICHT = "#f2efe9";
const DACH = "#3c454e";
const HOLZ = "#6b5237";
const HOLZ_HELL = "#8a6a45";
const BACKSTEIN = "#7a4434";
const GRUEN = "#40583f";

/* ------------------------------------------------------------------ *
 * 1. Zehn Kulissen für die fünf Viertel
 *    b = Box(w,h,d, x,y,z, farbe, ry, rx, rz)
 *    z = Zylinder(rOben,rUnten,h, x,y,z, farbe, seg, rx, rz)
 *    k = Kegel(r,h, x,y,z, farbe, seg)
 *    s = Kugel(r, x,y,z, farbe, ws, hs)
 *    t = Torus(R,r, x,y,z, farbe, rs, ts)
 * ------------------------------------------------------------------ */
const KULISSEN = [
  {
    nr: 1,
    name: "Rathaus",
    viertel: "Neckarsulm Mitte",
    teile: [
      ["b", 14.4, 0.6, 9.4, 0, 0.3, 0, STEIN],
      ["b", 14, 6.6, 9, 0, 3.9, 0, BACKSTEIN],
      ["b", 14.6, 0.34, 9.6, 0, 7.3, 0, STEIN_HELL],
      // Treppengiebel vorne
      ["b", 9.2, 1.4, 0.8, 0, 8.15, 4.3, BACKSTEIN],
      ["b", 6.2, 1.4, 0.8, 0, 9.55, 4.3, BACKSTEIN],
      ["b", 3.2, 1.4, 0.8, 0, 10.95, 4.3, BACKSTEIN],
      ["b", 9.4, 0.26, 1.0, 0, 8.9, 4.3, STEIN_HELL],
      ["b", 6.4, 0.26, 1.0, 0, 10.3, 4.3, STEIN_HELL],
      // Dachschrägen
      ["b", 14.2, 0.3, 5.6, 0, 8.6, 2.2, DACH, 0, 0.62],
      ["b", 14.2, 0.3, 5.6, 0, 8.6, -2.2, DACH, 0, -0.62],
      // Uhr und Tür
      ["z", 0.95, 0.95, 0.18, 0, 8.9, 4.74, LICHT, 8, Math.PI / 2],
      ["b", 0.16, 0.72, 0.1, 0, 9.2, 4.86, MESSING],
      ["b", 0.52, 0.16, 0.1, 0.16, 8.9, 4.86, MESSING],
      ["b", 1.7, 2.5, 0.22, 0, 1.85, 4.52, DUNKEL],
      ["b", 0.3, 2.8, 0.3, -1.05, 1.95, 4.55, STEIN_HELL],
      ["b", 0.3, 2.8, 0.3, 1.05, 1.95, 4.55, STEIN_HELL],
      // Fenster
      ...[-4.8, -2.6, 2.6, 4.8].map((x) => ["b", 1.0, 1.5, 0.16, x, 4.4, 4.54, LICHT]),
      ...[-4.8, -2.6, 2.6, 4.8].map((x) => ["b", 0.2, 1.7, 0.2, x - 0.6, 4.4, 4.56, STEIN_HELL]),
    ],
  },
  {
    nr: 2,
    name: "Kirchturm",
    viertel: "Heilbronn",
    teile: [
      ["b", 4.6, 0.8, 4.6, 0, 0.4, 0, STEIN],
      ["b", 4.0, 8.6, 4.0, 0, 5.1, 0, BACKSTEIN],
      ...[-1.75, 1.75].flatMap((x) =>
        [-1.75, 1.75].map((z) => ["b", 0.5, 8.6, 0.5, x, 5.1, z, STEIN_HELL]),
      ),
      ["b", 4.7, 0.35, 4.7, 0, 9.55, 0, STEIN_HELL],
      // Glockenstube
      ["b", 4.4, 2.2, 4.4, 0, 10.8, 0, STEIN],
      ["b", 1.6, 1.6, 0.2, 0, 10.8, 2.24, DUNKEL],
      ["b", 1.6, 1.6, 0.2, 2.24, 10.8, 0, DUNKEL, Math.PI / 2],
      // Uhr
      ["z", 1.0, 1.0, 0.18, 0, 7.4, 2.06, LICHT, 8, Math.PI / 2],
      ["b", 0.16, 0.7, 0.1, 0, 7.65, 2.2, MESSING],
      ["b", 0.5, 0.16, 0.1, 0.15, 7.4, 2.2, MESSING],
      // Turmhelm
      ["b", 5.0, 0.35, 5.0, 0, 12.05, 0, DACH],
      ["k", 3.0, 5.4, 0, 14.9, 0, DACH, 8],
      ["s", 0.42, 0, 17.9, 0, MESSING, 6, 4],
      ["z", 0.12, 0.16, 1.0, 0, 18.6, 0, MESSING, 6],
      // Portal
      ["b", 1.5, 2.4, 0.22, 0, 2.0, 2.06, DUNKEL],
      ["b", 0.28, 2.7, 0.3, -0.95, 2.1, 2.08, STEIN_HELL],
      ["b", 0.28, 2.7, 0.3, 0.95, 2.1, 2.08, STEIN_HELL],
      ...[-0.9, 0.9].map((x) => ["b", 0.5, 1.4, 0.16, x, 5.2, 2.06, LICHT]),
    ],
  },
  {
    nr: 3,
    name: "Fachwerkhaus",
    viertel: "Neckarsulm Süd",
    teile: [
      ["b", 9.2, 0.5, 7.2, 0, 0.25, 0, STEIN],
      ["b", 8.8, 6.2, 6.8, 0, 3.6, 0, LICHT],
      // Fachwerk vorne und hinten
      ...[3.44, -3.44].flatMap((z) => [
        ["b", 9.0, 0.34, 0.2, 0, 0.85, z, HOLZ],
        ["b", 9.0, 0.34, 0.2, 0, 3.45, z, HOLZ],
        ["b", 9.0, 0.34, 0.2, 0, 6.55, z, HOLZ],
        ...[-4.2, -1.4, 1.4, 4.2].map((x) => ["b", 0.34, 6.2, 0.2, x, 3.6, z, HOLZ]),
        ["b", 0.3, 2.6, 0.2, -2.8, 5.0, z, HOLZ, 0, 0, 0.62],
        ["b", 0.3, 2.6, 0.2, 2.8, 5.0, z, HOLZ, 0, 0, -0.62],
      ]),
      // Seitenbalken
      ...[-4.34, 4.34].map((x) => ["b", 0.2, 6.2, 0.34, x, 3.6, 0, HOLZ]),
      // Fenster und Tür
      ...[-2.7, 2.7].map((x) => ["b", 1.05, 1.25, 0.16, x, 4.8, 3.5, DUNKEL]),
      ["b", 1.3, 2.25, 0.18, 0.6, 1.65, 3.5, HOLZ],
      ["b", 0.16, 0.16, 0.1, 1.05, 1.65, 3.62, MESSING],
      // Dach
      ["b", 9.4, 0.34, 5.0, 0, 8.1, 2.0, DACH, 0, 0.64],
      ["b", 9.4, 0.34, 5.0, 0, 8.1, -2.0, DACH, 0, -0.64],
      ["b", 9.6, 0.3, 0.4, 0, 9.7, 0, STEIN_HELL],
      ["b", 0.8, 2.2, 0.8, -2.8, 9.5, -1.0, BACKSTEIN],
      ["b", 1.0, 0.24, 1.0, -2.8, 10.6, -1.0, STEIN_HELL],
    ],
  },
  {
    nr: 4,
    name: "Brunnen",
    viertel: "Marktplatz",
    teile: [
      ["z", 3.4, 3.5, 0.4, 0, 0.2, 0, STEIN, 8],
      ["z", 2.8, 2.8, 1.2, 0, 1.0, 0, STEIN_HELL, 8],
      ["z", 2.5, 2.5, 0.14, 0, 1.64, 0, DUNKEL, 8],
      ["t", 2.8, 0.12, 0, 1.66, 0, MESSING, 6, 8],
      ["z", 0.5, 0.68, 3.4, 0, 3.35, 0, STEIN, 8],
      ["z", 1.5, 0.5, 0.5, 0, 5.2, 0, STEIN_HELL, 8],
      ["z", 1.35, 1.35, 0.14, 0, 5.5, 0, MESSING, 8],
      ["z", 0.2, 0.32, 1.0, 0, 6.05, 0, MESSING, 8],
      ["s", 0.34, 0, 6.7, 0, MESSING, 6, 4],
      ...[[2.1, 0], [-2.1, 0], [0, 2.1], [0, -2.1]].map(([x, z]) => ["b", 0.7, 1.0, 0.3, x, 1.62, z, STEIN, Math.atan2(x, z)]),
    ],
  },
  {
    nr: 5,
    name: "Marktstand",
    viertel: "Weindorf",
    teile: [
      ["b", 7.6, 0.4, 4.0, 0, 0.2, 0, STEIN],
      ["b", 7.0, 1.9, 1.4, 0, 1.15, 0.7, HOLZ],
      ["b", 7.2, 0.22, 1.8, 0, 2.15, 0.7, STEIN_HELL],
      ...[-2.2, 0, 2.2].map((x) => ["b", 1.9, 1.3, 0.12, x, 1.15, 1.44, HOLZ_HELL]),
      ...[-3.4, 3.4].flatMap((x) => [
        ["b", 0.22, 5.2, 0.22, x, 2.8, 1.5, HOLZ],
        ["b", 0.22, 5.2, 0.22, x, 2.8, -1.2, HOLZ],
      ]),
      ...[-2.92, -0.98, 0.98, 2.92].map((x, index) => [
        "b",
        1.94,
        0.16,
        2.9,
        x,
        5.3,
        0.1,
        index % 2 === 0 ? MESSING : LICHT,
        0,
        0.34,
      ]),
      ["b", 7.4, 0.16, 0.24, 0, 5.6, -1.28, HOLZ],
      // Kisten und Fässer
      ["b", 1.1, 0.7, 0.9, -2.2, 2.6, 0.6, HOLZ_HELL],
      ["b", 1.1, 0.7, 0.9, -0.9, 2.6, 0.6, HOLZ_HELL],
      ["z", 0.5, 0.5, 1.3, 2.4, 2.9, 0.4, HOLZ, 8],
      ["t", 0.5, 0.07, 2.4, 3.1, 0.4, MESSING, 5, 8],
      ["t", 0.5, 0.07, 2.4, 2.7, 0.4, MESSING, 5, 8],
      ["s", 0.28, 2.4, 3.72, 0.4, GRUEN, 6, 4],
    ],
  },
  {
    nr: 6,
    name: "Backsteinfabrik",
    viertel: "Böckingen",
    teile: [
      ["b", 12.4, 0.5, 8.4, 0, 0.25, 0, STEIN],
      ["b", 12, 6.4, 8, 0, 3.7, 0, BACKSTEIN],
      ["b", 12.4, 0.35, 8.4, 0, 7.05, 0, STEIN_HELL],
      ["b", 12.6, 0.3, 5.2, 0, 8.35, 2.05, DACH, 0, 0.58],
      ["b", 12.6, 0.3, 5.2, 0, 8.35, -2.05, DACH, 0, -0.58],
      // Fensterreihen
      ...[-4.3, -1.45, 1.45, 4.3].flatMap((x) => [
        ["b", 1.5, 1.8, 0.16, x, 4.7, 4.06, STEIN_HELL],
        ["b", 1.5, 1.8, 0.16, x, 4.7, -4.06, STEIN_HELL],
      ]),
      ["b", 2.0, 2.4, 0.2, -3.4, 1.7, 4.06, DUNKEL],
      // Kamin
      ["z", 0.72, 0.95, 9.6, 4.6, 9.0, -2.5, BACKSTEIN, 8],
      ["z", 1.1, 1.1, 0.5, 4.6, 14.0, -2.5, STEIN_HELL, 8],
      ["z", 1.02, 1.02, 0.3, 4.6, 12.6, -2.5, MESSING, 8],
      // Laderampe
      ["b", 4.2, 0.3, 1.2, 1.6, 0.35, 4.4, HOLZ],
      ...[-3.0, 0.6].map((x) => ["b", 0.35, 2.4, 0.35, x, 1.4, -4.2, STEIN]),
    ],
  },
  {
    nr: 7,
    name: "Pegelhaus",
    viertel: "Horkheim",
    teile: [
      ["b", 6.2, 0.5, 6.6, 0, 0.25, 0, STEIN],
      ["b", 5.0, 1.3, 5.0, 0, 1.15, 0, BACKSTEIN],
      ["b", 4.8, 3.2, 4.8, 0, 3.4, 0, LICHT],
      ["b", 5.1, 0.3, 5.1, 0, 5.05, 0, STEIN_HELL],
      ["b", 5.6, 0.3, 3.4, 0, 6.15, 1.55, DACH, 0, 0.64],
      ["b", 5.6, 0.3, 3.4, 0, 6.15, -1.55, DACH, 0, -0.64],
      ["b", 1.3, 2.2, 0.18, -1.15, 1.55, 2.5, HOLZ],
      ["b", 0.95, 1.05, 0.16, 1.15, 3.5, 2.45, DUNKEL],
      ["b", 0.16, 0.16, 0.12, 1.6, 3.5, 2.55, MESSING],
      // Pegellatte am Steg
      ["b", 0.32, 5.0, 0.32, 2.35, 2.7, 3.05, STEIN_HELL],
      ["b", 0.95, 4.0, 0.18, 2.35, 2.9, 3.3, LICHT],
      ...Array.from({ length: 5 }, (_, index) => [
        "b",
        0.66,
        0.14,
        0.12,
        2.35,
        1.3 + index * 0.8,
        3.42,
        MESSING,
      ]),
      ["b", 1.0, 0.28, 0.4, 2.35, 5.1, 3.1, HOLZ],
      ["b", 0.9, 0.28, 0.4, 2.35, 0.45, 3.1, HOLZ],
    ],
  },
  {
    nr: 8,
    name: "Laterne",
    viertel: "Straßenmöbel",
    teile: [
      ["z", 0.95, 1.15, 0.4, 0, 0.2, 0, STEIN, 8],
      ["z", 0.55, 0.75, 0.5, 0, 0.65, 0, STEIN_HELL, 8],
      ["z", 0.22, 0.32, 8.8, 0, 5.3, 0, DUNKEL, 8],
      ["z", 0.36, 0.36, 0.2, 0, 1.25, 0, MESSING, 8],
      ["z", 0.32, 0.32, 0.16, 0, 9.0, 0, MESSING, 8],
      ["b", 2.0, 0.2, 0.2, 0.8, 9.65, 0, DUNKEL],
      ["b", 1.4, 0.14, 0.14, 0.6, 9.1, 0, DUNKEL, 0, 0, -0.62],
      ["z", 0.08, 0.08, 0.5, 1.62, 9.45, 0, MESSING, 6],
      ["b", 1.2, 0.14, 1.2, 1.62, 9.1, 0, DUNKEL],
      ["b", 0.9, 1.2, 0.9, 1.62, 9.78, 0, LICHT],
      ...[-0.5, 0.5].flatMap((x) =>
        [-0.5, 0.5].map((z) => ["b", 0.14, 1.34, 0.14, 1.62 + x, 9.8, z, DUNKEL]),
      ),
      ["b", 1.24, 0.12, 1.24, 1.62, 10.44, 0, DUNKEL],
      ["k", 0.95, 0.8, 1.62, 10.9, 0, DUNKEL, 4],
      ["s", 0.16, 1.62, 11.4, 0, MESSING, 6, 4],
    ],
  },
  {
    nr: 9,
    name: "Bank",
    viertel: "Straßenmöbel",
    teile: [
      ...[-2.4, 2.4].flatMap((x) => [
        ["b", 0.6, 0.24, 2.2, x, 0.12, 0, STEIN],
        ["b", 0.34, 1.45, 1.8, x, 0.92, 0.05, STEIN_HELL],
        ["b", 0.34, 1.9, 0.34, x, 2.55, -0.95, DUNKEL],
        ["b", 0.9, 0.14, 0.5, x, 2.0, -0.2, MESSING],
      ]),
      ...[-0.66, 0, 0.66].map((z) => ["b", 5.8, 0.18, 0.58, 0, 1.68, z, HOLZ]),
      ...[2.35, 3.0, 3.65].map((y) => ["b", 5.8, 0.54, 0.18, 0, y, -1.0, HOLZ, 0, -0.12]),
      ["b", 5.2, 0.14, 0.14, 0, 1.36, 1.0, MESSING],
    ],
  },
  {
    nr: 10,
    name: "Uferkran",
    viertel: "Heilbronn",
    teile: [
      ["b", 4.4, 0.8, 4.4, 0, 0.4, 0, STEIN],
      ["z", 1.5, 1.85, 0.6, 0, 1.1, 0, STEIN_HELL, 8],
      ["b", 1.0, 12.4, 1.0, 0, 7.6, 0, DUNKEL],
      ["z", 0.78, 0.78, 0.3, 0, 4.0, 0, MESSING, 8],
      ["z", 0.78, 0.78, 0.3, 0, 9.4, 0, MESSING, 8],
      // Führerhaus
      ["b", 2.4, 2.0, 2.4, 0, 13.3, 0.6, STEIN_HELL],
      ["b", 2.5, 0.7, 2.5, 0, 13.7, 0.6, DUNKEL],
      ["b", 2.7, 0.3, 2.7, 0, 14.45, 0.6, DACH],
      // Ausleger und Gegengewicht
      ["b", 9.2, 0.6, 0.6, 4.2, 14.9, 0, STEIN_HELL, 0, 0, -0.12],
      ["b", 1.3, 0.72, 0.72, 8.6, 14.4, 0, MESSING],
      ["b", 2.8, 0.5, 0.6, -1.5, 14.6, 0, DUNKEL],
      ["b", 1.5, 1.3, 1.5, -2.6, 13.7, 0, STEIN],
      // Seil und Haken
      ["z", 0.06, 0.06, 5.4, 8.2, 11.6, 0, DUNKEL, 6],
      ["t", 0.4, 0.11, 8.2, 8.55, 0, MESSING, 6, 8],
      ["b", 0.5, 0.3, 0.2, 8.2, 8.98, 0, MESSING],
      ["k", 0.7, 1.4, 0, 15.9, 0, MESSING, 8],
      ...[-1.5, 1.5].flatMap((x) => [
        ["b", 0.5, 0.8, 0.5, x, 0.9, 1.7, STEIN_HELL],
        ["b", 0.5, 0.8, 0.5, x, 0.9, -1.7, STEIN_HELL],
      ]),
    ],
  },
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

function teilGeometrie(row) {
  const art = row[0];
  if (art === "b") {
    const [, w, h, d, x, y, z, hex, ry = 0, rx = 0, rz = 0] = row;
    const g = new THREE.BoxGeometry(w, h, d);
    if (rx) g.rotateX(rx);
    if (rz) g.rotateZ(rz);
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    return faerbe(g, hex);
  }
  if (art === "z") {
    const [, rTop, rBot, h, x, y, z, hex, seg = 8, rx = 0, rz = 0] = row;
    const g = new THREE.CylinderGeometry(rTop, rBot, h, seg);
    if (rx) g.rotateX(rx);
    if (rz) g.rotateZ(rz);
    g.translate(x, y, z);
    return faerbe(g, hex);
  }
  if (art === "k") {
    const [, r, h, x, y, z, hex, seg = 8] = row;
    const g = new THREE.ConeGeometry(r, h, seg);
    g.translate(x, y, z);
    return faerbe(g, hex);
  }
  if (art === "s") {
    const [, r, x, y, z, hex, ws = 8, hs = 4] = row;
    const g = new THREE.SphereGeometry(r, ws, hs);
    g.translate(x, y, z);
    return faerbe(g, hex);
  }
  const [, R, r, x, y, z, hex, rs = 6, ts = 8] = row;
  const g = new THREE.TorusGeometry(R, r, rs, ts);
  g.rotateX(Math.PI / 2);
  g.translate(x, y, z);
  return faerbe(g, hex);
}

function baueGeometrie(kulisse) {
  const teile = kulisse.teile.map(teilGeometrie);
  const merged = mergeGeometries(teile, false);
  for (const teil of teile) teil.dispose();
  if (!merged) throw new Error(`Kulissen-Geometrie ${kulisse.nr} nicht zusammenlegbar`);
  merged.computeBoundingBox();
  return merged;
}

/* ------------------------------------------------------------------ *
 * 3. Textur als PNG (Stein mit feiner Körnung)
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

function steinPng(size = 256, seed = 20261219) {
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
      const grain = (rand() - 0.5) * 24;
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
    asset: { version: "2.0", generator: "FamilieParty build-kulissen.mjs" },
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
        name: "kulisse_pbr",
        pbrMetallicRoughness: {
          baseColorTexture: { index: 0 },
          metallicFactor: 0.4,
          roughnessFactor: 0.68,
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
function generatorHtml(kulisse) {
  const slug = `kulisse-${String(kulisse.nr).padStart(2, "0")}`;
  return `<!doctype html>
<!--
  FamilieParty · 3D-Generator "${slug}" (Welle I, ${kulisse.name}, ${kulisse.viertel})
  Einzeldatei ohne Build. three.js liegt lokal unter ./vendor/, deshalb über
  einen HTTP-Server öffnen: python3 -m http.server 8099
  Button "Als .glb speichern" exportiert ${slug}.glb (1 Einheit = 1 cm,
  Ursprung unten mittig, Unterkante y = 0). Palette #0b0d10 #c9a227 #f2efe9 #9aa3ad.
-->
<html lang="de">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>FamilieParty · ${slug} (${kulisse.name}, Welle I)</title>
    <style>
      * { box-sizing: border-box; }
      html, body { height: 100%; margin: 0; }
      body { background: radial-gradient(120% 90% at 50% 8%, #1a1d22 0%, #0b0d10 60%); color: #f2efe9; font: 14px/1.45 system-ui, sans-serif; overflow: hidden; }
      canvas { display: block; width: 100%; height: 100%; }
      #hud { position: fixed; top: 16px; left: 16px; width: 264px; background: rgba(11,13,16,0.88); border: 1px solid rgba(201,162,39,0.35); border-radius: 12px; padding: 14px; }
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
      <h1>${slug} <span>· Welle I</span></h1>
      <p>${kulisse.name} · ${kulisse.viertel} · ein Mesh, ein PBR-Material</p>
      <button id="save">Als .glb speichern</button>
      <p id="status">Bereit.</p>
    </div>
    <script type="module">
      import * as THREE from "three";
      import { OrbitControls } from "three/addons/controls/OrbitControls.js";
      import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
      import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

      const SLUG = "${slug}";
      const TEILE = ${JSON.stringify(kulisse.teile)};
      const statusEl = document.getElementById("status");

      function faerbe(geometry, hex) {
        const c = new THREE.Color(hex).convertSRGBToLinear();
        const count = geometry.attributes.position.count;
        const colors = new Float32Array(count * 3);
        for (let i = 0; i < count; i += 1) { colors[i*3] = c.r; colors[i*3+1] = c.g; colors[i*3+2] = c.b; }
        geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
        return geometry;
      }
      function teilGeometrie(row) {
        const art = row[0];
        if (art === "b") {
          const [, w, h, d, x, y, z, hex, ry = 0, rx = 0, rz = 0] = row;
          const g = new THREE.BoxGeometry(w, h, d);
          if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry);
          g.translate(x, y, z); return faerbe(g, hex);
        }
        if (art === "z") {
          const [, rTop, rBot, h, x, y, z, hex, seg = 8, rx = 0, rz = 0] = row;
          const g = new THREE.CylinderGeometry(rTop, rBot, h, seg);
          if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz);
          g.translate(x, y, z); return faerbe(g, hex);
        }
        if (art === "k") {
          const [, r, h, x, y, z, hex, seg = 8] = row;
          const g = new THREE.ConeGeometry(r, h, seg); g.translate(x, y, z); return faerbe(g, hex);
        }
        if (art === "s") {
          const [, r, x, y, z, hex, ws = 8, hs = 4] = row;
          const g = new THREE.SphereGeometry(r, ws, hs); g.translate(x, y, z); return faerbe(g, hex);
        }
        const [, R, r, x, y, z, hex, rs = 6, ts = 8] = row;
        const g = new THREE.TorusGeometry(R, r, rs, ts); g.rotateX(Math.PI / 2); g.translate(x, y, z); return faerbe(g, hex);
      }
      const geometry = mergeGeometries(TEILE.map(teilGeometrie), false);
      geometry.computeBoundingBox();

      function steinTextur() {
        const size = 256;
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = size;
        const c = canvas.getContext("2d");
        c.fillStyle = "#b4b4b4"; c.fillRect(0, 0, size, size);
        let a = 20261219;
        const rand = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), 1 | t); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
        for (let i = 0; i < 9000; i += 1) {
          const v = Math.round(150 + rand() * 75);
          c.fillStyle = "rgba(" + v + "," + v + "," + v + ",0.35)";
          c.fillRect(rand() * size, rand() * size, 1 + rand() * 2, 1 + rand() * 2);
        }
        for (let i = 0; i < 90; i += 1) { c.fillStyle = "rgba(201,162,39,0.25)"; c.fillRect(rand() * size, rand() * size, 1.5, 1.5); }
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        return tex;
      }
      const material = new THREE.MeshStandardMaterial({ map: steinTextur(), vertexColors: true, metalness: 0.4, roughness: 0.68 });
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
      const key = new THREE.DirectionalLight("#ffe6bf", 3.2); key.position.set(14, 18, 16); scene.add(key);
      const rim = new THREE.DirectionalLight("#9aa3ad", 1.0); rim.position.set(-12, 7, -10); scene.add(rim);
      scene.add(model);
      const bb = geometry.boundingBox;
      const size = bb.getSize(new THREE.Vector3());
      const center = bb.getCenter(new THREE.Vector3());
      const camera = new THREE.PerspectiveCamera(32, window.innerWidth / window.innerHeight, 0.1, 400);
      const radius = Math.max(size.x, size.y, size.z);
      camera.position.set(center.x + radius * 1.3, center.y + radius * 1.0, center.z + radius * 1.7);
      const controls = new OrbitControls(camera, canvas);
      controls.target.set(center.x, center.y, center.z);
      controls.update();

      document.getElementById("save").addEventListener("click", async () => {
        try {
          const exporter = new GLTFExporter();
          const data = await exporter.parseAsync(model, { binary: true, onlyVisible: true });
          const blob = new Blob([data], { type: "model/gltf-binary" });
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = url; link.download = SLUG + ".glb"; link.click();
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
      window.__kulisse = { model, geometry, material, SLUG };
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
for (const kulisse of KULISSEN) {
  const slug = `kulisse-${String(kulisse.nr).padStart(2, "0")}`;
  const geometry = baueGeometrie(kulisse);
  const glb = schreibeGlb(geometry, png, slug);
  writeFileSync(path.join(DIR, `${slug}.glb`), glb);
  writeFileSync(path.join(DIR, `${slug}-generator.html`), generatorHtml(kulisse));
  const tris = geometry.index ? geometry.index.count / 3 : geometry.attributes.position.count / 3;
  const size = new THREE.Vector3();
  const bb = geometry.boundingBox;
  bb.getSize(size);
  report.push({
    slug,
    name: kulisse.name,
    viertel: kulisse.viertel,
    triangles: tris,
    vertices: geometry.attributes.position.count,
    min: [bb.min.x, bb.min.y, bb.min.z],
    size: [size.x, size.y, size.z],
    bytes: glb.length,
  });
  geometry.dispose();
}
console.log(JSON.stringify(report, null, 2));
