import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { SKRIPT_ZEITLIMIT_STANDARD_MS, W9P2_BUDGET_STANDARD_MS, zeitlimitMs, zeitlimitText } from "../scripts/lib/skript-limit.mjs";

describe("W32 P2: Gesamtzeit je Skript begrenzen", () => {
  it("nutzt 6 min als Standard und uebernimmt gueltige Umgebungswerte", () => {
    expect(SKRIPT_ZEITLIMIT_STANDARD_MS).toBe(360000);
    expect(zeitlimitMs(undefined)).toBe(360000);
    expect(zeitlimitMs("")).toBe(360000);
    expect(zeitlimitMs("abc")).toBe(360000);
    expect(zeitlimitMs("500")).toBe(360000);
    expect(zeitlimitMs("120000")).toBe(120000);
    expect(zeitlimitMs("90000", W9P2_BUDGET_STANDARD_MS)).toBe(90000);
    expect(W9P2_BUDGET_STANDARD_MS).toBe(240000);
  });
  it("schreibt das Limit lesbar", () => {
    expect(zeitlimitText(360000)).toBe("6 min");
    expect(zeitlimitText(120000)).toBe("2 min");
    expect(zeitlimitText(90000)).toBe("90 s");
  });
});
