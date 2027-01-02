import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { bewerteVerwerfen } from "../scripts/lib/verwerfen.mjs";

function probe(tMs: number, momentanFremd: number, eigene = 12) {
  return {
    tMs,
    last: { eigen: eigene, fremd: 0 },
    momentan: { eigen: eigene, fremd: momentanFremd, gesamt: eigene + momentanFremd },
  };
}

describe("W31 P3: Momentan-Schwelle 20/3 als Regression", () => {
  it("2 Proben ueber 20 loesen nicht aus", () => {
    const r = bewerteVerwerfen([probe(0, 21), probe(10000, 21), probe(20000, 20)]);
    expect(r.aktiv).toBe(true);
    expect(r.maxFolgeMomentan).toBe(2);
    expect(r.verworfen).toBe(false);
    expect(r.durch).toEqual([]);
    const zwei = bewerteVerwerfen([probe(0, 21), probe(10000, 21)]);
    expect(zwei.maxFolgeMomentan).toBe(2);
    expect(zwei.verworfen).toBe(false);
  });
  it("3 Proben ueber 20 loesen aus", () => {
    const r = bewerteVerwerfen([probe(0, 21), probe(10000, 21), probe(20000, 21)]);
    expect(r.verworfen).toBe(true);
    expect(r.durch).toEqual(["momentan"]);
    expect(r.maxFolgeMomentan).toBe(3);
    expect(r.stelleMomentan).toEqual({ tMs: 20000, fremd: 21 });
  });
  it("kurze Spitzen bis 21 mit Unterbrechung loesen nicht aus", () => {
    const r = bewerteVerwerfen([probe(0, 21), probe(10000, 20), probe(20000, 21), probe(30000, 20), probe(40000, 21)]);
    expect(r.maxFolgeMomentan).toBe(1);
    expect(r.verworfen).toBe(false);
    const r2 = bewerteVerwerfen([probe(0, 21), probe(10000, 21), probe(20000, 20), probe(30000, 21), probe(40000, 21)]);
    expect(r2.maxFolgeMomentan).toBe(2);
    expect(r2.verworfen).toBe(false);
  });
  it("genau 20 ist keine Ueberschreitung", () => {
    const r = bewerteVerwerfen([probe(0, 20), probe(10000, 20), probe(20000, 20)]);
    expect(r.maxFolgeMomentan).toBe(0);
    expect(r.verworfen).toBe(false);
  });
});
