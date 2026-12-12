import { describe, expect, it } from "vitest";
import {
  PACK_SESSION_TTL_MS,
  packSessionCards,
  packSessionFresh,
  packSessionPatch,
  packSessionPhase,
  packSessionToState,
  type PackSessionRow,
} from "./session";

const NOW = Date.UTC(2026, 11, 12, 16, 0, 0);

function row(overrides: Partial<PackSessionRow> = {}): PackSessionRow {
  return {
    code: "1234",
    tier: "gold",
    serial: "GLD-2026-KW50",
    progress: 0.5,
    notches: 3,
    phase: "riss",
    cards: [],
    createdAt: new Date(NOW - 60_000),
    updatedAt: new Date(NOW - 30_000),
    ...overrides,
  };
}

describe("Pack-Sitzung", () => {
  it("gilt 30 Minuten nach der letzten Änderung", () => {
    expect(packSessionFresh(NOW - PACK_SESSION_TTL_MS + 1_000, NOW)).toBe(true);
    expect(packSessionFresh(NOW - PACK_SESSION_TTL_MS - 1_000, NOW)).toBe(false);
    expect(packSessionFresh(new Date(NOW - 29 * 60 * 1000), NOW)).toBe(true);
  });

  it("kennt nur zu, riss und offen", () => {
    expect(packSessionPhase("offen")).toBe("offen");
    expect(packSessionPhase("riss")).toBe("riss");
    expect(packSessionPhase("quatsch")).toBe("zu");
    expect(packSessionPhase(undefined)).toBe("zu");
  });

  it("nimmt höchstens sieben brauchbare Karten an", () => {
    const cards = Array.from({ length: 9 }, (_, index) => ({
      recipeId: `r-${index}`,
      name: `Gericht ${index}`,
      stage: "alltag",
      tier: "bronze",
      isNew: index % 2 === 0,
      duplicate: index % 2 === 1,
    }));
    const kept = packSessionCards([...cards, { name: 42 }, null]);
    expect(kept).toHaveLength(7);
    expect(kept[0]).toMatchObject({ recipeId: "r-0", isNew: true, duplicate: false });
    expect(kept[1]).toMatchObject({ isNew: false, duplicate: true });
    expect(packSessionCards("kaputt")).toEqual([]);
  });

  it("hält Fortschritt und Kerben in ihren Grenzen", () => {
    const next = packSessionPatch(row(), { progress: 4, notches: 99 });
    expect(next.progress).toBe(1);
    expect(next.notches).toBe(7);
    const back = packSessionPatch(row(), { progress: -2, notches: -3 });
    expect(back.progress).toBe(0);
    expect(back.notches).toBe(0);
  });

  it("lässt fehlende Felder beim alten Stand", () => {
    const next = packSessionPatch(row(), { phase: "offen" });
    expect(next).toMatchObject({ phase: "offen", progress: 0.5, notches: 3 });
  });

  it("liest einen Datensatz als Stand für Handy und TV", () => {
    const state = packSessionToState(
      row({
        cards: [{ recipeId: "r-1", name: "Suppe", stage: "alltag", tier: "silber", isNew: true }],
      }),
    );
    expect(state).toMatchObject({
      code: "1234",
      tier: "gold",
      serial: "GLD-2026-KW50",
      phase: "riss",
      progress: 0.5,
      notches: 3,
    });
    expect(state.cards[0]).toMatchObject({ name: "Suppe", tier: "silber", duplicate: false });
    expect(state.updatedAt).toBe(NOW - 30_000);
  });
});
