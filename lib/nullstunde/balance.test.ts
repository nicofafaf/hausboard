import { describe, expect, it } from "vitest";
import { BALANCE_PARAMETER, balanceTabelle, simulierePartie } from "./balance";

function rngAus(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("Balancing-Modell", () => {
  it("misst die Gewinnquoten für 3, 4, 6 und 8 Spieler (3 000 Partien je Zelle)", () => {
    const tabelle = balanceTabelle(3000);
    // Dokumentierte Messwerte (deterministischer Seed 20261228).
    const erwartet: Record<string, number> = {
      "STANDARD-3": 0.782,
      "STANDARD-4": 0.844,
      "STANDARD-6": 0.773,
      "STANDARD-8": 0.843,
      "ESKALATION-3": 0.343,
      "ESKALATION-4": 0.421,
      "ESKALATION-6": 0.355,
      "ESKALATION-8": 0.423,
    };
    for (const zeile of tabelle) {
      const key = `${zeile.schwierigkeit}-${zeile.spieler}`;
      expect(zeile.partien).toBe(3000);
      expect(zeile.loyalistenSiege + 0).toBeGreaterThan(0);
      expect(Math.abs(zeile.quote - erwartet[key])).toBeLessThanOrEqual(0.001);
      expect(zeile.quote).toBeGreaterThanOrEqual(0.2);
      expect(zeile.quote).toBeLessThanOrEqual(0.9);
    }
    // STANDARD ist loyalistenfreundlich, ESKALATION kippt zum Saboteur.
    const standard = tabelle.filter((z) => z.schwierigkeit === "STANDARD");
    const eskalation = tabelle.filter((z) => z.schwierigkeit === "ESKALATION");
    for (const z of standard) expect(z.quote).toBeGreaterThan(0.6);
    for (const z of eskalation) expect(z.quote).toBeLessThan(0.55);
    // Mehr Spieler mit zwei Saboteuren ändern die Quote nur leicht.
    expect(Math.abs(standard[0].quote - standard[2].quote)).toBeLessThan(0.15);
  });

  it("jede Partie endet nachvollziehbar mit Sieg oder Niederlage und positiver Dauer", () => {
    const rng = rngAus(7);
    for (let i = 0; i < 200; i += 1) {
      const spieler = [3, 4, 6, 8][i % 4];
      const schwierigkeit = i % 2 === 0 ? "STANDARD" : "ESKALATION";
      const res = simulierePartie(spieler, schwierigkeit, rng);
      expect(typeof res.loyalistenSieg).toBe("boolean");
      expect(res.dauerS).toBeGreaterThan(0);
    }
    expect(BALANCE_PARAMETER.STANDARD.pL).toBeGreaterThan(BALANCE_PARAMETER.ESKALATION.pL);
    expect(BALANCE_PARAMETER.ESKALATION.pS).toBeGreaterThan(BALANCE_PARAMETER.STANDARD.pS);
  });
});
