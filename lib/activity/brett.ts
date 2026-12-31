/**
 * Activity-Spielbrett: ein 16:9-Schlangenbrett mit 18, 32 oder 48 Feldern.
 * Eine Quelle für Engine, 3D-/2D-Brett, Figuren und Tests: Felder, Pfad mit
 * weichen Kurven, Offene-Runde-Indizes und Figurenplätze kommen alle aus
 * `activityBrettLayout(laenge)`.
 *
 * Start liegt oben links, das Ziel unten rechts. 18 Felder laufen in zwei
 * Reihen links→rechts (Rückkurve außen), 32 und 48 in drei Reihen als
 * Schlange. 48 zeigt im Feld nur Symbol und Nummer; der Name steht in der
 * Teamtafel.
 */

export const ACTIVITY_BRETT_LAENGEN = [18, 32, 48] as const;
export type ActivityBrettLaenge = (typeof ACTIVITY_BRETT_LAENGEN)[number];
export const ACTIVITY_SPIELZEITEN = [20, 40, 60] as const;
export type ActivitySpielzeit = (typeof ACTIVITY_SPIELZEITEN)[number];
export const ACTIVITY_DEFAULT_SPIELZEIT: ActivitySpielzeit = 40;
export const ACTIVITY_DEFAULT_BRETT_LAENGE: ActivityBrettLaenge = 32;

export function activityLaengeForSpielzeit(min: number): ActivityBrettLaenge {
  return min === 20 ? 18 : min === 60 ? 48 : 32;
}

export function activitySpielzeitForLaenge(laenge: number): ActivitySpielzeit {
  return laenge === 18 ? 20 : laenge === 48 ? 60 : 40;
}

export type ActivityFeldTyp =
  | "start"
  | "ziel"
  | "zeichnen"
  | "pantomime"
  | "beschreiben"
  | "doppel"
  | "ereignis"
  | "pech"
  | "bonus";

export const ACTIVITY_FELD_LABEL: Record<ActivityFeldTyp, string> = {
  start: "Start",
  ziel: "Ziel",
  zeichnen: "Zeichnen",
  pantomime: "Pantomime",
  beschreiben: "Beschreiben",
  doppel: "Doppel",
  ereignis: "Ereignis",
  pech: "Pech",
  bonus: "Bonus",
};

/** Offene-Runde-Felder (Doppel, 6 Punkte) als 0-basierte Indizes. */
export const ACTIVITY_OFFENE_RUNDE: Record<ActivityBrettLaenge, readonly number[]> = {
  18: [4, 9, 14],
  32: [5, 11, 17, 23, 29],
  48: [6, 12, 18, 24, 30, 36, 42],
};

/** Reihenaufteilung je Länge; 32 endet mit einer kürzeren zehnten Reihe. */
const REIHEN: Record<ActivityBrettLaenge, readonly number[]> = {
  18: [9, 9],
  32: [11, 11, 10],
  48: [16, 16, 16],
};

/** 18 läuft in beiden Reihen links→rechts und kehrt außen zurück. */
const RUECKKEHR: Record<ActivityBrettLaenge, boolean> = { 18: true, 32: false, 48: false };

const BASIS_TYPEN: readonly ActivityFeldTyp[] = ["zeichnen", "pantomime", "beschreiben"];

function feldTypen(laenge: ActivityBrettLaenge): ActivityFeldTyp[] {
  const typen: Array<ActivityFeldTyp | null> = Array.from({ length: laenge }, () => null);
  const doppel = new Set<number>(ACTIVITY_OFFENE_RUNDE[laenge]);
  for (const index of doppel) {
    if (index > 0 && index < laenge - 1) typen[index] = "doppel";
  }
  // Start und Ziel stehen zuletzt und werden nie von einer Offenen Runde überschrieben.
  typen[0] = "start";
  typen[laenge - 1] = "ziel";
  const frei: number[] = [];
  for (let index = 1; index < laenge - 1; index += 1) {
    if (typen[index] === null) frei.push(index);
  }
  // Jedes fünfte freie Feld wird ein Sonderfeld (Bonus, Pech, Ereignis im Wechsel).
  const sonder: ActivityFeldTyp[] = ["bonus", "pech", "ereignis"];
  let sonderIndex = 0;
  let basisIndex = 0;
  frei.forEach((index, k) => {
    if (k % 5 === 2) {
      typen[index] = sonder[sonderIndex % sonder.length]!;
      sonderIndex += 1;
    } else {
      typen[index] = BASIS_TYPEN[basisIndex % BASIS_TYPEN.length]!;
      basisIndex += 1;
    }
  });
  return typen.map((typ) => typ ?? "zeichnen");
}

export interface ActivityBrettFeld {
  /** 0-basierter Index; am TV als Feld 1–N angezeigt. */
  index: number;
  typ: ActivityFeldTyp;
  label: string;
  /** Spalte in der Reihe, 0 links. */
  col: number;
  /** Reihe, 0 oben. */
  row: number;
  /** Mittelpunkt und Größe in Prozent der Brettfläche. */
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
  offeneRunde: boolean;
}

