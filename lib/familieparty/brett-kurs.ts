import { BOARD_NODES, type BoardQuarterId } from "./board-graph";

/**
 * FamilieParty – der Rundkurs des 3D-Brettes.
 *
 * Die 20 Felder des Weg-Graphen liegen auf einer geschlossenen Spline-Kurve:
 * eine Runde von Nordwesten über die Nordterrasse, über die Brücke am Ostende,
 * zurück über die Südterrasse bis zur Schleuse im Westen. Kein Raster, keine
 * 90-Grad-Ecken. Diese Datei rechnet nur Geometrie, sie kennt weder React noch
 * Three.js und verändert keine Spiellogik.
 *
 * Maße in Metern, Ursprung in der Brettmitte. Norden ist z < 0.
 */

export interface KursPunkt {
  x: number;
  z: number;
}

/** Maße des Brettes. */
export const BRETT_BOARD = { width: 1.3, depth: 0.78 } as const;

/** Kantenlänge einer Feldplattform über die flache Seite gemessen. */
export const BRETT_FELD_KANTE = 0.11;

/** Breite des Messingweges. */
export const BRETT_WEG_BREITE = 0.072;

/** Halbe Wasserbreite des Neckars. */
export const BRETT_FLUSS_HALB = 0.075;

/** Breite der Uferböschung je Seite. */
export const BRETT_UFER = 0.05;

/** Höhe der Wasserfläche. */
export const BRETT_WASSER_Y = 0.01;

/** Standhöhe der Horkheimer Schleuse; das Finale liegt auf dem Bauwerk. */
export const BRETT_SCHLEUSE_Y = 0.05;

/** Die Schleuse am Westende des Flusses. */
export const BRETT_SCHLEUSE = {
  x: -0.545,
  z: 0.015,
  y: BRETT_SCHLEUSE_Y,
  breite: 0.16,
  laenge: 0.28,
} as const;

/**
 * Die 20 Felder in Laufreihenfolge (Index = Feldnummer des Graphen).
 * Die Kurve läuft durch jeden dieser Punkte.
 */
const FELD_PUNKTE: ReadonlyArray<readonly [number, number]> = [
  [-0.52, -0.3], // 0 Start, Marktplatz
  [-0.39, -0.33], // 1 Museum
  [-0.26, -0.29], // 2 Audi-Forum
  [-0.13, -0.33], // 3 Weindorf
  [0.0, -0.29], // 4 Stadtpark, Gabelung
  [0.13, -0.33], // 5 Ballei
  [0.26, -0.3], // 6 Duell am Neckar
  [0.39, -0.25], // 7 Laube
  [0.54, -0.01], // 8 Ereignis am Neckar, auf der Brücke
  [0.47, 0.19], // 9 Scheuerberg, Zoll
  [0.34, 0.24], // 10 Scala
  [0.21, 0.21], // 11 Nacht am Neckar
  [0.08, 0.25], // 12 Ereignis vor Böckingen
  [-0.05, 0.21], // 13 Taler-Runde am Weg
  [-0.18, 0.25], // 14 Goldener Schlüsselfund
  [-0.31, 0.22], // 15 Bukowski, Gabelung
  [-0.44, 0.2], // 16 Rostiger Schlüsselfund
  [-0.52, 0.22], // 17 Duell vor Horkheim
  [-0.6, 0.15], // 18 Taler-Runde an der Schleuse
  [-0.545, 0.015], // 19 Schleuse Horkheim, Finale
];

const ANZAHL = FELD_PUNKTE.length;

function glatt(t: number): number {
  const k = Math.max(0, Math.min(1, t));
  return k * k * (3 - 2 * k);
}

/** Glocke: 1 im Zentrum, gegen 0 am Rand. */
function glocke(wert: number, mitte: number, breite: number): number {
  const d = (wert - mitte) / breite;
  return Math.exp(-d * d);
}

/** Mittenlinie des Neckars: leichte Krümmung, kein gerades Band. */
export function flussMitte(x: number): number {
  return 0.018 * Math.sin(x * 3.6 + 0.6) + 0.007 * Math.sin(x * 1.4 - 1.1);
}

