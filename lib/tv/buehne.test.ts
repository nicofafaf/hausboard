import { describe, expect, it } from "vitest";
import {
  TV_STAGES,
  TV_STAGE_TTL_MS,
  isTvCounts,
  isTvStage,
  tvStageForPath,
  tvStageFresh,
  tvStagePath,
  tvStageState,
} from "./buehne";

const NOW = Date.UTC(2026, 11, 12, 18, 0, 0);

describe("TV-Bühne", () => {
  it("kennt genau die fünfzehn Zustände der Bühne", () => {
    expect(TV_STAGES).toEqual([
      "uebersicht",
      "heute",
      "essen",
      "haushalt",
      "haus3d",
      "spiele",
      "pause",
      "haus",
      "muell",
      "zug",
      "kisten",
      "chronik",
      "budget",
      "tvmuell",
      "tvsonntag",
    ]);
    for (const stage of TV_STAGES) expect(isTvStage(stage)).toBe(true);
    expect(isTvStage("film")).toBe(false);
    expect(isTvStage(null)).toBe(false);
  });

  it("führt jeden Bereich zu seiner TV-Seite und wieder zurück", () => {
    expect(tvStagePath("heute")).toBe("/tv/buehne");
    expect(tvStagePath("haus3d")).toBe("/tv/buehne");
    expect(tvStagePath("uebersicht")).toBe("/tv/uebersicht");
    expect(tvStagePath("zug")).toBe("/tv/zug");
    expect(tvStagePath("kisten")).toBe("/tv/kisten");
    expect(tvStagePath("chronik")).toBe("/tv/chronik");
    expect(tvStagePath("budget")).toBe("/tv/budget");
    expect(tvStagePath("tvmuell")).toBe("/tv/muell");
    expect(tvStagePath("tvsonntag")).toBe("/tv/sonntag");
    expect(tvStageForPath("/tv/chronik")).toBe("chronik");
    expect(tvStageForPath("/tv/muell")).toBe("tvmuell");
    expect(tvStageForPath("/tv/sonntag")).toBe("tvsonntag");
    expect(tvStageForPath("/tv/buehne")).toBeNull();
  });

  it("verfällt nach 30 Minuten", () => {
    expect(tvStageFresh(new Date(NOW - TV_STAGE_TTL_MS + 1000), NOW)).toBe(true);
    expect(tvStageFresh(new Date(NOW - TV_STAGE_TTL_MS), NOW)).toBe(false);
    expect(tvStageFresh(NOW - 60_000, NOW)).toBe(true);
  });

  it("zeigt ohne Zeile Heute", () => {
    expect(tvStageState(null, NOW)).toEqual({ stage: "heute", updatedAt: 0, fresh: false, counts: null });
  });

  it("gibt einen frischen Zustand unverändert zurück", () => {
    const state = tvStageState({ stage: "spiele", updatedAt: new Date(NOW - 5000) }, NOW);
    expect(state.stage).toBe("spiele");
    expect(state.fresh).toBe(true);
    expect(state.updatedAt).toBe(NOW - 5000);
    expect(state.counts).toBeNull();
  });

  it("nimmt die mitgesendete Zählung mit", () => {
    const state = tvStageState(
      { stage: "haushalt", updatedAt: new Date(NOW), openCount: 5, mustCount: 2 },
      NOW,
    );
    expect(state.counts).toEqual({ open: 5, mustToday: 2 });
  });

  it("prüft die Zählung aus dem Handy", () => {
    expect(isTvCounts({ open: 4, mustToday: 2 })).toBe(true);
    expect(isTvCounts({ open: 0, mustToday: 0 })).toBe(true);
    expect(isTvCounts({ open: -1, mustToday: 2 })).toBe(false);
    expect(isTvCounts({ open: 4 })).toBe(false);
    expect(isTvCounts({ open: "4", mustToday: 2 })).toBe(false);
    expect(isTvCounts(null)).toBe(false);
  });

  it("fällt nach 30 Minuten auf Heute zurück", () => {
    const state = tvStageState({ stage: "pause", updatedAt: new Date(NOW - TV_STAGE_TTL_MS - 1) }, NOW);
    expect(state.stage).toBe("heute");
    expect(state.fresh).toBe(false);
  });

  it("ignoriert einen unbekannten Zustand", () => {
    expect(tvStageState({ stage: "film", updatedAt: new Date(NOW) }, NOW).stage).toBe("heute");
  });
});
