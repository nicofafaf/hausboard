import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  BRETT_BUDGETS,
  BRETT_MAX_DPR,
  BRETT_PHONE_MAX_WIDTH,
  brettDarstellung,
  brettQualityStep,
  brettViewFrom,
  decideBrettProfile,
  nextBrettQualityStep,
} from "./brett-budget";

describe("brett-budget", () => {
  it("hält die Gate-M-Budgets ein", () => {
    expect(BRETT_BUDGETS.tv.maxDrawCalls).toBe(60);
    expect(BRETT_BUDGETS.tv.maxTriangles).toBe(140000);
    expect(BRETT_BUDGETS.tv.maxLoadBytes).toBe(10_000_000);
    expect(BRETT_BUDGETS.tv.maxTexturePx).toBe(256);
    expect(BRETT_BUDGETS.tv.targetFps).toBe(60);
    expect(BRETT_BUDGETS.tv.minFps).toBe(30);
    expect(BRETT_BUDGETS.phone.maxDrawCalls).toBe(60);
    expect(BRETT_BUDGETS.phone.maxTriangles).toBe(80000);
    expect(BRETT_BUDGETS.phone.minFps).toBe(30);
    expect(BRETT_BUDGETS.phone.maxTexturePx).toBe(256);
    expect(BRETT_MAX_DPR).toBe(1.5);
    expect(BRETT_PHONE_MAX_WIDTH).toBe(700);
  });

  it("entscheidet TV oder Handy einmal pro Sitzung", () => {
    expect(decideBrettProfile({ width: 1280 })).toBe("tv");
    expect(decideBrettProfile({ width: 390 })).toBe("phone");
    expect(decideBrettProfile({ width: 699 })).toBe("phone");
    expect(decideBrettProfile({ width: 700 })).toBe("phone");
    expect(decideBrettProfile({ width: 701 })).toBe("tv");
    expect(decideBrettProfile({ width: 1280, saveData: true })).toBe("phone");
    expect(decideBrettProfile({ width: 1280, deviceMemory: 2 })).toBe("phone");
    expect(decideBrettProfile({ width: 1280, deviceMemory: 8 })).toBe("tv");
  });

  it("lässt Schatten aus und spart dann Requisiten", () => {
    const first = brettQualityStep("tv", 0);
    const second = brettQualityStep("tv", 1);
    expect(first.shadows).toBe(false);
    expect(second.shadows).toBe(false);
    expect(second.propFactor).toBe(1);
    expect(brettQualityStep("tv", 2).propFactor).toBeLessThan(1);
    expect(brettQualityStep("tv", 3).shadows).toBe(false);
  });

  it("lässt Schatten am Handy aus", () => {
    const step = brettQualityStep("phone", 0);
    expect(step.shadows).toBe(false);
    expect(step.shadowMapSize).toBe(0);
  });

  it("spart bei Budgetbruch und bei weniger als 30 fps", () => {
    const over = { fps: 55, drawCalls: 160, triangles: 100000, budget: BRETT_BUDGETS.tv };
    expect(nextBrettQualityStep(0, over)).toBe(1);
    const slow = { fps: 24, drawCalls: 30, triangles: 50000, budget: BRETT_BUDGETS.tv };
    expect(nextBrettQualityStep(0, slow)).toBe(1);
    const fine = { fps: 50, drawCalls: 40, triangles: 50000, budget: BRETT_BUDGETS.tv };
    expect(nextBrettQualityStep(1, fine)).toBe(1);
    const unknown = { fps: 0, drawCalls: 40, triangles: 50000, budget: BRETT_BUDGETS.tv };
    expect(nextBrettQualityStep(1, unknown)).toBe(1);
    expect(nextBrettQualityStep(3, over)).toBe(3);
  });

  it("zeigt ohne WebGL die 2D-Silhouette und mit WebGL die Szene", () => {
    expect(brettDarstellung(null)).toBe("pruefen");
    expect(brettDarstellung(false)).toBe("2d");
    expect(brettDarstellung(true)).toBe("3d");
  });

  it("kennt den alten 250.000-Wert nicht mehr", () => {
    const quelle = readFileSync(new URL("./brett-budget.ts", import.meta.url), "utf8");
    expect(quelle).not.toContain("250000");
  });

  it("lässt das 2D-Brett Standard und schaltet 3D per Anfrage oder Konfiguration", () => {
    expect(brettViewFrom(undefined, undefined)).toBe("2d");
    expect(brettViewFrom(undefined, "1")).toBe("3d");
    expect(brettViewFrom(undefined, "true")).toBe("3d");
    expect(brettViewFrom("3d", undefined)).toBe("3d");
    expect(brettViewFrom("2d", "1")).toBe("2d");
    expect(brettViewFrom("irgendwas", "1")).toBe("2d");
  });
});
