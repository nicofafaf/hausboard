import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { bewerteVerwerfen, neuVerworfen } from "../scripts/lib/verwerfen.mjs";

const punkt = (tMs: number, eigen: number, fremd: number, momentanFremd: number) => ({
  tMs,
  last: { gesamt: eigen + fremd, eigen, fremd, art: "gemischt" },
  momentan: { gesamt: eigen + momentanFremd, eigen, fremd: momentanFremd, art: "gemischt" },
});

describe("W27 P1: Momentanlast im Abbruchkriterium", () => {
  it("verwirft bei drei aufeinanderfolgenden Momentan-Fremdlastproben ueber 20", () => {
    const r = bewerteVerwerfen([
      punkt(0, 12, 2, 8),
      punkt(10000, 12, 3, 21),
      punkt(20000, 12, 4, 28),
      punkt(30000, 12, 5, 36),
    ]);
    expect(r.verworfen).toBe(true);
    expect(r.durch).toEqual(["momentan"]);
    expect(r.maxFolgeMomentan).toBe(3);
    expect(r.maxFolge).toBe(0);
    expect(r.stelleMomentan).toEqual({ tMs: 30000, fremd: 36 });
    expect(r.grund).toContain("Momentan-Fremdlast 36 > 20 in 3");
  });
  it("verwirft eine kurze Momentan-Spitze von zwei Proben nicht", () => {
    const r = bewerteVerwerfen([punkt(0, 12, 2, 25), punkt(10000, 12, 2, 30), punkt(20000, 12, 2, 10)]);
    expect(r.verworfen).toBe(false);
    expect(r.maxFolgeMomentan).toBe(2);
    expect(r.durch).toEqual([]);
  });
  it("erkennt 1-min- und Momentan-Kriterium gemeinsam", () => {
    const r = bewerteVerwerfen([
      punkt(0, 12, 15, 22),
      punkt(10000, 12, 15, 23),
      punkt(20000, 12, 15, 24),
    ]);
    expect(r.verworfen).toBe(true);
    expect(r.durch).toEqual(["fremd", "momentan"]);
    expect(r.maxFolge).toBe(3);
    expect(r.maxFolgeMomentan).toBe(3);
  });
  it("meldet nur den Wechsel von nicht verworfen zu verworfen", () => {
    expect(neuVerworfen({ verworfen: false }, { verworfen: true })).toBe(true);
    expect(neuVerworfen({ verworfen: true }, { verworfen: true })).toBe(false);
    expect(neuVerworfen({ verworfen: false }, { verworfen: false })).toBe(false);
  });
});
