import { describe, expect, it } from "vitest";
import {
  RESET_CONFIRM_WORD,
  RESET_SCOPES,
  formatResetCounts,
  isResetScopeId,
  resetConfirmationMatches,
} from "./scopes";

describe("Zurücksetzen", () => {
  it("kennt genau sechs Bereiche mit eindeutigen Kennungen", () => {
    expect(RESET_SCOPES).toHaveLength(6);
    expect(new Set(RESET_SCOPES.map((scope) => scope.id)).size).toBe(6);
    expect(RESET_SCOPES.map((scope) => scope.id)).toContain("all");
    expect(isResetScopeId("week")).toBe(true);
    expect(isResetScopeId("unbekannt")).toBe(false);
  });

  it("nimmt nur das ausgeschriebene Wort, auch mit Leerzeichen außen", () => {
    expect(resetConfirmationMatches(RESET_CONFIRM_WORD)).toBe(true);
    expect(resetConfirmationMatches(`  ${RESET_CONFIRM_WORD}  `)).toBe(true);
    expect(resetConfirmationMatches("zurücksetzen")).toBe(false);
    expect(resetConfirmationMatches("ZURUCKSETZEN")).toBe(false);
    expect(resetConfirmationMatches("")).toBe(false);
  });

  it("zeigt Zahlen mit passender Einzahl", () => {
    expect(
      formatResetCounts([
        { label: "Aufgaben", one: "Aufgabe", count: 1 },
        { label: "Karten", one: "Karte", count: 7 },
        { label: "Punkte", one: "Punkt", count: 0 },
      ]),
    ).toBe("1 Aufgabe · 7 Karten · 0 Punkte");
  });
});
