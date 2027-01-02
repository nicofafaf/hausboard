import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { startLastEcht } from "../scripts/lib/burner-start.mjs";

describe("W28 P3: Startlast auf echte Host-Last pruefen", () => {
  it("wartet nur bei hoher Last und genug laufbereiten Prozessen", () => {
    expect(startLastEcht(5, 10, { startlast: 1.2 })).toEqual({ echt: true, grund: "host-last" });
  });
  it("erkennt abgeklungene 1-min-Last bei wenigen laufbereiten Prozessen", () => {
    expect(startLastEcht(4.69, 1, { startlast: 1.2 })).toEqual({ echt: false, grund: "last-abgeklungen" });
  });
  it("wartet nicht unterhalb der Startgrenze", () => {
    expect(startLastEcht(0.8, 20, { startlast: 1.2 })).toEqual({ echt: false, grund: "last-unter-grenze" });
    expect(startLastEcht(2, 2, { startlast: 1.2, minRunnable: 3 }).echt).toBe(false);
  });
});