export interface ActivityFigurenPlatz {
  /** Versatz in Feldkoordinaten: -0,5 links/oben bis +0,5 rechts/unten. */
  dx: number;
  dy: number;
}

/** Bis zu vier Figuren stehen im 2×2-Raster auf einem Feld, ohne sich zu decken. */
export function activityFigurenPlaetze(anzahl: number): ActivityFigurenPlatz[] {
  const plaetze: ActivityFigurenPlatz[] = [
    { dx: -0.2, dy: -0.18 },
    { dx: 0.2, dy: -0.18 },
    { dx: -0.2, dy: 0.2 },
    { dx: 0.2, dy: 0.2 },
  ];
  const n = Math.max(1, Math.min(4, Math.trunc(anzahl) || 1));
  if (n === 1) return [{ dx: 0, dy: 0 }];
  return plaetze.slice(0, n);
}

const PAD_X = 3;
const PAD_Y = 6;
const INNEN_X = 94;
// Die unteren 30 % der Brettfläche bleiben für die Würfel-/Statusleiste frei.
const INNEN_Y = 62;
const FELD_ABSTAND = 0.45;

export interface ActivityBrettLayout {
  laenge: ActivityBrettLaenge;
  reihen: readonly number[];
  spalten: number;
  felder: readonly ActivityBrettFeld[];
  offeneRunde: readonly number[];
  startIndex: number;
  zielIndex: number;
  /** Endspurt beginnt im letzten Viertel des Bretts. */
  endspurtAb: number;
  /** SVG-Pfad in der viewBox 0 0 1000 420 (weiche Kurven an Reihenenden). */
  pfad: string;
}

function runde(wert: number): number {
  return Math.round(wert * 100) / 100;
}

/** Baut eine weiche Linie durch Punkte; an Richtungswechseln entstehen Kurven. */
function weicherPfad(punkte: Array<[number, number]>, radius = 26): string {
  if (punkte.length === 0) return "";
  const teile: string[] = [`M ${runde(punkte[0]![0])} ${runde(punkte[0]![1])}`];
  for (let i = 1; i < punkte.length - 1; i += 1) {
    const prev = punkte[i - 1]!;
    const cur = punkte[i]!;
    const next = punkte[i + 1]!;
    const v1x = cur[0] - prev[0];
    const v1y = cur[1] - prev[1];
    const v2x = next[0] - cur[0];
    const v2y = next[1] - cur[1];
    const l1 = Math.hypot(v1x, v1y);
    const l2 = Math.hypot(v2x, v2y);
    const gerade = Math.abs(v1x * v2y - v1y * v2x) < 1 && v1x * v2x + v1y * v2y >= 0;
    if (gerade || l1 < 1 || l2 < 1) {
      teile.push(`L ${runde(cur[0])} ${runde(cur[1])}`);
      continue;
    }
    const r = Math.min(radius, l1 / 2, l2 / 2);
    const ax = cur[0] - (v1x / l1) * r;
    const ay = cur[1] - (v1y / l1) * r;
    const bx = cur[0] + (v2x / l2) * r;
    const by = cur[1] + (v2y / l2) * r;
    teile.push(`L ${runde(ax)} ${runde(ay)}`);
    teile.push(`Q ${runde(cur[0])} ${runde(cur[1])} ${runde(bx)} ${runde(by)}`);
  }
  const last = punkte[punkte.length - 1]!;
  teile.push(`L ${runde(last[0])} ${runde(last[1])}`);
  return teile.join(" ");
}

const CACHE = new Map<ActivityBrettLaenge, ActivityBrettLayout>();

