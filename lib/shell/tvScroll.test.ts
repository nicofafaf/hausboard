import { describe, expect, it } from "vitest";
import {
  ARROW_STEP_RATIO,
  TV_BREAKPOINT,
  isTvBrowser,
  isTvUserAgent,
  pickFocusIndex,
  staysInView,
  tvScrollIntent,
  tvScrollStep,
  tvScrollTarget,
} from "./tvScroll";

describe("TV-Erkennung für Scrollen und Wochenzug", () => {
  it("erkennt Sony-Fernseher am Browser-Kennzeichen", () => {
    expect(
      isTvUserAgent(
        "Mozilla/5.0 (Linux; Android 9; BRAVIA 4K GB ATV3) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      ),
    ).toBe(true);
    expect(isTvUserAgent("Mozilla/5.0 (SMART-TV; Linux; Tizen 6.0) AppleWebKit/537.36")).toBe(true);
    expect(isTvUserAgent("Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36")).toBe(true);
  });

  it("lässt Handy und Desktop in Ruhe", () => {
    const handyUa =
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36";
    const desktopUa =
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
    expect(isTvBrowser({ userAgent: handyUa, width: 390, finePointer: false })).toBe(false);
    expect(isTvBrowser({ userAgent: desktopUa, width: 1920, finePointer: true })).toBe(false);
    expect(isTvBrowser({ userAgent: desktopUa, width: TV_BREAKPOINT, finePointer: true })).toBe(false);
  });

  it("erkennt große Bildschirme ohne feinen Zeiger als TV", () => {
    const desktopUa =
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
    expect(isTvBrowser({ userAgent: desktopUa, width: 1920, finePointer: false })).toBe(true);
    expect(isTvBrowser({ userAgent: desktopUa, width: TV_BREAKPOINT - 1, finePointer: false })).toBe(false);
  });

  it("erkennt ein TV-Kennzeichen auch bei schmalem Fenster", () => {
    expect(
      isTvBrowser({ userAgent: "Mozilla/5.0 (Linux; Android 9; BRAVIA 4K GB ATV3)", width: 960, finePointer: true }),
    ).toBe(true);
  });
});

describe("Tasten der Fernbedienung", () => {
  it("ordnet Pfeil und Blättertasten dem Scrollen zu", () => {
    expect(tvScrollIntent("ArrowDown")).toBe("down");
    expect(tvScrollIntent("PageDown")).toBe("down");
    expect(tvScrollIntent("ArrowUp")).toBe("up");
    expect(tvScrollIntent("PageUp")).toBe("up");
    expect(tvScrollIntent("ArrowLeft")).toBeNull();
    expect(tvScrollIntent("Enter")).toBeNull();
  });

  it("scrollt mit Pfeil 60 % und mit Blättertaste volle Bildschirmhöhe", () => {
    expect(ARROW_STEP_RATIO).toBe(0.6);
    expect(tvScrollStep("ArrowDown", 1080)).toBe(648);
    expect(tvScrollStep("ArrowUp", 1080)).toBe(648);
    expect(tvScrollStep("PageDown", 1080)).toBe(1080);
    expect(tvScrollStep("PageUp", 1080)).toBe(1080);
    expect(tvScrollStep("ArrowDown", 0)).toBe(0);
  });

  it("bleibt an den Enden stehen und meldet keinen Weg", () => {
    expect(tvScrollTarget(0, 648, 3000, "down")).toEqual({ top: 648, moved: true });
    expect(tvScrollTarget(2500, 648, 3000, "down")).toEqual({ top: 3000, moved: true });
    expect(tvScrollTarget(3000, 648, 3000, "down")).toEqual({ top: 3000, moved: false });
    expect(tvScrollTarget(2999.5, 648, 3000, "down")).toEqual({ top: 2999.5, moved: false });
    expect(tvScrollTarget(200, 648, 3000, "up")).toEqual({ top: 0, moved: true });
    expect(tvScrollTarget(0, 648, 3000, "up")).toEqual({ top: 0, moved: false });
    expect(tvScrollTarget(10, 1080, 2000, "down")).toEqual({ top: 1090, moved: true });
    expect(tvScrollTarget(0, 1080, 0, "down")).toEqual({ top: 0, moved: false });
  });
});

describe("Fokus am Rand", () => {
  it("geht vor und zurück, ohne umzulaufen", () => {
    expect(pickFocusIndex(4, 0, "down")).toBe(1);
    expect(pickFocusIndex(4, 2, "down")).toBe(3);
    expect(pickFocusIndex(4, 3, "down")).toBe(-1);
    expect(pickFocusIndex(4, 0, "up")).toBe(-1);
    expect(pickFocusIndex(4, 3, "up")).toBe(2);
    expect(pickFocusIndex(0, -1, "down")).toBe(-1);
  });

  it("nimmt ohne Fokus das erste sichtbare Ziel unten und das letzte oben", () => {
    expect(pickFocusIndex(3, -1, "down")).toBe(0);
    expect(pickFocusIndex(3, -1, "up")).toBe(2);
  });

  it("lässt den Fokus nur im Bild", () => {
    // Nach unten scrollen: das Element wandert um delta nach oben.
    expect(staysInView({ top: 900, bottom: 1000, viewTop: 100, viewBottom: 1100, delta: 648 })).toBe(true);
    expect(staysInView({ top: 200, bottom: 300, viewTop: 100, viewBottom: 1100, delta: 648 })).toBe(false);
    // Nach oben scrollen: das Element wandert nach unten.
    expect(staysInView({ top: 150, bottom: 250, viewTop: 100, viewBottom: 1100, delta: -648 })).toBe(true);
    expect(staysInView({ top: 900, bottom: 1000, viewTop: 100, viewBottom: 1100, delta: -648 })).toBe(false);
  });
});
