import { describe, expect, it } from "vitest";
import {
  BOARD_SHORTCUT_COST,
  boardChoiceLabel,
  boardJunctionName,
  boardJunctionOptions,
  boardMergeOfJunction,
  boardNodeLabel,
} from "./board-graph";
import { abkuerzungBahn, kursFelder } from "./brett-kurs";

const GABELUNGEN = ["local-stadtpark", "local-bukowski"] as const;

/** Primärtext der Wegwahl: Name, beide Ziele, beide Routen, beide Kosten. */
function primaerText(junction: string): string[] {
  const options = boardJunctionOptions(junction) ?? [];
  const teile = [boardJunctionName(junction)];
  for (const option of options) {
    teile.push(boardChoiceLabel(option.to));
    teile.push(option.route ?? (option.shortcut ? "Abkürzung" : "Hauptweg"));
    teile.push(option.cost > 0 ? `${option.cost} Taler` : "kostenlos");
  }
  return teile;
}

function woerter(teile: readonly string[]): number {
  return teile.join(" ").split(/\s+/).filter(Boolean).length;
}

describe("Brett – Wegwahl in drei Sekunden", () => {
  it("bleibt im Primärtext unter zwölf Wörtern, also unter drei Sekunden", () => {
    // Modell: 4 Wörter je Sekunde (240 Wörter/Minute) für kurze Etiketten.
    for (const junction of GABELUNGEN) {
      const text = primaerText(junction);
      const anzahl = woerter(text);
      expect(anzahl, `${junction}: ${text.join(" · ")}`).toBeLessThanOrEqual(12);
      expect(anzahl / 4, `${junction} braucht ${anzahl / 4}s`).toBeLessThanOrEqual(3);
    }
  });

  it("nennt jede Gabelung nach ihrer Route, nicht nach dem Feld", () => {
    expect(boardJunctionName("local-stadtpark")).toBe("Neckarsteg");
    expect(boardJunctionName("local-bukowski")).toBe("Wartberg");
    expect(boardJunctionName("local-museum")).toBe(boardNodeLabel("local-museum"));
  });

  it("zeigt an beiden Gabelungen Ziel, Route und Kosten", () => {
    for (const junction of GABELUNGEN) {
      const options = boardJunctionOptions(junction) ?? [];
      expect(options).toHaveLength(2);
      const kurz = options.find((edge) => edge.shortcut);
      expect(kurz).toBeTruthy();
      expect(kurz!.cost).toBe(BOARD_SHORTCUT_COST);
      expect(kurz!.route).toMatch(/Neckarsteg|Wartberg/);
      expect(kurz!.consequence!.length).toBeGreaterThan(3);
      expect(options.find((edge) => !edge.shortcut)!.cost).toBe(0);
    }
  });

  it("führt beide Abkürzungen als eigene Kurve und wieder zusammen", () => {
    for (const junction of GABELUNGEN) {
      const options = boardJunctionOptions(junction) ?? [];
      const kurz = options.find((edge) => edge.shortcut)!;
      const feldVon = kursFelder().find((feld) => feld.id === junction)!;
      const feldBis = kursFelder().find((feld) => feld.id === kurz.to)!;
      const bahn = abkuerzungBahn(feldVon.index, feldBis.index, 24);
      expect(bahn.length).toBe(25);
      expect(bahn[0].x).toBeCloseTo(feldVon.x, 6);
      expect(bahn[0].z).toBeCloseTo(feldVon.z, 6);
      expect(bahn[24].x).toBeCloseTo(feldBis.x, 6);
      expect(bahn[24].z).toBeCloseTo(feldBis.z, 6);
      const hoehen = bahn.map((punkt) => punkt.y);
      expect(Math.max(...hoehen) - Math.min(...hoehen)).toBeGreaterThan(0.004);
      expect(boardMergeOfJunction(junction)).toBe(kurz.to);
    }
  });

  it("lässt die Abkürzung kürzer sein als den Hauptweg bis zum Treffpunkt", () => {
    for (const junction of GABELUNGEN) {
      const options = boardJunctionOptions(junction) ?? [];
      const kurz = options.find((edge) => edge.shortcut)!;
      const lang = options.find((edge) => !edge.shortcut)!;
      const merge = boardMergeOfJunction(junction)!;
      expect(kurz.to).toBe(merge);
      expect(lang.to).not.toBe(merge);
    }
  });
});
