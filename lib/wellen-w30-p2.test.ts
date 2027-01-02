import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { werteMatrixAus } from "../scripts/lib/momentan-matrix.mjs";

function phase(harnessSoll: number, fremdSoll: number, mit: number, ohne: number) {
  return [0, 10000, 20000].map((tMs) => ({
    tMs,
    harnessSoll,
    fremdSoll,
    momentanMit: mit,
    momentanOhne: ohne,
  }));
}

describe("W30 P2: Matrix Harness 4/8/12 und Fremdlast 12/16/20/24", () => {
  it("20/3 mit Abzug loest nur bei 24 aus, ohne Abzug schon bei 12 plus Harness 12", () => {
    const proben = [
      ...phase(4, 12, 12, 16),
      ...phase(8, 16, 16, 24),
      ...phase(12, 20, 20, 32),
      ...phase(12, 12, 12, 24),
      ...phase(8, 24, 24, 32),
    ];
    const r = werteMatrixAus(proben);
    const p = (h: number, f: number) => r.phasen.find((x: { key: string }) => x.key === `${h}/${f}`);
    expect(p(4, 12).ausgeloestMit).toBe(false);
    expect(p(8, 16).ausgeloestMit).toBe(false);
    expect(p(12, 20).ausgeloestMit).toBe(false);
    expect(p(8, 24).ausgeloestMit).toBe(true);
    expect(p(8, 16).ausgeloestOhne).toBe(true);
    expect(p(12, 12).ausgeloestOhne).toBe(true);
    expect(r.zusammenfassung.mitAbzug.hoechsteFremdOhneAusloesung).toBe(20);
    expect(r.zusammenfassung.mitAbzug.kleinsteFremdMitAusloesung).toBe(24);
    expect(r.zusammenfassung.ohneAbzug.kleinsteFremdMitAusloesung).toBe(12);
    expect(r.zusammenfassung.mindestfolge).toBe(3);
    expect(r.zusammenfassung.mindestdauerS).toBe(30);
  });
});
