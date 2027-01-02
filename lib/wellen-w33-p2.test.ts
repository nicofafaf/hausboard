import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { W9P2_TEIL_BUDGETS_MS, W9P2_TEILE, W9P2_TEIL_LABEL, w9p2TeilBudgetMs } from "../scripts/lib/skript-limit.mjs";

describe("W33 P2: w9-p2 in drei Teile mit eigenem Budget", () => {
  it("hat genau Update-Banner, Offline und Reconnect", () => {
    expect(W9P2_TEILE).toEqual(["update", "offline", "reconnect"]);
    expect(W9P2_TEIL_LABEL).toMatchObject({ update: "Update-Banner", offline: "Offline", reconnect: "Reconnect" });
    expect(W9P2_TEIL_BUDGETS_MS).toMatchObject({ update: 120000, offline: 180000, reconnect: 60000 });
  });
  it("nutzt je Teil das eigene Standardbudget und uebernimmt HAUSBOARD_W9P2_BUDGET_MS", () => {
    expect(w9p2TeilBudgetMs("update", undefined)).toBe(120000);
    expect(w9p2TeilBudgetMs("offline", undefined)).toBe(180000);
    expect(w9p2TeilBudgetMs("reconnect", undefined)).toBe(60000);
    expect(w9p2TeilBudgetMs("update", "2500")).toBe(2500);
    expect(w9p2TeilBudgetMs("offline", "abc")).toBe(180000);
  });
});
