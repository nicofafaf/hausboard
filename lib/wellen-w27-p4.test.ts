import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { burnerStartOptionen } from "../scripts/lib/burner-start.mjs";

describe("W27 P4: Start-Wartefenster des 12-Burner-Wrappers", () => {
  it("wartet standardmaessig 30 s statt 180 s", () => {
    expect(burnerStartOptionen()).toEqual({ maxWarteS: 30, maxWarteMs: 30000, startTrotz: false });
  });
  it("erlaubt --max-warte 0 und --starttrotz", () => {
    expect(burnerStartOptionen(0, true)).toEqual({ maxWarteS: 0, maxWarteMs: 0, startTrotz: true });
  });
  it("faellt bei ungueltigem Wert auf 30 s zurueck", () => {
    expect(burnerStartOptionen(-5).maxWarteS).toBe(30);
    expect(burnerStartOptionen(Number.NaN).maxWarteMs).toBe(30000);
    expect(burnerStartOptionen(12).maxWarteMs).toBe(12000);
  });
});
