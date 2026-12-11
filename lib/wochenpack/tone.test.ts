import { describe, expect, it } from "vitest";
import { STAGE_ORDER } from "./stages";
import { STAGE_TONES } from "./tone";

describe("Stufentöne", () => {
  it("hat für jede Stufe einen kurzen Ton", () => {
    for (const stage of STAGE_ORDER) {
      expect(STAGE_TONES[stage].frequency).toBeGreaterThan(0);
      expect(STAGE_TONES[stage].durationMs).toBeLessThan(200);
    }
  });

  it("steigt mit der Stufe", () => {
    const frequencies = STAGE_ORDER.map((stage) => STAGE_TONES[stage].frequency);
    expect(frequencies).toEqual([...frequencies].sort((a, b) => a - b));
  });
});
