import { describe, expect, it } from "vitest";
import { prefersStrip, resolveHaus3dMode } from "./mode";

describe("Haus 3D: Ersatz-Streifen und gemerkte Wahl", () => {
  it("wählt bei kleiner Fläche oder ohne WebGL den Streifen", () => {
    expect(
      prefersStrip({ width: 390, webgl: true, cores: 8, memory: 8, renderer: "GPU" }),
    ).toBe(true);
    expect(
      prefersStrip({ width: 1280, webgl: false, cores: 8, memory: 8, renderer: null }),
    ).toBe(true);
    expect(
      prefersStrip({ width: 1280, webgl: true, cores: 2, memory: 8, renderer: "GPU" }),
    ).toBe(true);
    expect(
      prefersStrip({ width: 1280, webgl: true, cores: 8, memory: 2, renderer: "GPU" }),
    ).toBe(true);
  });

  it("lässt auf großer Fläche mit Grafik das 3D-Modell stehen", () => {
    expect(
      prefersStrip({ width: 1280, webgl: true, cores: 4, memory: 16, renderer: "ANGLE SwiftShader" }),
    ).toBe(false);
    expect(
      prefersStrip({ width: 1920, webgl: true, cores: 8, memory: 8, renderer: "GPU" }),
    ).toBe(false);
    expect(
      prefersStrip({ width: 1280, height: 720, webgl: true, cores: 8, memory: 8, renderer: "GPU" }),
    ).toBe(true);
  });

  it("beachtet die gemerkte Wahl vor der Erkennung", () => {
    expect(resolveHaus3dMode("strip", false)).toBe("strip");
    expect(resolveHaus3dMode("3d", true)).toBe("3d");
    expect(resolveHaus3dMode(null, true)).toBe("strip");
    expect(resolveHaus3dMode("quatsch", false)).toBe("3d");
  });
});