/** Abstand zur Flussmitte. */
export function flussAbstand(x: number, z: number): number {
  return Math.abs(z - flussMitte(x));
}

/**
 * Geländehöhe: Flussbett, zwei Uferböschungen, Nord- und Südufer auf
 * verschiedener Höhe, dazu Wartberg, Weinberge und die Böckinger Kante.
 */
export function bodenHoehe(x: number, z: number): number {
  const d = flussAbstand(x, z);
  const ufer = glatt((d - BRETT_FLUSS_HALB) / BRETT_UFER);
  const sued = z > flussMitte(x) ? 1 : 0;
  const plateau = 0.024 + 0.014 * sued;
  const wartberg = 0.04 * glocke(x, -0.34, 0.2) * glocke(z, -0.36, 0.09);
  // Der Wartberg-Pfad steigt über einen eigenen Rücken und fällt wieder ab.
  const wartbergHang = 0.028 * glocke(x, -0.46, 0.09) * glocke(z, 0.15, 0.055);
  const weinberg = 0.012 * glocke(x, 0.02, 0.3) * glocke(z, 0.3, 0.1);
  const kante = 0.008 * glocke(x, -0.3, 0.12) * glocke(z, 0.3, 0.08);
  const land = plateau + wartberg + wartbergHang + weinberg + kante;
  const bett = -0.011;
  return bett + (land - bett) * Math.pow(ufer, 1.5);
}

