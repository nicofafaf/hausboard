import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { analysiereKalibrierung } from "../scripts/lib/momentan-kalibrierung.mjs";

describe("W29 P2: Momentan-Grenze mit Harness-Abzug vergleichen", () => {
  it("ohne Harness-Abzug löst 20/3 durch Harness-Last aus, mit Abzug nicht", () => {
    const proben = Array.from({ length: 4 }, (_, i) => ({
      tMs: i * 10000,
      lastFremd: 1,
      harness: 8,
      momentanOhne: 24,
      momentanMit: 16,
    }));
    const r = analysiereKalibrierung(proben);
    expect(r.kriterien.momentan20_3OhneAbzug.ausgeloest).toBe(true);
    expect(r.kriterien.momentan20_3OhneAbzug.stelle.wert).toBe(24);
    expect(r.kriterien.momentan20_3MitAbzug.ausgeloest).toBe(false);
    expect(r.kriterien.fremd14_2.ausgeloest).toBe(false);
  });
  it("echte Fremdlast über 20 löst mit und ohne Abzug aus, 1-min 14 getrennt", () => {
    const proben = Array.from({ length: 6 }, (_, i) => ({
      tMs: i * 10000,
      lastFremd: i < 2 ? 8 : 16,
      harness: 2,
      momentanMit: 24,
      momentanOhne: 26,
    }));
    const r = analysiereKalibrierung(proben);
    expect(r.kriterien.momentan20_3MitAbzug.ausgeloest).toBe(true);
    expect(r.kriterien.momentan20_3OhneAbzug.ausgeloest).toBe(true);
    expect(r.kriterien.fremd14_2.ausgeloest).toBe(true);
    expect(r.kriterien.fremd14_2.stelle.index).toBe(3);
    expect(r.momentanMitMax).toBe(24);
    expect(r.harnessMittel).toBe(2);
  });
  it("unter der Grenze bleibt alles ruhig", () => {
    const r = analysiereKalibrierung([
      { tMs: 0, lastFremd: 4, harness: 3, momentanMit: 18, momentanOhne: 21 },
      { tMs: 10000, lastFremd: 5, harness: 3, momentanMit: 18, momentanOhne: 21 },
    ]);
    expect(r.kriterien.fremd14_2.ausgeloest).toBe(false);
    expect(r.kriterien.momentan20_3MitAbzug.ausgeloest).toBe(false);
    expect(r.kriterien.momentan20_3OhneAbzug.ausgeloest).toBe(false);
  });
});
