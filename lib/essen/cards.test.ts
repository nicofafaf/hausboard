import { describe, expect, it } from "vitest";
import { budgetCardState, rueckblickState, wochenpackState } from "./cards";

describe("Essen-Karten", () => {
  it("zeigt das Wochenpack in einer Zeile", () => {
    expect(
      wochenpackState({ active: false, locked: false, weekFull: false, revealedCount: 0, boxLabel: null }),
    ).toBe("Noch nichts gewählt · 7 Züge offen");
    expect(
      wochenpackState({ active: true, locked: false, weekFull: false, revealedCount: 4, boxLabel: "Alltagskiste" }),
    ).toBe("4 von 7 Tagen belegt · Alltagskiste");
    expect(
      wochenpackState({ active: true, locked: false, weekFull: true, revealedCount: 7, boxLabel: "Alltagskiste" }),
    ).toBe("Woche voll · Alltagskiste");
    expect(
      wochenpackState({ active: true, locked: true, weekFull: true, revealedCount: 7, boxLabel: "Alltagskiste" }),
    ).toBe("Woche festgelegt · Alltagskiste");
  });

  it("zeigt Budget mit oder ohne gesetztes Budget", () => {
    expect(budgetCardState({ spentLabel: "0,00 €", savedLabel: "0,00 €", hasBudget: false })).toBe(
      "0,00 € ausgegeben · Budget offen",
    );
    expect(budgetCardState({ spentLabel: "12,50 €", savedLabel: "37,50 €", hasBudget: true })).toBe(
      "12,50 € ausgegeben · 37,50 € gespart",
    );
  });

  it("nennt im Rückblick die führende Person", () => {
    expect(rueckblickState([])).toBe("Noch keine Punkte · Wochenbonus offen");
    expect(
      rueckblickState([
        { name: "Nico", points: 13 },
        { name: "Selina", points: 4 },
      ]),
    ).toBe("Nico vorn · 13 Punkte");
  });
});
