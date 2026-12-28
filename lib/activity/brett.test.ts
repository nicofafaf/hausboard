import { describe, expect, it } from "vitest";
import {
  ACTIVITY_BRETT_FELDER,
  ACTIVITY_BRETT_FELDER_LISTE,
  ACTIVITY_BRETT_GRID,
  ACTIVITY_BRETT_START_INDEX,
  ACTIVITY_BRETT_ZIEL_INDEX,
  ACTIVITY_FELD_LABEL,
  activityBrettFeld,
  activityFeldAnzahl,
  activityFeldTyp,
  activityNaechstesFeld,
  type ActivityFeldTyp,
} from "./brett";

describe("Activity-Brett", () => {
  it("hat 32 Felder als geschlossenen Rundweg im 9×9-Raster", () => {
    expect(ACTIVITY_BRETT_FELDER).toBe(32);
    expect(ACTIVITY_BRETT_FELDER_LISTE).toHaveLength(32);
    expect(ACTIVITY_BRETT_GRID).toBe(9);

    const coords = new Set(ACTIVITY_BRETT_FELDER_LISTE.map((f) => `${f.col},${f.row}`));
    expect(coords.size).toBe(32);

    for (const feld of ACTIVITY_BRETT_FELDER_LISTE) {
      expect(feld.col).toBeGreaterThanOrEqual(0);
      expect(feld.col).toBeLessThan(9);
      expect(feld.row).toBeGreaterThanOrEqual(0);
      expect(feld.row).toBeLessThan(9);
      // Alle Felder liegen auf dem Rand, nicht in der Mitte.
      const amRand = feld.col === 0 || feld.col === 8 || feld.row === 0 || feld.row === 8;
      expect(amRand).toBe(true);
    }

    // Jedes Feld hat genau zwei Nachbarn mit Abstand 1 (geschlossener Weg).
    const indexByCoord = new Map<string, number>();
    for (const feld of ACTIVITY_BRETT_FELDER_LISTE) {
      indexByCoord.set(`${feld.col},${feld.row}`, feld.index);
    }
    for (const feld of ACTIVITY_BRETT_FELDER_LISTE) {
      const neighbors = [
        `${feld.col - 1},${feld.row}`,
        `${feld.col + 1},${feld.row}`,
        `${feld.col},${feld.row - 1}`,
        `${feld.col},${feld.row + 1}`,
      ].filter((key) => indexByCoord.has(key));
      expect(neighbors).toHaveLength(2);
    }

    // Weg läuft im Uhrzeigersinn: Start unten links, danach nach rechts.
    expect(ACTIVITY_BRETT_FELDER_LISTE[0]).toMatchObject({
      index: 0,
      typ: "start",
      label: "Start",
      col: 0,
      row: 8,
    });
    expect(ACTIVITY_BRETT_FELDER_LISTE[1]).toMatchObject({ col: 1, row: 8 });
    expect(ACTIVITY_BRETT_FELDER_LISTE[8]).toMatchObject({ col: 8, row: 8 });
    expect(ACTIVITY_BRETT_FELDER_LISTE[16]).toMatchObject({ col: 8, row: 0 });
    expect(ACTIVITY_BRETT_FELDER_LISTE[24]).toMatchObject({ col: 0, row: 0 });
    expect(ACTIVITY_BRETT_FELDER_LISTE[31]).toMatchObject({
      index: 31,
      typ: "ziel",
      label: "Ziel",
      col: 0,
      row: 7,
    });
  });

  it("enthält alle neun Feldarten mit Namen und Anzahl", () => {
    const typen = Object.keys(ACTIVITY_FELD_LABEL) as ActivityFeldTyp[];
    expect(typen).toHaveLength(9);
    const anzahl = activityFeldAnzahl();
    expect(anzahl.start).toBe(1);
    expect(anzahl.ziel).toBe(1);
    expect(anzahl.zeichnen).toBeGreaterThanOrEqual(1);
    expect(anzahl.pantomime).toBeGreaterThanOrEqual(1);
    expect(anzahl.beschreiben).toBeGreaterThanOrEqual(1);
    expect(anzahl.doppel).toBeGreaterThanOrEqual(1);
    expect(anzahl.ereignis).toBeGreaterThanOrEqual(1);
    expect(anzahl.pech).toBeGreaterThanOrEqual(1);
    expect(anzahl.bonus).toBeGreaterThanOrEqual(1);
    expect(
      anzahl.start +
        anzahl.ziel +
        anzahl.zeichnen +
        anzahl.pantomime +
        anzahl.beschreiben +
        anzahl.doppel +
        anzahl.ereignis +
        anzahl.pech +
        anzahl.bonus,
    ).toBe(32);
    for (const typ of typen) {
      expect(ACTIVITY_FELD_LABEL[typ].length).toBeGreaterThan(2);
    }
  });

  it("läuft zyklisch weiter und findet Start und Ziel", () => {
    expect(activityBrettFeld(0).typ).toBe("start");
    expect(activityBrettFeld(31).typ).toBe("ziel");
    expect(ACTIVITY_BRETT_START_INDEX).toBe(0);
    expect(ACTIVITY_BRETT_ZIEL_INDEX).toBe(31);
    expect(activityFeldTyp(ACTIVITY_BRETT_FELDER)).toBe("start");
    expect(activityBrettFeld(64).index).toBe(0);
    expect(activityBrettFeld(-1).index).toBe(31);
    expect(activityNaechstesFeld(31, 1)).toBe(0);
    expect(activityNaechstesFeld(30, 3)).toBe(1);
    expect(activityNaechstesFeld(0, 0)).toBe(0);
  });
});
