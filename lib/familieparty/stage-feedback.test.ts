import { describe, expect, it } from "vitest";
import { STAGE_ANIMATION_CAP, feldZoom, zahlRichtung } from "./stage-feedback";

describe("FamilieParty – Bühnenfeedback", () => {
  it("rollt Zahlen nur bei echter Änderung", () => {
    expect(zahlRichtung(3, 5)).toBe("up");
    expect(zahlRichtung(8, 2)).toBe("down");
    expect(zahlRichtung(4, 4)).toBe("none");
  });

  it("zoomt am Zielfeld heran und danach zurück", () => {
    expect(feldZoom("lauf")).toBe(1);
    expect(feldZoom("zahlung")).toBeGreaterThan(1);
    expect(feldZoom("feld")).toBeGreaterThan(feldZoom("zahlung"));
    expect(feldZoom("fertig")).toBe(1);
  });

  it("deckelt gleichzeitige Animationen", () => {
    expect(STAGE_ANIMATION_CAP).toBeGreaterThanOrEqual(4);
    expect(STAGE_ANIMATION_CAP).toBeLessThanOrEqual(12);
  });
});
