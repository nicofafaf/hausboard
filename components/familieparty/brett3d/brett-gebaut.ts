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
  bruecken,
  flussMitte,
  kursBahn,
  kursFelder,
  kursTangente,
  type KursSample,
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
  start: "#c9a227",
  taler: "#c9a227",
  schluessel: "#c9a227",
  duell: "#c9a227",
  nacht: "#9aa3ad",
  ereignis: "#9aa3ad",
  gabelung: "#c9a227",
  shop: "#9aa3ad",
  zoll: "#c9a227",
  finale: "#f2efe9",
  zollfeld: "#c9a227",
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

const SAND = new THREE.Color("#c9a227");
const BETT = new THREE.Color("#0b0d10");
const UFERKANTE = new THREE.Color("#c9a227");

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

/** Wasserfläche: folgt der Flussmitte, liegt flach auf einer Höhe. */
export function wasser(): THREE.BufferGeometry {
  const schritte = 64;
  // Breiter als das Bett: die Wasserlinie schneidet die Böschung, kein Spalt.
  const breite = BRETT_FLUSS_HALB * 2 + 0.062;
  const positionen: number[] = [];
  const uvs: number[] = [];
  const indizes: number[] = [];
  for (let i = 0; i <= schritte; i += 1) {
    const anteil = i / schritte;
    const x = -BRETT_BOARD.width / 2 + BRETT_BOARD.width * anteil;
    const mitte = flussMitte(x);
    positionen.push(x, BRETT_WASSER_Y, mitte - breite / 2);
    positionen.push(x, BRETT_WASSER_Y, mitte + breite / 2);
    uvs.push(anteil * 3, 0, anteil * 3, 1);
    if (i < schritte) {
      // Wicklung von oben gesehen gegen den Uhrzeigersinn: sonst ist die
      // Fläche von oben eine Rückseite und wird weggeschnitten.
      const a = i * 2;
      indizes.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positionen, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indizes);
  geometry.computeVertexNormals();
  return geometry;
}

/** Steinkanten oben an beiden Uferböschungen. */
export function uferkanten(): THREE.BufferGeometry {
  const teile: THREE.BufferGeometry[] = [];
  const schritte = 48;
  for (const seite of [-1, 1]) {
    const positionen: number[] = [];
    const farben: number[] = [];
    const indizes: number[] = [];
    for (let i = 0; i <= schritte; i += 1) {
      const x = -BRETT_BOARD.width / 2 + (BRETT_BOARD.width * i) / schritte;
      const d = BRETT_FLUSS_HALB + BRETT_UFER;
      const z = flussMitte(x) + seite * d;
      const y = bodenHoehe(x, z) + 0.0015;
      const breite = 0.011;
      const dz = flussMitte(x + 0.01) - flussMitte(x - 0.01);
      const nx = -dz / 0.02;
      const nz = 1;
      const laenge = Math.hypot(nx, nz) || 1;
      positionen.push(x - (nx / laenge) * breite, y, z - (nz / laenge) * breite);
      positionen.push(x + (nx / laenge) * breite, y, z + (nz / laenge) * breite);
      farben.push(UFERKANTE.r, UFERKANTE.g, UFERKANTE.b, UFERKANTE.r, UFERKANTE.g, UFERKANTE.b);
      if (i < schritte) {
        const a = i * 2;
        indizes.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positionen, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(farben, 3));
    geometry.setIndex(indizes);
    geometry.computeVertexNormals();
    teile.push(geometry);
  }
  return zusammen(teile);
}

const MESSING_WEG = new THREE.Color("#c9a227");
const HOLZ_WEG = new THREE.Color("#c9a227");
const WARTBERG_WEG = new THREE.Color("#c9a227");

/** Ein Wegband aus Abtastpunkten, mit fester Breite und Neigung nach oben. */
function band(punkte: KursSample[], breite: number, farbe: THREE.Color, lift: number): THREE.BufferGeometry {
  const positionen: number[] = [];
  const farben: number[] = [];
  const indizes: number[] = [];
  for (let i = 0; i < punkte.length; i += 1) {
    const p = punkte[i];
    const nx = -p.dz * (breite / 2);
    const nz = p.dx * (breite / 2);
    const y = p.y + lift;
    positionen.push(p.x + nx, y, p.z + nz);
    positionen.push(p.x - nx, y, p.z - nz);
    const körnung = 0.92 + 0.06 * Math.sin(i * 0.7);
    farben.push(farbe.r * körnung, farbe.g * körnung, farbe.b * körnung);
    farben.push(farbe.r * körnung, farbe.g * körnung, farbe.b * körnung);
    if (i < punkte.length - 1) {
      const a = i * 2;
      indizes.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positionen, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(farben, 3));
  geometry.setIndex(indizes);
  geometry.computeVertexNormals();
  return geometry;
}

/** Der Weg: Messingrundkurs, Holzsteg und heller Wartberg-Pfad. */
export function weg(): THREE.BufferGeometry {
  const teile: THREE.BufferGeometry[] = [band(kursBahn(240), 0.072, MESSING_WEG, 0.0012)];
  teile.push(band(abkuerzungBahn(4, 9), 0.05, HOLZ_WEG, 0.0014));
  teile.push(band(abkuerzungBahn(15, 18), 0.05, WARTBERG_WEG, 0.0014));
  return zusammen(teile);
}

/**
 * Bodenpfeile in Laufrichtung: ein gefüllter Pfeilkopf je zwei Felder.
 * Damit ist die Richtung auch ohne Bewegung eindeutig.
 */
export function pfeile(): THREE.BufferGeometry {
  const positionen: number[] = [];
  const farben: number[] = [];
  const farbe = new THREE.Color("#f2efe9");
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

/**
 * Brücken: Deck, Widerlager, Pfeiler und Geländer. Zwei Materialien – Stein
 * für die Hauptbrücke, Holz für Deck und Geländer.
 */
export function brueckenGeometrie(): { stein: THREE.BufferGeometry; holz: THREE.BufferGeometry } {
  const steinTeile: THREE.BufferGeometry[] = [];
  const holzTeile: THREE.BufferGeometry[] = [];

  for (const bruecke of bruecken()) {
    const laenge = bruecke.laenge;
    const breite = bruecke.breite;
    const deck = bruecke.deckY;
    const drehung = -bruecke.winkel;
    const deckTeile: THREE.BufferGeometry[] = [];

    deckTeile.push(kasten(laenge, 0.012, breite, 0, deck - 0.006, 0, 0));
    // Widerlager an beiden Enden.
    for (const seite of [-1, 1]) {
      deckTeile.push(kasten(0.038, 0.05, breite + 0.012, seite * (laenge / 2 - 0.012), deck - 0.034, 0, 0));
    }
    // Pfeiler im Wasser.
    for (const seite of [-1, 1]) {
      for (const rand of [-1, 1]) {
        deckTeile.push(
          zylinder(0.009, 0.011, 0.05, seite * laenge * 0.16, deck - 0.036, rand * (breite / 2 - 0.014), 8),
        );
      }
    }
    const geländer: THREE.BufferGeometry[] = [];
    for (const rand of [-1, 1]) {
      geländer.push(kasten(laenge, 0.005, 0.006, 0, deck + 0.02, rand * (breite / 2), 0));
      geländer.push(kasten(laenge, 0.004, 0.005, 0, deck + 0.009, rand * (breite / 2), 0));
      for (let i = -2; i <= 2; i += 1) {
        geländer.push(
          kasten(0.006, 0.022, 0.006, (i * laenge) / 5, deck + 0.01, rand * (breite / 2), 0),
        );
      }
    }

    const deckTeil = zusammen(deckTeile);
    deckTeil.rotateY(drehung);
    deckTeil.translate(bruecke.x, 0, bruecke.z);
    (bruecke.art === "stein" ? steinTeile : holzTeile).push(deckTeil);

    const geländerTeil = zusammen(geländer);
    geländerTeil.rotateY(drehung);
    geländerTeil.translate(bruecke.x, 0, bruecke.z);
    holzTeile.push(geländerTeil);
  }

  return { stein: zusammen(steinTeile), holz: zusammen(holzTeile) };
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
  // Runde 46: dieselbe Figur wie im 3D-Haus (Kopf, Hals, Körper, Arme, Beine)
  // mit eigenem Detail je Person und eigener Palettenfarbe.
  const teile: THREE.BufferGeometry[] = [
    zylinder(0.02, 0.024, 0.008, 0, 0.004, 0, 16, "#0b0d10"),
    zylinder(0.006, 0.007, 0.02, -0.008, 0.02, 0, 10, "#9aa3ad"),
    zylinder(0.006, 0.007, 0.02, 0.008, 0.02, 0, 10, "#9aa3ad"),
    zylinder(0.016, 0.02, 0.036, 0, 0.048, 0, 16, farbe),
    zylinder(0.0055, 0.0055, 0.03, -0.023, 0.05, 0, 10, farbe),
    zylinder(0.0055, 0.0055, 0.03, 0.023, 0.05, 0, 10, farbe),
    zylinder(0.008, 0.009, 0.008, 0, 0.067, 0, 12, "#f2efe9"),
  ];
  const kopf = new THREE.SphereGeometry(0.02, 16, 12);
  kopf.translate(0, 0.084, 0);
  teile.push(faerbe(kopf, "#f2efe9"));
  const haare = new THREE.SphereGeometry(0.021, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52);
  haare.translate(0, 0.088, 0);
  teile.push(faerbe(haare, farbe));
  if (farbe === "#c9a227") {
    // Nico: Brille
    teile.push(kasten(0.012, 0.002, 0.003, -0.008, 0.086, 0.019, 0, "#0b0d10"));
    teile.push(kasten(0.012, 0.002, 0.003, 0.008, 0.086, 0.019, 0, "#0b0d10"));
    teile.push(kasten(0.004, 0.002, 0.003, 0, 0.086, 0.019, 0, "#0b0d10"));
  } else if (farbe === "#f2efe9") {
    // Selina: Haarband und Dutt
    teile.push(kasten(0.036, 0.005, 0.006, 0, 0.095, 0.012, 0, "#c9a227"));
    const dutt = new THREE.SphereGeometry(0.009, 10, 8);
    dutt.translate(0, 0.103, -0.008);
    teile.push(faerbe(dutt, farbe));
  } else {
    // Lukas: Kopfhörer
    teile.push(kasten(0.038, 0.004, 0.006, 0, 0.101, 0, 0, "#0b0d10"));
    teile.push(kasten(0.006, 0.016, 0.012, -0.021, 0.086, 0, 0, "#c9a227"));
    teile.push(kasten(0.006, 0.016, 0.012, 0.021, 0.086, 0, 0, "#c9a227"));
  }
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
      teile.push(kasten(0.13 * s, 0.062 * s, 0.082 * s, x, y + 0.031 * s, z, d, "#c9a227"));
      const dach = new THREE.ConeGeometry(0.086 * s, 0.05 * s, 4);
      dach.rotateY(Math.PI / 4 + d);
      dach.translate(x, y + 0.088 * s, z);
      teile.push(faerbe(dach, "#c9a227"));
      teile.push(kasten(0.02 * s, 0.03 * s, 0.004 * s, x, y + 0.018 * s, z + 0.042 * s, d, "#0b0d10"));
      const uhr = new THREE.CylinderGeometry(0.009 * s, 0.009 * s, 0.004, 12);
      uhr.rotateX(Math.PI / 2);
      uhr.translate(x, y + 0.05 * s, z + 0.043 * s);
      teile.push(faerbe(uhr, "#f2efe9"));
    }

    if (landmark.kind === "backstein") {
      teile.push(kasten(0.1 * s, 0.075 * s, 0.07 * s, x, y + 0.0375 * s, z, d, "#c9a227"));
      teile.push(kasten(0.104 * s, 0.008 * s, 0.074 * s, x, y + 0.078 * s, z, d, "#c9a227"));
      teile.push(zylinder(0.008 * s, 0.01 * s, 0.075 * s, x + 0.03 * s, y + 0.11 * s, z, 8, "#c9a227"));
    }

    if (landmark.kind === "turm") {
      teile.push(zylinder(0.017 * s, 0.023 * s, 0.09 * s, x, y + 0.045 * s, z, 10, "#c9a227"));
      teile.push(zylinder(0.026 * s, 0.026 * s, 0.008 * s, x, y + 0.092 * s, z, 10, "#c9a227"));
      teile.push(kegel(0.028 * s, 0.05 * s, x, y + 0.121 * s, z, 10, "#9aa3ad"));
    }

    if (landmark.kind === "schleuse") {
      teile.push(kasten(0.1 * s, 0.014 * s, 0.088 * s, x, y + 0.007 * s, z, d, "#c9a227"));
      for (const rand of [-1, 1]) {
        teile.push(kasten(0.096 * s, 0.026 * s, 0.012 * s, x, y + 0.019 * s, z + rand * 0.03 * s, d, "#c9a227"));
      }
      teile.push(kasten(0.008 * s, 0.03 * s, 0.05 * s, x - 0.03 * s, y + 0.024 * s, z, d, "#c9a227"));
      teile.push(kasten(0.008 * s, 0.03 * s, 0.05 * s, x + 0.03 * s, y + 0.024 * s, z, d, "#c9a227"));
    }

    if (landmark.kind === "baum") {
      teile.push(zylinder(0.004 * s, 0.006 * s, 0.028 * s, x, y + 0.014 * s, z, 6, "#c9a227"));
      teile.push(kegel(0.03 * s, 0.055 * s, x, y + 0.056 * s, z, 8, "#9aa3ad"));
      teile.push(kegel(0.022 * s, 0.042 * s, x, y + 0.085 * s, z, 8, "#9aa3ad"));
    }

    if (landmark.kind === "kiste") {
      teile.push(kasten(0.03 * s, 0.024 * s, 0.026 * s, x, y + 0.012 * s, z, d, "#c9a227"));
      teile.push(kasten(0.032 * s, 0.004 * s, 0.028 * s, x, y + 0.024 * s, z, d, "#c9a227"));
    }

    if (landmark.kind === "weinberg") {
      teile.push(kasten(0.088 * s, 0.006 * s, 0.05 * s, x, y + 0.003 * s, z, d, "#c9a227"));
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
              reihe % 2 === 0 ? "#9aa3ad" : "#9aa3ad",
            ),
          );
        }
      }
    }

    if (landmark.kind === "tresen") {
      // Weindorf-Stand: Tresen, Markise, zwei Pfosten.
      teile.push(kasten(0.1 * s, 0.026 * s, 0.044 * s, x, y + 0.013 * s, z, d, "#c9a227"));
      teile.push(kasten(0.104 * s, 0.005 * s, 0.048 * s, x, y + 0.027 * s, z, d, "#c9a227"));
      for (const rand of [-1, 1]) {
        teile.push(kasten(0.006 * s, 0.05 * s, 0.006 * s, x + rand * 0.042 * s, y + 0.05 * s, z - 0.018 * s, d, "#c9a227"));
      }
      teile.push(kasten(0.11 * s, 0.006 * s, 0.052 * s, x, y + 0.078 * s, z - 0.018 * s, d, "#c9a227"));
      teile.push(kasten(0.106 * s, 0.008 * s, 0.006 * s, x, y + 0.07 * s, z + 0.008 * s, d, "#f2efe9"));
    }

    if (landmark.kind === "schild-neckarsteg" || landmark.kind === "schild-wartberg") {
      // Wegweiser an der Gabelung: Pfosten und zwei Arme.
      teile.push(zylinder(0.004 * s, 0.005 * s, 0.075 * s, x, y + 0.038 * s, z, 6, "#c9a227"));
      const arm = landmark.kind === "schild-neckarsteg" ? 1 : -1;
      teile.push(kasten(0.052 * s, 0.014 * s, 0.004 * s, x + arm * 0.022 * s, y + 0.062 * s, z, d, "#c9a227"));
      teile.push(kasten(0.046 * s, 0.012 * s, 0.005 * s, x + arm * 0.02 * s, y + 0.044 * s, z, d, "#c9a227"));
      teile.push(kasten(0.05 * s, 0.002 * s, 0.005 * s, x + arm * 0.022 * s, y + 0.07 * s, z, d, "#c9a227"));
    }

    if (landmark.kind === "treffpunkt") {
      // Treffpunkt: flacher Stein mit Messingring, dort wo beide Wege ankommen.
      teile.push(zylinder(0.012 * s, 0.015 * s, 0.012 * s, x, y + 0.006 * s, z, 8, "#c9a227"));
      const ring = new THREE.TorusGeometry(0.012 * s, 0.0025 * s, 6, 16);
      ring.rotateX(Math.PI / 2);
      ring.translate(x, y + 0.016 * s, z);
      teile.push(faerbe(ring, "#c9a227"));
    }

    if (landmark.kind === "boot") {
      teile.push(kasten(0.062 * s, 0.012 * s, 0.022 * s, x, y + 0.006 * s, z, d, "#c9a227"));
      teile.push(kasten(0.064 * s, 0.003 * s, 0.024 * s, x, y + 0.013 * s, z, d, "#c9a227"));
      teile.push(kasten(0.018 * s, 0.01 * s, 0.014 * s, x - 0.01 * s, y + 0.019 * s, z, d, "#c9a227"));
    }
  }

  return zusammen(teile);
}

/** Die Schleusenkammer am Westende – das Finale steht darin. */
export function schleusenKammer(): THREE.BufferGeometry {
  const { x, z, y, breite, laenge } = BRETT_SCHLEUSE;
  const teile: THREE.BufferGeometry[] = [
    kasten(laenge, 0.02, breite + 0.03, x, y - 0.01, z, 0, "#c9a227"),
  ];
  for (const rand of [-1, 1]) {
    teile.push(kasten(laenge, 0.03, 0.014, x, y + 0.005, z + rand * (breite / 2), 0, "#c9a227"));
  }
  return zusammen(teile);
}
