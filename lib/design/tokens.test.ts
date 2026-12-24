import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { designTokens, tokensToCss } from "../../app/design/tokens";

describe("Design-Tokens", () => {
  it("liefert die Farben der Design-Bibel plus Erfolg und Warnung", () => {
    expect(designTokens.colors).toMatchObject({
      bg: "#0b0d10",
      surface: "rgba(242, 239, 233, 0.045)",
      line: "rgba(242, 239, 233, 0.08)",
      brass: "#c9a227",
      light: "#f2efe9",
      muted: "#9aa3ad",
    });
    expect(designTokens.colors.success).toMatch(/^#[0-9a-f]{6}$/);
    expect(designTokens.colors.warning).toMatch(/^#[0-9a-f]{6}$/);
    expect(Object.keys(designTokens.colors)).toHaveLength(8);
  });

  it("hält die Typo-Stufen für TV und Handy ein", () => {
    expect(designTokens.typography.tv).toEqual({ title: 56, section: 44, content: 32, small: 28 });
    expect(designTokens.typography.mobile).toEqual({ title: 28, card: 18, body: 16, small: 14 });
  });

  it("nutzt nur die festgelegten Abstände und Radien", () => {
    expect(Object.values(designTokens.space)).toEqual([4, 8, 12, 16, 24, 32, 48]);
    expect(Object.values(designTokens.radii)).toEqual([8, 12, 16, 24]);
  });

  it("nutzt die sechs Bewegungsdauern und zwei ruhige Kurven", () => {
    expect(designTokens.motion.durations).toEqual({
      focus: 120,
      press: 90,
      card: 240,
      section: 380,
      stage: 380,
      number: 500,
    });
    expect(Object.keys(designTokens.motion.easing)).toEqual(["standard", "out"]);
  });

  it("hält die erzeugte CSS-Datei synchron zur TS-Quelle", () => {
    const css = fs.readFileSync(path.join(process.cwd(), "app/design/tokens.css"), "utf8");
    expect(css).toBe(tokensToCss());
    expect(css).toContain("--ds-color-brass: #c9a227;");
    expect(css).toContain("--ds-type-tv-title: 56px;");
    expect(css).toContain("--ds-dur-focus: 120ms;");
    expect(css).toContain("--ds-dur-stage: 380ms;");
    expect(css).toContain("--ds-ease-out: cubic-bezier(0.22, 1, 0.36, 1);");
  });
});
