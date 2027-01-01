import { describe, expect, it } from "vitest";
import { serieLabel, serieTage } from "./serie";

describe("W4 Serie", () => {
  it("zählt aufeinanderfolgende Tage bis heute", () => {
    expect(serieTage(["2026-12-20", "2026-12-21", "2026-12-22"], "2026-12-22")).toBe(3);
  });

  it("hält die Serie über gestern, wenn heute noch nichts erledigt ist", () => {
    expect(serieTage(["2026-12-20", "2026-12-21"], "2026-12-22")).toBe(2);
  });

  it("bricht an einem fehlenden Tag ab", () => {
    expect(serieTage(["2026-12-19", "2026-12-21", "2026-12-22"], "2026-12-22")).toBe(2);
    expect(serieTage(["2026-12-18"], "2026-12-22")).toBe(0);
    expect(serieTage([], "2026-12-22")).toBe(0);
  });

  it("zählt doppelte Tage einmal und formt ein ruhiges Label", () => {
    expect(serieTage(["2026-12-22", "2026-12-22"], "2026-12-22")).toBe(1);
    expect(serieLabel(0)).toBe("");
    expect(serieLabel(1)).toBe("Serie: 1 Tag");
    expect(serieLabel(4)).toBe("Serie: 4 Tage");
  });
});
