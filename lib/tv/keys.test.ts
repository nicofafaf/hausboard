import { describe, expect, it } from "vitest";
import { nextFocusIndex, pageScrollDelta, tvKeyAction } from "./keys";

describe("TV-Tasten: Pfeile und Fokus", () => {
  it("bewegt den Fokus mit den Pfeiltasten vor und zurück", () => {
    expect(tvKeyAction("ArrowRight")).toBe("next");
    expect(tvKeyAction("ArrowDown")).toBe("next");
    expect(tvKeyAction("ArrowLeft")).toBe("prev");
    expect(tvKeyAction("ArrowUp")).toBe("prev");
  });

  it("lässt Karussells und eigene Steuerkreuze in Ruhe", () => {
    expect(tvKeyAction("ArrowRight", { inCarousel: true })).toBe("none");
    expect(tvKeyAction("ArrowDown", { inCarousel: true })).toBe("none");
    expect(tvKeyAction("ArrowDown", { ownKeys: true })).toBe("none");
    expect(tvKeyAction("ArrowLeft", { ownKeys: true })).toBe("none");
    // Scrollen bleibt auch auf eigenen Seiten erlaubt.
    expect(tvKeyAction("PageDown", { ownKeys: true })).toBe("pageDown");
    expect(tvKeyAction("PageUp", { ownKeys: true })).toBe("pageUp");
  });

  it("scrollt mit PageDown/PageUp und führt mit Zurück zurück", () => {
    expect(tvKeyAction("PageDown")).toBe("pageDown");
    expect(tvKeyAction("PageUp")).toBe("pageUp");
    expect(tvKeyAction("Escape")).toBe("back");
    expect(tvKeyAction("Backspace")).toBe("back");
    expect(tvKeyAction("Escape", { ownKeys: true })).toBe("none");
    expect(tvKeyAction("Enter")).toBe("none");
    expect(tvKeyAction("x")).toBe("none");
  });

  it("lässt Eingabefelder ihre Tasten behalten", () => {
    expect(tvKeyAction("ArrowDown", { inField: true })).toBe("none");
    expect(tvKeyAction("PageDown", { inField: true })).toBe("none");
    expect(tvKeyAction("Escape", { inField: true })).toBe("none");
  });

  it("läuft beim Fokuswechsel an den Enden um", () => {
    expect(nextFocusIndex(0, 3, true)).toBe(1);
    expect(nextFocusIndex(2, 3, true)).toBe(0);
    expect(nextFocusIndex(0, 3, false)).toBe(2);
    expect(nextFocusIndex(-1, 3, true)).toBe(0);
    expect(nextFocusIndex(-1, 3, false)).toBe(2);
    expect(nextFocusIndex(0, 0, true)).toBe(-1);
  });

  it("rechnet den Scrollschritt aus der Bildschirmhöhe", () => {
    expect(pageScrollDelta(1000, true)).toBe(800);
    expect(pageScrollDelta(1000, false)).toBe(-800);
    expect(pageScrollDelta(0, true)).toBe(576);
  });
});
