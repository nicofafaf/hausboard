import { describe, expect, it } from "vitest";

// W20 P3: Momentanlast.
// @ts-expect-error JS-Modul ohne Typdeklaration
import { teileMomentan, leseMomentanLast } from "../scripts/lib/lastmessung.mjs";

describe("W20 P3: Momentanlast statt 1-Minuten-Last", () => {
  it("teilt die Momentanlast in eigene und fremde Anteile", () => {
    expect(teileMomentan(4, 4)).toMatchObject({ gesamt: 4, eigen: 4, fremd: 0, art: "eigen" });
    expect(teileMomentan(6, 4)).toMatchObject({ eigen: 4, fremd: 2, art: "eigen" });
    expect(teileMomentan(7, 4)).toMatchObject({ eigen: 4, fremd: 3, art: "gemischt" });
    expect(teileMomentan(5, 0)).toMatchObject({ eigen: 0, fremd: 5, art: "fremd" });
    expect(teileMomentan(1, 0)).toMatchObject({ art: "lastarm" });
  });
  it("liest die laufbereiten Prozesse aus /proc/loadavg", () => {
    expect(leseMomentanLast({ readFileSync: () => "15.26 12.34 10.42 6/159 30229\n" } as never)).toBe(6);
    expect(leseMomentanLast({ readFileSync: () => "kaputt" } as never)).toBe(0);
  });
});

