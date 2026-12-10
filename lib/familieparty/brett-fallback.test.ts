import { describe, expect, it } from "vitest";
import { BRETT_BUDGETS, brettDarstellung, decideBrettProfile } from "./brett-budget";
import { planBrett, planForQualityStep } from "./brett-layout";

describe("FamilieParty – Brett-Fallback", () => {
  it("bleibt ohne WebGL bei der 2D-Silhouette", () => {
    expect(brettDarstellung(null)).toBe("pruefen");
    expect(brettDarstellung(false)).toBe("2d");
    expect(brettDarstellung(true)).toBe("3d");
  });

  it("nimmt bei 700 px das Handy-Profil", () => {
    expect(decideBrettProfile({ width: 700 })).toBe("phone");
    expect(decideBrettProfile({ width: 701 })).toBe("tv");
  });

  it("bleibt im Handy-Budget und spart auf Stufe 3 weiter", () => {
    const plan = planBrett("phone");
    expect(plan.triangles).toBeLessThanOrEqual(BRETT_BUDGETS.phone.maxTriangles);
    expect(plan.drawCalls).toBeLessThanOrEqual(BRETT_BUDGETS.phone.maxDrawCalls);
    expect(planForQualityStep(plan, 3).triangles).toBeLessThanOrEqual(plan.triangles);
  });
});
