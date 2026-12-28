/**
 * Activity-Spielbrett: 32 Felder als geschlossener Rundweg im 9×9-Raster.
 * Start liegt unten links (Feld 1), der Weg läuft im Uhrzeigersinn über
 * unten, rechts, oben und links zurück bis zum Ziel kurz vor Start.
 * Reine Daten ohne Three.js – TV, 2D-Rückfall und Tests lesen dieselbe Quelle.
 */

export const ACTIVITY_BRETT_GRID = 9;
export const ACTIVITY_BRETT_FELDER = 32;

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

/** Reihenfolge der 32 Felder, beginnend bei Start (Index 0). */
const FELD_TYPEN: readonly ActivityFeldTyp[] = [
  "start",
  "zeichnen",
  "pantomime",
  "beschreiben",
  "doppel",
  "zeichnen",
  "bonus",
  "pantomime",
  "pech",
  "beschreiben",
  "zeichnen",
  "ereignis",
  "doppel",
  "pantomime",
  "bonus",
  "zeichnen",
  "beschreiben",
  "pech",
  "pantomime",
  "ereignis",
  "zeichnen",
  "beschreiben",
  "doppel",
  "bonus",
  "pantomime",
  "zeichnen",
  "pech",
  "beschreiben",
  "ereignis",
  "pantomime",
  "doppel",
  "ziel",
];

/** Koordinaten des Rundwegs (Spalte 0–8, Reihe 0–8; Reihe 0 ist oben). */
export const ACTIVITY_BRETT_WEG: ReadonlyArray<readonly [number, number]> = (() => {
  const weg: Array<[number, number]> = [];
  for (let col = 0; col < ACTIVITY_BRETT_GRID; col += 1) weg.push([col, 8]);
  for (let row = 7; row >= 1; row -= 1) weg.push([8, row]);
  for (let col = 8; col >= 0; col -= 1) weg.push([col, 0]);
  for (let row = 1; row <= 7; row += 1) weg.push([0, row]);
  return weg;
})();

export interface ActivityBrettFeld {
  /** 0-basierter Index; am TV als Feld 1–32 angezeigt. */
  index: number;
  typ: ActivityFeldTyp;
  label: string;
  /** Spalte im 9×9-Raster, 0 links. */
  col: number;
  /** Reihe im 9×9-Raster, 0 oben. */
  row: number;
}

export const ACTIVITY_BRETT_FELDER_LISTE: readonly ActivityBrettFeld[] = ACTIVITY_BRETT_WEG.map(
  ([col, row], index) => {
    const typ = FELD_TYPEN[index] ?? "zeichnen";
    return { index, typ, label: ACTIVITY_FELD_LABEL[typ], col, row };
  },
);

export const ACTIVITY_BRETT_START_INDEX = 0;
export const ACTIVITY_BRETT_ZIEL_INDEX = ACTIVITY_BRETT_FELDER - 1;

/** Feld an einem Index; außerhalb des Rundwegs wird zyklisch umlaufen. */
export function activityBrettFeld(index: number): ActivityBrettFeld {
  const wrapped =
    ((index % ACTIVITY_BRETT_FELDER) + ACTIVITY_BRETT_FELDER) % ACTIVITY_BRETT_FELDER;
  return ACTIVITY_BRETT_FELDER_LISTE[wrapped]!;
}

/** Feldart an einem Index (zyklisch). */
export function activityFeldTyp(index: number): ActivityFeldTyp {
  return activityBrettFeld(index).typ;
}

/** Nächstes Feld nach `schritte` Schritten auf dem Rundweg. */
export function activityNaechstesFeld(index: number, schritte: number): number {
  return (
    ((index + schritte) % ACTIVITY_BRETT_FELDER) + ACTIVITY_BRETT_FELDER
  ) % ACTIVITY_BRETT_FELDER;
}

/** Anzahl Felder je Art – für Legende und Tests. */
export function activityFeldAnzahl(): Record<ActivityFeldTyp, number> {
  const anzahl = Object.fromEntries(
    (Object.keys(ACTIVITY_FELD_LABEL) as ActivityFeldTyp[]).map((typ) => [typ, 0]),
  ) as Record<ActivityFeldTyp, number>;
  for (const feld of ACTIVITY_BRETT_FELDER_LISTE) anzahl[feld.typ] += 1;
  return anzahl;
}
