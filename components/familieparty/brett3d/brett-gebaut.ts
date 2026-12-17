"use client";

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  BRETT_BOARD,
  BRETT_FLUSS_HALB,
  BRETT_SCHLEUSE,
  BRETT_UFER,
  BRETT_WASSER_Y,
  abkuerzungBahn,
  bodenHoehe,
  flussMitte,
  kursBahn,
  kursFelder,
  kursTangente,
} from "@/lib/familieparty/brett-kurs";
import { BRETT_QUARTER_COLORS, brettFields, brettLandmarks } from "@/lib/familieparty/brett-layout";

/**
 * FamilieParty – die gebaute Landschaft.
 *
 * Jede Funktion liefert fertige Geometrie ohne React: Gelände, Wasser, Wege,
 * Brücken, Feldplattformen, Tore und Kulisse. Die Szene setzt daraus wenige
 * Meshes zusammen, damit ein Zug mit wenig Zeichenaufwand läuft.
 */

/** Höhe einer Feldplattform. */
export const BRETT_FELD_HOEHE = 0.009;

/** Messing, gedämpfte Typfarben. Kein Neon. */
export const EFFECT_FARBE: Readonly<Record<string, string>> = {
  start: "#e2b950",
  taler: "#d9b04a",
  schluessel: "#c9a227",
  duell: "#b5563f",
  nacht: "#3f4b60",
  ereignis: "#4b6f92",
  gabelung: "#8a6f45",
  shop: "#4d7a54",
  zoll: "#7a5a34",
  finale: "#f0d68a",
  zollfeld: "#7a5a34",
};

/** Icon je Feldtyp; die Dateien liegen unter public/assets/icons/brett/. */
export const EFFECT_ICON: Readonly<Record<string, string>> = {
  start: "start",
  taler: "taler",
  schluessel: "schluessel",
  duell: "duell",
  nacht: "nacht",
  ereignis: "ereignis",
  gabelung: "gabelung",
  shop: "shop",
  zoll: "zoll",
  finale: "finale",
};

const SAND = new THREE.Color("#6f6350");
const BETT = new THREE.Color("#1a2a2e");

function faerbe(geometry: THREE.BufferGeometry, farbe: THREE.ColorRepresentation): THREE.BufferGeometry {
  const c = new THREE.Color(farbe);
  const count = geometry.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let index = 0; index < count; index += 1) {
    colors[index * 3] = c.r;
    colors[index * 3 + 1] = c.g;
    colors[index * 3 + 2] = c.b;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geometry;
}

function zusammen(teile: THREE.BufferGeometry[]): THREE.BufferGeometry {
  if (teile.length === 0) return new THREE.BufferGeometry();
  if (teile.length === 1) return teile[0];
  const merged = mergeGeometries(teile, false);
  for (const teil of teile) teil.dispose();
  if (!merged) throw new Error("Geometrie nicht zusammenlegbar");
  return merged;
}

/** Ein Kasten an einer Stelle, mit Drehung um die Hochachse. */
function kasten(
  breite: number,
  hoehe: number,
  tiefe: number,
  x: number,
  y: number,
  z: number,
  drehung = 0,
  farbe?: THREE.ColorRepresentation,
): THREE.BufferGeometry {
  const geometry = new THREE.BoxGeometry(breite, hoehe, tiefe);
  if (drehung !== 0) geometry.rotateY(drehung);
  geometry.translate(x, y, z);
  return farbe ? faerbe(geometry, farbe) : geometry;
}

function zylinder(
  oben: number,
  unten: number,
  hoehe: number,
  x: number,
  y: number,
  z: number,
  segmente = 10,
  farbe?: THREE.ColorRepresentation,
): THREE.BufferGeometry {
  const geometry = new THREE.CylinderGeometry(oben, unten, hoehe, segmente);
  geometry.translate(x, y, z);
  return farbe ? faerbe(geometry, farbe) : geometry;
}

