import { describe, expect, it } from "vitest";
import { WELT_COLORS } from "./engine";

describe("Spielewelt-Farben", () => {
  it("nutzt nur Messing- und Warmtöne, kein Neon und kein Blau", () => {
    const erlaubt = ["#c9a227", "#f2efe9", "#9aa3ad", "#d8c9a3"];
    expect(WELT_COLORS.map((c) => c.hex)).toEqual(erlaubt);
    expect(WELT_COLORS.map((c) => c.name).join(" ")).not.toMatch(/cyan|magenta|limette|neon/i);
    expect(new Set(WELT_COLORS.map((c) => c.id)).size).toBe(WELT_COLORS.length);
  });
});
