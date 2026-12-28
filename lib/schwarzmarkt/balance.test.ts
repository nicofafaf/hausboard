import { describe, expect, it } from "vitest";
import { balanceTabelle, simulierePartie } from "./balance";

function rngAus(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("Balancing-Modell SCHWARZMARKT", () => {
  it("jede simulierte Partie endet innerhalb des Rundenlimits", () => {
    for (const laenge of ["STANDARD", "BLITZ"] as const) {
      for (const spieler of [3, 5, 8]) {
        const rng = rngAus(1234 + spieler);
        for (let i = 0; i < 25; i += 1) {
          const r = simulierePartie(spieler, laenge, rng);
          const max = laenge === "BLITZ" ? 8 : 15;
          expect(r.runden).toBeGreaterThanOrEqual(1);
          expect(r.runden).toBeLessThanOrEqual(max);
          expect(r.dauerS).toBeGreaterThan(10);
          expect(r.dauerS).toBeLessThan(15 * 60);
          expect(r.ausscheidungen).toBeLessThanOrEqual(spieler - (r.letzter ? 1 : 0));
        }
      }
    }
  });

  it("Spielzeit wächst mit der Spielerzahl und bleibt im Rahmen", () => {
    const tabelle = balanceTabelle(40);
    expect(tabelle).toHaveLength(6);
    const standard3 = tabelle.find((e) => e.laenge === "STANDARD" && e.spieler === 3)!;
    const standard8 = tabelle.find((e) => e.laenge === "STANDARD" && e.spieler === 8)!;
    expect(standard3.dauerSchnittS).toBeGreaterThanOrEqual(35);
    expect(standard3.dauerSchnittS).toBeLessThanOrEqual(330);
    expect(standard8.dauerSchnittS).toBeGreaterThanOrEqual(standard3.dauerSchnittS - 40);
    expect(standard8.dauerSchnittS).toBeLessThanOrEqual(600);
    for (const e of tabelle) {
      expect(e.rundenSchnitt).toBeGreaterThanOrEqual(1);
      expect(e.rundenSchnitt).toBeLessThanOrEqual(e.laenge === "BLITZ" ? 8 : 15);
      expect(e.letzterAnteil + e.rundenlimitAnteil).toBeCloseTo(1, 2);
    }
  }, 30_000);
});