function kegel(
  radius: number,
  hoehe: number,
  x: number,
  y: number,
  z: number,
  segmente = 8,
  farbe?: THREE.ColorRepresentation,
): THREE.BufferGeometry {
  const geometry = new THREE.ConeGeometry(radius, hoehe, segmente);
  geometry.translate(x, y, z);
  return farbe ? faerbe(geometry, farbe) : geometry;
}

/** Radius eines Achtecks, dessen flache Seite `kante` lang ist. */
function achtRadius(kante: number): number {
  return kante / 2 / Math.cos(Math.PI / 8);
}

const quarterFarben: Record<string, THREE.Color> = {};
for (const [id, wert] of Object.entries(BRETT_QUARTER_COLORS)) {
  quarterFarben[id] = new THREE.Color(wert);
}

/**
 * Gelände als Höhenfeld: Flussbett, zwei Böschungen, Nord- und Südufer, fünf
 * Viertelfarben als zusammenhängende Flächen, Sand am Ufer.
 */
export function gelaende(): THREE.BufferGeometry {
  const spalten = 64;
  const reihen = 40;
  const breite = BRETT_BOARD.width;
  const tiefe = BRETT_BOARD.depth;
  const felder = brettFields();
  const positionen: number[] = [];
  const farben: number[] = [];
  const indizes: number[] = [];
  const farbe = new THREE.Color();
  const naehe = new THREE.Color();

  for (let j = 0; j <= reihen; j += 1) {
    const z = -tiefe / 2 + (tiefe * j) / reihen;
    for (let i = 0; i <= spalten; i += 1) {
      const x = -breite / 2 + (breite * i) / spalten;
      const y = bodenHoehe(x, z);
      positionen.push(x, y, z);

      // Viertelfarbe: gewichtete Nähe zu den Feldern des Viertels.
      let summe = 0;
      let r = 0;
      let g = 0;
      let b = 0;
      for (const feld of felder) {
        const dx = x - feld.x;
        const dz = z - feld.z;
        const gewicht = 1 / (Math.pow(dx * dx + dz * dz, 1.35) + 1e-5);
        const c = quarterFarben[feld.quarter] ?? quarterFarben.heilbronn;
        summe += gewicht;
        r += c.r * gewicht;
        g += c.g * gewicht;
        b += c.b * gewicht;
      }
      naehe.setRGB(r / summe, g / summe, b / summe);

      // Rauschen: zwei feste Wellen, kein Zufall, damit das Bild stabil bleibt.
      const körnung =
        0.94 +
        0.05 * Math.sin(x * 61 + z * 37) +
        0.03 * Math.sin(x * 23 - z * 71 + 1.3);
      farbe.copy(naehe).multiplyScalar(körnung);

      const d = Math.abs(z - flussMitte(x));
      const sand = Math.max(0, 1 - Math.max(0, d - BRETT_FLUSS_HALB) / (BRETT_UFER * 0.45));
      if (sand > 0) farbe.lerp(SAND, sand * 0.7);
      if (y < BRETT_WASSER_Y - 0.004) farbe.lerp(BETT, 0.8);

      farben.push(farbe.r, farbe.g, farbe.b);
    }
  }

  for (let j = 0; j < reihen; j += 1) {
    for (let i = 0; i < spalten; i += 1) {
      const a = j * (spalten + 1) + i;
      const b = a + 1;
      const c = a + spalten + 1;
      const d = c + 1;
      indizes.push(a, c, b, b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positionen, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(farben, 3));
  geometry.setIndex(indizes);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Bodenpfeile in Laufrichtung: ein gefüllter Pfeilkopf je zwei Felder.
 * Damit ist die Richtung auch ohne Bewegung eindeutig.
 */
export function pfeile(): THREE.BufferGeometry {
  const positionen: number[] = [];
  const farben: number[] = [];
  const farbe = new THREE.Color("#f7f1df");
  const reihe = (bahn: ReturnType<typeof kursBahn>, schritt: number) => {
    for (let i = schritt; i < bahn.length - 1; i += schritt) {
      const p = bahn[i];
      const spitze = 0.016;
      const rueck = 0.009;
      const seite = 0.013;
      const y = p.y + 0.0022;
      const tx = p.dx;
      const tz = p.dz;
      const nx = -tz;
      const nz = tx;
      const a = [p.x + tx * spitze, y, p.z + tz * spitze];
      const b = [p.x - tx * rueck + nx * seite, y, p.z - tz * rueck + nz * seite];
      const c = [p.x - tx * rueck - nx * seite, y, p.z - tz * rueck - nz * seite];
      positionen.push(...a, ...c, ...b);
      farben.push(farbe.r, farbe.g, farbe.b, farbe.r, farbe.g, farbe.b, farbe.r, farbe.g, farbe.b);
    }
  };
  reihe(kursBahn(240), 12);
  reihe(abkuerzungBahn(4, 9, 48), 12);
  reihe(abkuerzungBahn(15, 18, 48), 12);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positionen, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(farben, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** Plattformsockel: abgeschrägtes Achteck, oben breiter als unten. */
export function feldGrund(kante: number): THREE.BufferGeometry {
  const r = achtRadius(kante);
  const geometry = new THREE.CylinderGeometry(r, r * 0.88, BRETT_FELD_HOEHE, 8, 1);
  geometry.rotateY(Math.PI / 8);
  geometry.translate(0, BRETT_FELD_HOEHE / 2, 0);
  return geometry;
}

/** Farbring und dunkle Mitte einer Plattform. */
export function feldPlatte(kante: number, hoehe: number): THREE.BufferGeometry {
  const r = achtRadius(kante);
  const geometry = new THREE.CylinderGeometry(r, r, hoehe, 8, 1);
  geometry.rotateY(Math.PI / 8);
  return geometry;
}

/** Eine Spielfigur als eine Geometrie mit Eckfarben: ein Zeichenaufruf. */
const figurenGeometrie = new Map<string, THREE.BufferGeometry>();

export function figur(farbe: string): THREE.BufferGeometry {
  const vorhanden = figurenGeometrie.get(farbe);
  if (vorhanden) return vorhanden;
  const teile: THREE.BufferGeometry[] = [
    zylinder(0.022, 0.026, 0.01, 0, 0.005, 0, 16, "#161c22"),
    zylinder(0.014, 0.021, 0.044, 0, 0.032, 0, 16, farbe),
    zylinder(0.024, 0.024, 0.008, 0, 0.052, 0, 16, "#f4ead2"),
  ];
  const kopf = new THREE.SphereGeometry(0.022, 14, 10);
  kopf.translate(0, 0.069, 0);
  teile.push(faerbe(kopf, "#fdf7e8"));
  const kappe = new THREE.SphereGeometry(0.008, 8, 6);
  kappe.translate(0, 0.078, 0);
  teile.push(faerbe(kappe, farbe));
  const geometry = zusammen(teile);
  figurenGeometrie.set(farbe, geometry);
  return geometry;
}

/** Starttor: zwei Pfosten, Messingbalken, zwei Kugeln. */
export function startTor(): { holz: THREE.BufferGeometry; messing: THREE.BufferGeometry } {
  const feld = kursFelder()[0];
  const tangente = kursTangente(0);
  const drehung = -Math.atan2(tangente.z, tangente.x);
  // Die Pfosten stehen quer zum Weg, damit das Tor die Richtung zeigt.
  const holzTeile: THREE.BufferGeometry[] = [
    kasten(0.014, 0.085, 0.014, 0, 0.042, -0.082, 0),
    kasten(0.014, 0.085, 0.014, 0, 0.042, 0.082, 0),
  ];
  const messingTeile: THREE.BufferGeometry[] = [
    kasten(0.012, 0.012, 0.19, 0, 0.09, 0, 0),
    zylinder(0.012, 0.012, 0.004, 0, 0.098, 0, 12),
    // Zwei kleine Fahnen am Balken.
    kasten(0.002, 0.018, 0.03, 0.007, 0.072, -0.055, 0),
    kasten(0.002, 0.018, 0.03, 0.007, 0.072, 0.055, 0),
  ];
  const holz = zusammen(holzTeile);
  const messing = zusammen(messingTeile);
  for (const teil of [holz, messing]) {
    teil.rotateY(drehung);
    teil.translate(feld.x, feld.y, feld.z);
  }
  return { holz, messing };
}

/** Kulisse: Backstein, Türme, Weinberge, Boote, Bäume, Kisten. */
export function kulisse(): THREE.BufferGeometry {
  const teile: THREE.BufferGeometry[] = [];

  for (const landmark of brettLandmarks()) {
    const { x, y, z } = landmark;
    const s = landmark.scale;
    const d = landmark.rotationY;

    if (landmark.kind === "rathaus") {
      teile.push(kasten(0.13 * s, 0.062 * s, 0.082 * s, x, y + 0.031 * s, z, d, "#7d4636"));
      const dach = new THREE.ConeGeometry(0.086 * s, 0.05 * s, 4);
      dach.rotateY(Math.PI / 4 + d);
      dach.translate(x, y + 0.088 * s, z);
      teile.push(faerbe(dach, "#5e3a30"));
      teile.push(kasten(0.02 * s, 0.03 * s, 0.004 * s, x, y + 0.018 * s, z + 0.042 * s, d, "#2b2320"));
      const uhr = new THREE.CylinderGeometry(0.009 * s, 0.009 * s, 0.004, 12);
      uhr.rotateX(Math.PI / 2);
      uhr.translate(x, y + 0.05 * s, z + 0.043 * s);
      teile.push(faerbe(uhr, "#f2efe9"));
    }

    if (landmark.kind === "backstein") {
      teile.push(kasten(0.1 * s, 0.075 * s, 0.07 * s, x, y + 0.0375 * s, z, d, "#74412f"));
      teile.push(kasten(0.104 * s, 0.008 * s, 0.074 * s, x, y + 0.078 * s, z, d, "#8a5a40"));
      teile.push(zylinder(0.008 * s, 0.01 * s, 0.075 * s, x + 0.03 * s, y + 0.11 * s, z, 8, "#5e3527"));
    }

    if (landmark.kind === "turm") {
      teile.push(zylinder(0.017 * s, 0.023 * s, 0.09 * s, x, y + 0.045 * s, z, 10, "#8c8375"));
      teile.push(zylinder(0.026 * s, 0.026 * s, 0.008 * s, x, y + 0.092 * s, z, 10, "#6f6656"));
      teile.push(kegel(0.028 * s, 0.05 * s, x, y + 0.121 * s, z, 10, "#4f6b60"));
    }

    if (landmark.kind === "schleuse") {
      teile.push(kasten(0.1 * s, 0.014 * s, 0.088 * s, x, y + 0.007 * s, z, d, "#7a6f5c"));
      for (const rand of [-1, 1]) {
        teile.push(kasten(0.096 * s, 0.026 * s, 0.012 * s, x, y + 0.019 * s, z + rand * 0.03 * s, d, "#8a7f6a"));
      }
      teile.push(kasten(0.008 * s, 0.03 * s, 0.05 * s, x - 0.03 * s, y + 0.024 * s, z, d, "#c9a227"));
      teile.push(kasten(0.008 * s, 0.03 * s, 0.05 * s, x + 0.03 * s, y + 0.024 * s, z, d, "#c9a227"));
    }

    if (landmark.kind === "baum") {
      teile.push(zylinder(0.004 * s, 0.006 * s, 0.028 * s, x, y + 0.014 * s, z, 6, "#5a4632"));
      teile.push(kegel(0.03 * s, 0.055 * s, x, y + 0.056 * s, z, 8, "#33502f"));
      teile.push(kegel(0.022 * s, 0.042 * s, x, y + 0.085 * s, z, 8, "#3b5c36"));
    }

    if (landmark.kind === "kiste") {
      teile.push(kasten(0.03 * s, 0.024 * s, 0.026 * s, x, y + 0.012 * s, z, d, "#7a5a34"));
      teile.push(kasten(0.032 * s, 0.004 * s, 0.028 * s, x, y + 0.024 * s, z, d, "#5c4326"));
    }

    if (landmark.kind === "weinberg") {
      teile.push(kasten(0.088 * s, 0.006 * s, 0.05 * s, x, y + 0.003 * s, z, d, "#57472f"));
      for (let reihe = 0; reihe < 4; reihe += 1) {
        for (let stock = 0; stock < 5; stock += 1) {
          const lx = -0.034 + stock * 0.017;
          const lz = -0.016 + reihe * 0.011;
          const cos = Math.cos(d);
          const sin = Math.sin(d);
          teile.push(
            kegel(
              0.006 * s,
              0.016 * s,
              x + lx * cos + lz * sin,
              y + 0.012 * s,
              z - lx * sin + lz * cos,
              6,
              reihe % 2 === 0 ? "#46603a" : "#3d5634",
            ),
          );
        }
      }
    }

    if (landmark.kind === "tresen") {
      // Weindorf-Stand: Tresen, Markise, zwei Pfosten.
      teile.push(kasten(0.1 * s, 0.026 * s, 0.044 * s, x, y + 0.013 * s, z, d, "#7a5a34"));
      teile.push(kasten(0.104 * s, 0.005 * s, 0.048 * s, x, y + 0.027 * s, z, d, "#c9a227"));
      for (const rand of [-1, 1]) {
        teile.push(kasten(0.006 * s, 0.05 * s, 0.006 * s, x + rand * 0.042 * s, y + 0.05 * s, z - 0.018 * s, d, "#5a4632"));
      }
      teile.push(kasten(0.11 * s, 0.006 * s, 0.052 * s, x, y + 0.078 * s, z - 0.018 * s, d, "#8a4034"));
      teile.push(kasten(0.106 * s, 0.008 * s, 0.006 * s, x, y + 0.07 * s, z + 0.008 * s, d, "#f2efe9"));
    }

    if (landmark.kind === "treffpunkt") {
      // Treffpunkt: flacher Stein mit Messingring, dort wo beide Wege ankommen.
      teile.push(zylinder(0.012 * s, 0.015 * s, 0.012 * s, x, y + 0.006 * s, z, 8, "#8a7f6a"));
      const ring = new THREE.TorusGeometry(0.012 * s, 0.0025 * s, 6, 16);
      ring.rotateX(Math.PI / 2);
      ring.translate(x, y + 0.016 * s, z);
      teile.push(faerbe(ring, "#c9a227"));
    }

    if (landmark.kind === "boot") {
      teile.push(kasten(0.062 * s, 0.012 * s, 0.022 * s, x, y + 0.006 * s, z, d, "#5a4632"));
      teile.push(kasten(0.064 * s, 0.003 * s, 0.024 * s, x, y + 0.013 * s, z, d, "#c9a227"));
      teile.push(kasten(0.018 * s, 0.01 * s, 0.014 * s, x - 0.01 * s, y + 0.019 * s, z, d, "#7a5a34"));
    }
  }

  return zusammen(teile);
}

/** Die Schleusenkammer am Westende – das Finale steht darin. */
export function schleusenKammer(): THREE.BufferGeometry {
  const { x, z, y, breite, laenge } = BRETT_SCHLEUSE;
  const teile: THREE.BufferGeometry[] = [
    kasten(laenge, 0.02, breite + 0.03, x, y - 0.01, z, 0, "#6f6553"),
  ];
  for (const rand of [-1, 1]) {
    teile.push(kasten(laenge, 0.03, 0.014, x, y + 0.005, z + rand * (breite / 2), 0, "#8a7f6a"));
  }
  return zusammen(teile);
}
