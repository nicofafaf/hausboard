import { describe, expect, it } from "vitest";
import {
  ACTIVITY_BRETT_FELDER_LISTE,
  ACTIVITY_BRETT_LAENGEN,
  ACTIVITY_OFFENE_RUNDE,
  ACTIVITY_SPIELZEITEN,
  activityBrettFeld,
  activityBrettLayout,
  activityFeldAnzahl,
  activityFeldOrdinal,
  activityFeldTyp,
  activityFigurenPlaetze,
  activityLaengeForSpielzeit,
  activityNaechstesFeld,
} from "./brett";

describe("Activity-Brett: dynamisches 16:9-Schlangenbrett", () => {
  it("baut 18, 32 und 48 Felder mit den geplanten Reihen", () => {
    expect(ACTIVITY_BRETT_LAENGEN).toEqual([18, 32, 48]);
    expect(ACTIVITY_SPIELZEITEN).toEqual([20, 40, 60]);
    expect(activityLaengeForSpielzeit(20)).toBe(18);
    expect(activityLaengeForSpielzeit(40)).toBe(32);
    expect(activityLaengeForSpielzeit(60)).toBe(48);
    expect(activityBrettLayout(18).reihen).toEqual([9, 9]);
    expect(activityBrettLayout(32).reihen).toEqual([11, 11, 10]);
    expect(activityBrettLayout(48).reihen).toEqual([16, 16, 16]);
    for (const laenge of ACTIVITY_BRETT_LAENGEN) {
      const layout = activityBrettLayout(laenge);
      expect(layout.felder).toHaveLength(laenge);
      expect(layout.felder.map((feld) => feld.index)).toEqual(
        Array.from({ length: laenge }, (_, index) => index),
      );
      expect(layout.startIndex).toBe(0);
      expect(layout.zielIndex).toBe(laenge - 1);
      expect(layout.felder[0]).toMatchObject({ typ: "start", col: 0, row: 0 });
      const ziel = layout.felder[laenge - 1]!;
      expect(ziel.typ).toBe("ziel");
      expect(ziel.row).toBe(layout.reihen.length - 1);
      // Ziel liegt rechts unten, Start links oben.
      expect(ziel.xPct).toBeGreaterThan(85);
      expect(layout.felder[0]!.xPct).toBeLessThan(15);
      for (const feld of layout.felder) {
        expect(feld.xPct).toBeGreaterThan(0);
        expect(feld.xPct).toBeLessThan(100);
        expect(feld.yPct).toBeGreaterThan(0);
        expect(feld.yPct).toBeLessThan(100);
        expect(feld.wPct).toBeGreaterThan(0);
        expect(feld.hPct).toBeGreaterThan(0);
      }
      expect(layout.pfad.startsWith("M ")).toBe(true);
      expect(layout.pfad).toContain("Q ");
      expect(layout.endspurtAb).toBe(Math.ceil((laenge - 1) * 0.75));
    }
  });

  it("hält die Offene-Runde-Felder an den geplanten Indizes und das Ziel frei", () => {
    expect(ACTIVITY_OFFENE_RUNDE).toEqual({
      18: [4, 9, 14],
      32: [5, 11, 17, 23, 29],
      48: [6, 12, 18, 24, 30, 36, 42],
    });
    expect(ACTIVITY_OFFENE_RUNDE[18]).toHaveLength(3);
    expect(ACTIVITY_OFFENE_RUNDE[32]).toHaveLength(5);
    expect(ACTIVITY_OFFENE_RUNDE[48]).toHaveLength(7);
    expect(ACTIVITY_OFFENE_RUNDE[18]).not.toContain(17);
    expect(ACTIVITY_OFFENE_RUNDE[32]).not.toContain(31);
    expect(ACTIVITY_OFFENE_RUNDE[48]).not.toContain(47);
    for (const laenge of ACTIVITY_BRETT_LAENGEN) {
      const layout = activityBrettLayout(laenge);
      const doppel = layout.felder.filter((feld) => feld.typ === "doppel").map((feld) => feld.index);
      expect(doppel).toEqual([...ACTIVITY_OFFENE_RUNDE[laenge]]);
      expect(layout.felder[laenge - 1]!.typ).toBe("ziel");
      expect(layout.felder[laenge - 1]!.offeneRunde).toBe(false);
      expect(layout.felder[0]!.typ).toBe("start");
      for (const index of ACTIVITY_OFFENE_RUNDE[laenge]) {
        expect(activityFeldTyp(index, laenge)).toBe("doppel");
        expect(layout.felder[index]!.offeneRunde).toBe(true);
        // Jedes 5. bis 6. Feld ist eine Offene Runde.
        if (index > 0) {
          expect(index - (ACTIVITY_OFFENE_RUNDE[laenge][0] ?? 0)).toBeGreaterThanOrEqual(0);
        }
      }
      expect(activityFeldAnzahl(laenge).start).toBe(1);
      expect(activityFeldAnzahl(laenge).ziel).toBe(1);
      expect(activityFeldAnzahl(laenge).doppel).toBe(ACTIVITY_OFFENE_RUNDE[laenge].length);
    }
  });

  it("staffelt 1 bis 4 Figuren auf einem Feld ohne Überdeckung", () => {
    expect(activityFigurenPlaetze(1)).toEqual([{ dx: 0, dy: 0 }]);
    const zwei = activityFigurenPlaetze(2);
    expect(zwei).toHaveLength(2);
    expect(zwei[0]!.dx).not.toBe(zwei[1]!.dx);
    const vier = activityFigurenPlaetze(4);
    expect(vier).toHaveLength(4);
    expect(new Set(vier.map((p) => `${p.dx}:${p.dy}`)).size).toBe(4);
    for (let i = 0; i < vier.length; i += 1) {
      expect(Math.abs(vier[i]!.dx)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(vier[i]!.dy)).toBeLessThanOrEqual(0.5);
      for (let j = i + 1; j < vier.length; j += 1) {
        expect(Math.hypot(vier[i]!.dx - vier[j]!.dx, vier[i]!.dy - vier[j]!.dy)).toBeGreaterThan(0.25);
      }
    }
  });

  it("zählt Vorkommen einer Feldart für die Sonderfeld-Regeln", () => {
    const ereignis = activityBrettFeld(15, 32);
    expect(ereignis.typ).toBe("ereignis");
    expect(activityFeldOrdinal(15, 32)).toBe(1);
    expect(activityFeldTyp(9, 32)).toBe("pech");
    expect(activityFeldTyp(27, 32)).toBe("pech");
    expect(activityFeldTyp(3, 32)).toBe("bonus");
    expect(activityFeldTyp(21, 32)).toBe("bonus");
  });

  it("läuft nicht mehr zyklisch: am Ziel bleibt das Feld stehen", () => {
    expect(activityBrettFeld(31, 32).typ).toBe("ziel");
    expect(activityBrettFeld(17, 18).typ).toBe("ziel");
    expect(activityBrettFeld(47, 48).typ).toBe("ziel");
    expect(activityNaechstesFeld(31, 1, 32)).toBe(31);
    expect(activityNaechstesFeld(30, 3, 32)).toBe(31);
    expect(activityNaechstesFeld(0, 0, 32)).toBe(0);
    expect(activityNaechstesFeld(10, 3, 18)).toBe(13);
    expect(ACTIVITY_BRETT_FELDER_LISTE).toHaveLength(32);
    expect(ACTIVITY_BRETT_FELDER_LISTE[0]!.typ).toBe("start");
  });
});
