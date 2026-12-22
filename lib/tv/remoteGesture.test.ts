import { describe, expect, it } from "vitest";
import {
  GESTURE_DEDUPE_MS,
  SWIPE_MIN_PX,
  TWO_FINGER_MIN_PX,
  classifySwipe,
  classifyTwoFinger,
  gestureCommand,
  isDuplicateGesture,
} from "./remoteGesture";

describe("Gesten der Touch-Fläche", () => {
  it("erkennt alle vier Richtungen, auch bei kurzem Weg", () => {
    expect(classifySwipe(0, -SWIPE_MIN_PX, 120)).toEqual({ kind: "dpad", dir: "up" });
    expect(classifySwipe(0, SWIPE_MIN_PX, 120)).toEqual({ kind: "dpad", dir: "down" });
    expect(classifySwipe(-SWIPE_MIN_PX, 0, 120)).toEqual({ kind: "dpad", dir: "left" });
    expect(classifySwipe(SWIPE_MIN_PX, 0, 120)).toEqual({ kind: "dpad", dir: "right" });
    expect(classifySwipe(0, -180, 300)).toEqual({ kind: "dpad", dir: "up" });
    expect(classifySwipe(160, 12, 200)).toEqual({ kind: "dpad", dir: "right" });
  });

  it("sended bei klarer Hauptachse auch bei leichter Schräge die Hauptrichtung", () => {
    expect(classifySwipe(40, 20, 150)).toEqual({ kind: "dpad", dir: "right" });
    expect(classifySwipe(15, 40, 150)).toEqual({ kind: "dpad", dir: "down" });
  });

  it("löst bei unklarer Diagonale nichts aus (keine Fehlauslösung)", () => {
    expect(classifySwipe(30, 30, 150)).toBeNull();
    expect(classifySwipe(-28, 28, 150)).toBeNull();
    expect(classifySwipe(0, 0, 50)).toEqual({ kind: "ok" });
    expect(classifySwipe(Number.NaN, 40, 100)).toBeNull();
  });

  it("Tippen in die Mitte ist OK, Halten ohne Weg nicht", () => {
    expect(classifySwipe(0, 0, 90)).toEqual({ kind: "ok" });
    expect(classifySwipe(4, -3, 200)).toEqual({ kind: "ok" });
    expect(classifySwipe(200, 200, 120)).toBeNull();
    expect(classifySwipe(0, 0, 900)).toBeNull();
    expect(classifySwipe(11, 0, 100)).toEqual({ kind: "ok" });
  });

  it("zwei Finger nach unten ist Zurück, nur bei klarem Weg", () => {
    expect(classifyTwoFinger(0, TWO_FINGER_MIN_PX)).toEqual({ kind: "back" });
    expect(classifyTwoFinger(10, 90)).toEqual({ kind: "back" });
    expect(classifyTwoFinger(0, 20)).toBeNull();
    expect(classifyTwoFinger(0, -80)).toBeNull();
    expect(classifyTwoFinger(90, 30)).toBeNull();
    expect(classifyTwoFinger(Number.NaN, 80)).toBeNull();
  });

  it("übersetzt Gesten in die bestehenden Fernbedienungsbefehle", () => {
    expect(gestureCommand({ kind: "dpad", dir: "left" })).toEqual({ kind: "dpad", dir: "left" });
    expect(gestureCommand({ kind: "ok" })).toEqual({ kind: "ok" });
    expect(gestureCommand({ kind: "back" })).toEqual({ kind: "back" });
  });

  it("verwirft ein Doppelsenden derselben Geste sofort, ein neues später nicht", () => {
    const last = { key: "ok", at: 1000 };
    expect(isDuplicateGesture(last, "ok", 1000 + GESTURE_DEDUPE_MS - 1)).toBe(true);
    expect(isDuplicateGesture(last, "ok", 1000 + GESTURE_DEDUPE_MS)).toBe(false);
    expect(isDuplicateGesture(last, "dpad:up", 1005)).toBe(false);
    expect(isDuplicateGesture(null, "ok", 1000)).toBe(false);
  });
});