/** Catmull-Rom an einer Stelle; t = 0 liegt auf Feld 0. */
export function kursPunkt(t: number): KursPunkt {
  const u = (((t % 1) + 1) % 1) * ANZAHL;
  const i = Math.floor(u);
  const f = u - i;
  const p = (k: number): KursPunkt => {
    const j = ((k % ANZAHL) + ANZAHL) % ANZAHL;
    const punkt = FELD_PUNKTE[j];
    return { x: punkt[0], z: punkt[1] };
  };
  const p0 = p(i - 1);
  const p1 = p(i);
  const p2 = p(i + 1);
  const p3 = p(i + 2);
  const f2 = f * f;
  const f3 = f2 * f;
  return {
    x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * f + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * f2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * f3),
    z: 0.5 * (2 * p1.z + (-p0.z + p2.z) * f + (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * f2 + (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * f3),
  };
}

/** Einheitsvektor in Laufrichtung. */
export function kursTangente(t: number): KursPunkt {
  const h = 0.0006;
  const a = kursPunkt(t - h);
  const b = kursPunkt(t + h);
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const laenge = Math.hypot(dx, dz) || 1;
  return { x: dx / laenge, z: dz / laenge };
}

export interface BrettBruecke {
  id: "neckarsteg" | "horkheimer-steg";
  x: number;
  z: number;
  /** Richtung des Stegs im Bogenmaß. */
  winkel: number;
  laenge: number;
  breite: number;
  deckY: number;
  art: "stein" | "holz";
}

function kursKreuzung(vonT: number, bisT: number): { x: number; z: number; winkel: number } {
  const schritte = 600;
  let vorher = kursPunkt(vonT);
  let vorherD = vorher.z - flussMitte(vorher.x);
  for (let i = 1; i <= schritte; i += 1) {
    const t = vonT + ((bisT - vonT) * i) / schritte;
    const p = kursPunkt(t);
    const jetztD = p.z - flussMitte(p.x);
    if (vorherD <= 0 && jetztD > 0) {
      const anteil = jetztD === vorherD ? 0 : -vorherD / (jetztD - vorherD);
      const tangente = kursTangente(t);
      return {
        x: vorher.x + (p.x - vorher.x) * anteil,
        z: vorher.z + (p.z - vorher.z) * anteil,
        winkel: Math.atan2(tangente.z, tangente.x),
      };
    }
    vorher = p;
    vorherD = jetztD;
  }
  const mitte = kursPunkt((vonT + bisT) / 2);
  const tangente = kursTangente((vonT + bisT) / 2);
  return { x: mitte.x, z: mitte.z, winkel: Math.atan2(tangente.z, tangente.x) };
}

function stegKreuzung(): { x: number; z: number; winkel: number } {
  const bahn = abkuerzungKurve(4, 9, 240);
  for (let i = 1; i < bahn.length; i += 1) {
    const vorher = bahn[i - 1];
    const jetzt = bahn[i];
    const dVorher = vorher.z - flussMitte(vorher.x);
    const dJetzt = jetzt.z - flussMitte(jetzt.x);
    if (dVorher <= 0 && dJetzt > 0) {
      const anteil = dJetzt === dVorher ? 0 : -dVorher / (dJetzt - dVorher);
      return {
        x: vorher.x + (jetzt.x - vorher.x) * anteil,
        z: vorher.z + (jetzt.z - vorher.z) * anteil,
        winkel: Math.atan2(jetzt.z - vorher.z, jetzt.x - vorher.x),
      };
    }
  }
  const mitte = bahn[Math.floor(bahn.length / 2)];
  return { x: mitte.x, z: mitte.z, winkel: 0 };
}

let brueckenCache: BrettBruecke[] | null = null;

/** Die zwei Flussübergänge: Steinbrücke am Ostende, Holzsteg der Abkürzung. */
export function bruecken(): BrettBruecke[] {
  if (brueckenCache) return brueckenCache;
  const haupt = kursKreuzung(7 / ANZAHL, 9 / ANZAHL);
  const steg = stegKreuzung();
  brueckenCache = [
    {
      id: "neckarsteg",
      x: haupt.x,
      z: haupt.z,
      winkel: haupt.winkel,
      laenge: 0.36,
      breite: 0.1,
      deckY: 0.032,
      art: "stein",
    },
    {
      id: "horkheimer-steg",
      x: steg.x,
      z: steg.z,
      winkel: steg.winkel,
      laenge: 0.34,
      breite: 0.075,
      deckY: 0.028,
      art: "holz",
    },
  ];
  return brueckenCache;
}

function imFussabdruck(bruecke: BrettBruecke, x: number, z: number): number {
  const dx = x - bruecke.x;
  const dz = z - bruecke.z;
  const c = Math.cos(bruecke.winkel);
  const s = Math.sin(bruecke.winkel);
  const along = dx * c + dz * s;
  const across = -dx * s + dz * c;
  if (Math.abs(across) > bruecke.breite / 2 + 0.004) return 0;
  if (Math.abs(along) > bruecke.laenge / 2) return 0;
  const kante = 1 - Math.abs(along) / (bruecke.laenge / 2);
  return glatt(kante / 0.42);
}

/** Höhe der Wegfläche: Gelände plus 6 mm, auf der Brücke das Deck. */
export function wegHoehe(x: number, z: number): number {
  const grund = bodenHoehe(x, z) + 0.006;
  let hoehe = grund;
  for (const bruecke of bruecken()) {
    const anteil = imFussabdruck(bruecke, x, z);
    if (anteil <= 0) continue;
    hoehe = Math.max(hoehe, grund + (bruecke.deckY - grund) * anteil);
  }
  return hoehe;
}

/** Standhöhe eines Feldes: Gelände, Brückendeck oder Schleusenplatte. */
export function feldHoehe(x: number, z: number): number {
  let hoehe = bodenHoehe(x, z);
  for (const bruecke of bruecken()) {
    if (imFussabdruck(bruecke, x, z) > 0.5) hoehe = Math.max(hoehe, bruecke.deckY);
  }
  return hoehe;
}

export interface KursFeld {
  id: string;
  index: number;
  quarter: BoardQuarterId;
  effect: string;
  x: number;
  z: number;
  y: number;
}

let feldCache: KursFeld[] | null = null;

/** Die 20 Felder auf der Kurve, in Laufreihenfolge. */
export function kursFelder(): KursFeld[] {
  if (feldCache) return feldCache;
  feldCache = BOARD_NODES.map((node) => {
    const punkt = FELD_PUNKTE[node.index] ?? [0, 0];
    const x = punkt[0];
    const z = punkt[1];
    const aufSchleuse = node.id === "local-schleuse-horkheim";
    return {
      id: node.id,
      index: node.index,
      quarter: node.quarter,
      effect: node.effect.kind,
      x,
      z,
      y: aufSchleuse ? BRETT_SCHLEUSE_Y : feldHoehe(x, z),
    };
  });
  return feldCache;
}

export interface KursSample {
  x: number;
  z: number;
  y: number;
  dx: number;
  dz: number;
}

/** Die Kurve als dichte Linie; der letzte Punkt schließt den Ring. */
export function kursBahn(schritte = 380): KursSample[] {
  const punkte: KursSample[] = [];
  for (let i = 0; i <= schritte; i += 1) {
    const t = i / schritte;
    const p = kursPunkt(t);
    const tangente = kursTangente(t);
    punkte.push({ x: p.x, z: p.z, y: wegHoehe(p.x, p.z), dx: tangente.x, dz: tangente.z });
  }
  return punkte;
}

/**
 * Die zwei Abkürzungen haben eigene Stützpunkte. Der Neckarsteg schwingt
 * über den Fluss, der Wartberg-Pfad steigt in zwei Kehren über den Rücken.
 * Erste und letzte Stelle sind exakt die Felder aus dem Graphen.
 */
const ABKUERZUNG_PUNKTE: Readonly<Record<string, ReadonlyArray<readonly [number, number]>>> = {
  "4-9": [
    [0.0, -0.29],
    [0.1, -0.23],
    [0.24, -0.12],
    [0.37, 0.05],
    [0.47, 0.19],
  ],
  "15-18": [
    [-0.31, 0.22],
    [-0.37, 0.17],
    [-0.45, 0.13],
    [-0.51, 0.19],
    [-0.56, 0.13],
    [-0.6, 0.15],
  ],
};

/** Catmull-Rom durch die Stützpunkte; die Enden werden verdoppelt. */
function kurveDurch(
  punkte: ReadonlyArray<readonly [number, number]>,
  schritte: number,
): KursPunkt[] {
  const p = (index: number): KursPunkt => {
    const i = Math.max(0, Math.min(punkte.length - 1, index));
    return { x: punkte[i][0], z: punkte[i][1] };
  };
  const ergebnis: KursPunkt[] = [];
  const segmente = punkte.length - 1;
  for (let i = 0; i <= schritte; i += 1) {
    const u = (i / schritte) * segmente;
    const s = Math.min(segmente - 1, Math.floor(u));
    const f = u - s;
    const p0 = p(s - 1);
    const p1 = p(s);
    const p2 = p(s + 1);
    const p3 = p(s + 2);
    const f2 = f * f;
    const f3 = f2 * f;
    ergebnis.push({
      x:
        0.5 *
        (2 * p1.x + (-p0.x + p2.x) * f + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * f2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * f3),
      z:
        0.5 *
        (2 * p1.z + (-p0.z + p2.z) * f + (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * f2 +
          (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * f3),
    });
  }
  return ergebnis;
}

/** Nur die 2D-Kurve einer Abkürzung; ohne Höhe, damit Brücken sie lesen können. */
export function abkuerzungKurve(vonIndex: number, bisIndex: number, schritte = 48): KursPunkt[] {
  const a = FELD_PUNKTE[vonIndex];
  const b = FELD_PUNKTE[bisIndex];
  const stuetzen = ABKUERZUNG_PUNKTE[`${vonIndex}-${bisIndex}`];
  return stuetzen ? kurveDurch(stuetzen, schritte) : kurveDurch([a, b], schritte);
}

/** Eine Abkürzung als eigene, gekrümmte Linie von Feld zu Feld. */
export function abkuerzungBahn(vonIndex: number, bisIndex: number, schritte = 48): KursSample[] {
  const kurve = abkuerzungKurve(vonIndex, bisIndex, schritte);
  const punkte: KursSample[] = [];
  for (let i = 0; i <= schritte; i += 1) {
    const jetzt = kurve[i];
    const vorher = kurve[Math.max(0, i - 1)];
    const nachher = kurve[Math.min(schritte, i + 1)];
    const dx = nachher.x - vorher.x;
    const dz = nachher.z - vorher.z;
    const laenge = Math.hypot(dx, dz) || 1;
    punkte.push({
      x: jetzt.x,
      z: jetzt.z,
      y: wegHoehe(jetzt.x, jetzt.z),
      dx: dx / laenge,
      dz: dz / laenge,
    });
  }
  return punkte;
}