export function activityBrettLayout(laenge: number = ACTIVITY_DEFAULT_BRETT_LAENGE): ActivityBrettLayout {
  const L: ActivityBrettLaenge = laenge === 18 ? 18 : laenge === 48 ? 48 : 32;
  const cached = CACHE.get(L);
  if (cached) return cached;
  const reihen = REIHEN[L];
  const typen = feldTypen(L);
  const spalten = Math.max(...reihen);
  const felder: ActivityBrettFeld[] = [];
  let index = 0;

  // Punkte für den Pfad in Board-Prozent (x 0–100, y 0–100), später auf 1000×420 skaliert.
  const punkteProzent: Array<[number, number]> = [];
  for (let row = 0; row < reihen.length; row += 1) {
    const anzahl = reihen[row]!;
    // 18: beide Reihen links→rechts; sonst Schlange (gerade Reihen rückwärts).
    const rueckwaerts = !RUECKKEHR[L] && row % 2 === 1;
    for (let step = 0; step < anzahl; step += 1) {
      const col = rueckwaerts ? anzahl - 1 - step : step;
      const xPct = PAD_X + ((col + 0.5) / anzahl) * INNEN_X;
      const yPct = PAD_Y + ((row + 0.5) / reihen.length) * INNEN_Y;
      const wPct = INNEN_X / anzahl - FELD_ABSTAND;
      const hPct = INNEN_Y / reihen.length - 1.4;
      const typ = typen[index] ?? "zeichnen";
      felder.push({
        index,
        typ,
        label: ACTIVITY_FELD_LABEL[typ],
        col,
        row,
        xPct: runde(xPct),
        yPct: runde(yPct),
        wPct: runde(wPct),
        hPct: runde(hPct),
        offeneRunde: typ === "doppel",
      });
      punkteProzent.push([xPct, yPct]);
      index += 1;
    }
  }

  // Rückkehrkurve für 18: außen rechts hinunter, unten zurück, links hinauf.
  let punkte: Array<[number, number]>;
  const sx = (x: number) => x * 10;
  const sy = (y: number) => y * 4.2;
  if (RUECKKEHR[L]) {
    const ersteReihe = felder.filter((f) => f.row === 0);
    const zweiteReihe = felder.filter((f) => f.row === 1);
    const punkteRoh: Array<[number, number]> = [
      ...ersteReihe.map((f) => [f.xPct, f.yPct] as [number, number]),
      [98.5, ersteReihe[ersteReihe.length - 1]!.yPct] as [number, number],
      [98.5, 98] as [number, number],
      [1.5, 98] as [number, number],
      [1.5, zweiteReihe[0]!.yPct] as [number, number],
      ...zweiteReihe.map((f) => [f.xPct, f.yPct] as [number, number]),
    ];
    punkte = punkteRoh.map(([x, y]) => [sx(x), sy(y)]);
  } else {
    punkte = punkteProzent.map(([x, y]) => [sx(x), sy(y)]);
  }
  // Reihenwechsel in der Schlange: senkrecht am Reihenende; sanfter Bogen über
  // zwei Zwischenpunkte, damit die Kurve nicht wie ein harter Knick wirkt.
  const layout: ActivityBrettLayout = {
    laenge: L,
    reihen,
    spalten,
    felder,
    offeneRunde: ACTIVITY_OFFENE_RUNDE[L],
    startIndex: 0,
    zielIndex: L - 1,
    endspurtAb: Math.ceil((L - 1) * 0.75),
    pfad: weicherPfad(punkte),
  };
  CACHE.set(L, layout);
  return layout;
}

/** Kompatibilität: das Standardbrett mit 32 Feldern. */
export const ACTIVITY_BRETT_GRID = 9;
export const ACTIVITY_BRETT_FELDER: ActivityBrettLaenge = ACTIVITY_DEFAULT_BRETT_LAENGE;
export const ACTIVITY_BRETT_START_INDEX = 0;
export const ACTIVITY_BRETT_ZIEL_INDEX = ACTIVITY_DEFAULT_BRETT_LAENGE - 1;
export const ACTIVITY_BRETT_FELDER_LISTE: readonly ActivityBrettFeld[] =
  activityBrettLayout(ACTIVITY_DEFAULT_BRETT_LAENGE).felder;
export const ACTIVITY_BRETT_WEG: ReadonlyArray<readonly [number, number]> =
  ACTIVITY_BRETT_FELDER_LISTE.map((feld) => [feld.col, feld.row] as const);

/** Feld an einem Index der gewählten Länge (außerhalb zyklisch). */
export function activityBrettFeld(
  index: number,
  laenge: number = ACTIVITY_DEFAULT_BRETT_LAENGE,
): ActivityBrettFeld {
  const felder = activityBrettLayout(laenge).felder;
  const wrapped = ((index % felder.length) + felder.length) % felder.length;
  return felder[wrapped]!;
}

/** Feldart an einem Index der gewählten Länge. */
export function activityFeldTyp(
  index: number,
  laenge: number = ACTIVITY_DEFAULT_BRETT_LAENGE,
): ActivityFeldTyp {
  return activityBrettFeld(index, laenge).typ;
}

/** Nächstes Feld nach `schritte` Schritten; am Ziel wird nicht umlaufen. */
export function activityNaechstesFeld(
  index: number,
  schritte: number,
  laenge: number = ACTIVITY_DEFAULT_BRETT_LAENGE,
): number {
  const ziel = laenge - 1;
  return Math.max(0, Math.min(ziel, index + schritte));
}

/** Wie oft eine Feldart vorkommt, und der wievielte Treffer ein Index ist. */
export function activityFeldOrdinal(
  index: number,
  laenge: number = ACTIVITY_DEFAULT_BRETT_LAENGE,
): number {
  const typ = activityFeldTyp(index, laenge);
  const felder = activityBrettLayout(laenge).felder;
  let ordinal = 0;
  for (const feld of felder) {
    if (feld.index > index) break;
    if (feld.typ === typ) ordinal += 1;
  }
  return ordinal;
}

/** Anzahl Felder je Art – für Legende und Tests. */
export function activityFeldAnzahl(
  laenge: number = ACTIVITY_DEFAULT_BRETT_LAENGE,
): Record<ActivityFeldTyp, number> {
  const anzahl = Object.fromEntries(
    (Object.keys(ACTIVITY_FELD_LABEL) as ActivityFeldTyp[]).map((typ) => [typ, 0]),
  ) as Record<ActivityFeldTyp, number>;
  for (const feld of activityBrettLayout(laenge).felder) anzahl[feld.typ] += 1;
  return anzahl;
}
