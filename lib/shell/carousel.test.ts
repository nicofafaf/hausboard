import { describe, expect, it } from "vitest";
import { AREA_COUNT, nextArea } from "./areas";
import {
  SLIDE_MS,
  SWIPE_GUARD_MS,
  canChange,
  dragIndex,
  keyDirection,
  slideDuration,
  swipeStep,
} from "./carousel";

const WIDTH = 1920;

describe("Wisch und Tastatur", () => {
  it("ergeben denselben Index", () => {
    // Pfeil rechts und ein Wisch nach links bedeuten beide „weiter".
    expect(nextArea(2, keyDirection("ArrowRight"))).toBe(dragIndex(2, -400, WIDTH));
    // Pfeil links und ein Wisch nach rechts bedeuten beide „zurück".
    expect(nextArea(2, keyDirection("ArrowLeft"))).toBe(dragIndex(2, 400, WIDTH));
  });

  it("springen bei einem Wisch nur einen Bereich", () => {
    expect(dragIndex(0, -1900, WIDTH)).toBe(1);
    expect(dragIndex(0, -5000, WIDTH)).toBe(1);
    expect(dragIndex(5, 3000, WIDTH)).toBe(4);
    expect(swipeStep(-5000, WIDTH)).toBe(1);
  });

  it("blättern bei einem kurzen Zupfer nicht um", () => {
    expect(swipeStep(-30, WIDTH)).toBe(0);
    expect(swipeStep(-60, WIDTH)).toBe(0);
    expect(dragIndex(3, -30, WIDTH)).toBe(3);
  });

  it("nehmen am Handy dieselbe Schwelle", () => {
    expect(swipeStep(-60, 390)).toBe(1);
    expect(swipeStep(-30, 390)).toBe(0);
  });

  it("kennen die Pfeiltasten und ignorieren andere Tasten", () => {
    expect(keyDirection("ArrowRight")).toBe(1);
    expect(keyDirection("ArrowDown")).toBe(1);
    expect(keyDirection("ArrowLeft")).toBe(-1);
    expect(keyDirection("ArrowUp")).toBe(-1);
    expect(keyDirection("Enter")).toBe(0);
    expect(keyDirection("a")).toBe(0);
  });
});

describe("Sperre gegen Doppelwechsel", () => {
  it("lässt in 300 ms nur einen Wechsel zu", () => {
    expect(canChange(1000, 1299)).toBe(false);
    expect(canChange(1000, 1300)).toBe(true);
    expect(SWIPE_GUARD_MS).toBe(300);
  });

  it("erlaubt den ersten Wechsel sofort", () => {
    expect(canChange(0, 1000)).toBe(true);
    expect(canChange(0, Date.now())).toBe(true);
  });

  it("führt zwei schnelle Wische nur einen Schritt weit", () => {
    let index = 0;
    let last = 0;
    for (const at of [1000, 1120, 1260]) {
      if (canChange(last, at)) {
        index = dragIndex(index, -400, WIDTH);
        last = at;
      }
    }
    expect(index).toBe(1);
  });
});

describe("Bewegung", () => {
  it("schiebt in 400 ms", () => {
    expect(slideDuration(false)).toBe(400);
    expect(SLIDE_MS).toBe(400);
  });

  it("schneidet bei prefers-reduced-motion", () => {
    expect(slideDuration(true)).toBe(0);
  });

  it("kennt alle sechs Bereiche", () => {
    expect(AREA_COUNT).toBe(6);
  });
});
