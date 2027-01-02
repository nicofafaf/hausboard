import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { bewerteVerwerfen } from "../scripts/lib/verwerfen.mjs";

const punkt = (tMs: number, eigen: number, fremd: number) => ({ tMs, last: { gesamt: eigen + fremd, eigen, fremd, art: "gemischt" } });

describe("W25 P2: Abbruchkriterium fuer 12-Burner-Laeufe", () => {
  it("verwirft bei zwei aufeinanderfolgenden Fremdlastproben ueber der Grenze", () => {
    const r = bewerteVerwerfen([punkt(0, 12, 5), punkt(10000, 12, 13), punkt(20000, 12, 13.5), punkt(30000, 12, 4)]);
    expect(r.aktiv).toBe(true);
    expect(r.verworfen).toBe(true);
    expect(r.maxFolge).toBe(2);
    expect(r.stelle).toEqual({ tMs: 20000, fremd: 13.5 });
  });
  it("verwirft eine einzelne Spitze nicht", () => {
    const r = bewerteVerwerfen([punkt(0, 12, 5), punkt(10000, 12, 14), punkt(20000, 12, 5)]);
    expect(r.verworfen).toBe(false);
    expect(r.maxFolge).toBe(1);
  });
  it("ist ohne 12 eigene Burner nicht aktiv", () => {
    const r = bewerteVerwerfen([punkt(0, 0, 20), punkt(10000, 0, 20)]);
    expect(r.aktiv).toBe(false);
    expect(r.verworfen).toBe(false);
  });
});
