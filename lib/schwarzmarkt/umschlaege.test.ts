import { describe, expect, it } from "vitest";
import {
  UMSCHLAEGE,
  UMSCHLAG_REIHENFOLGE,
  einsatzSchluck,
  kofferGewichte,
  mischeUmschlagDeck,
  zieheKoffer,
} from "./umschlaege";

describe("Koffer-Gewichte", () => {
  it("Basis ab Runde 2: GOLD 50, NIETE 30, SCHARF 20, Summe 100", () => {
    const g = kofferGewichte({ runde: 2, lebende: 5, lebenGesamt: 15, minLeben: 3 });
    expect(g).toEqual({ GOLD: 50, NIETE: 30, SCHARF: 20 });
  });

  it("Runde 1 dämpft SCHARF auf 11, NIETE nimmt den Rest", () => {
    const g = kofferGewichte({ runde: 1, lebende: 3, lebenGesamt: 9, minLeben: 3 });
    expect(g).toEqual({ GOLD: 50, NIETE: 39, SCHARF: 11 });
  });

  it("schützt Spieler mit einem Leben: SCHARF 8 statt 20", () => {
    const g = kofferGewichte({ runde: 4, lebende: 4, lebenGesamt: 10, minLeben: 1 });
    expect(g.SCHARF).toBe(8);
    expect(g.GOLD).toBe(50);
    expect(g.GOLD + g.NIETE + g.SCHARF).toBe(100);
  });

  it("dünne Lebensdecke senkt SCHARF weiter, nie unter 5", () => {
    const g = kofferGewichte({ runde: 1, lebende: 6, lebenGesamt: 6, minLeben: 1 });
    // 20 * 0.55 * 0.4 * 0.7 = 3.08 → Mindestwert 5
    expect(g.SCHARF).toBe(5);
    expect(g.NIETE).toBe(45);
    const normal = kofferGewichte({ runde: 5, lebende: 6, lebenGesamt: 9, minLeben: 1 });
    // 20 * 0.4 * 0.7 = 5.6 → 6
    expect(normal.SCHARF).toBe(6);
    expect(normal.GOLD + normal.NIETE + normal.SCHARF).toBe(100);
  });

  it("zieheKoffer trifft die Grenzen exakt", () => {
    const g = { GOLD: 50, NIETE: 30, SCHARF: 20 };
    expect(zieheKoffer(g, () => 0)).toBe("GOLD");
    expect(zieheKoffer(g, () => 0.4999)).toBe("GOLD");
    expect(zieheKoffer(g, () => 0.5)).toBe("NIETE");
    expect(zieheKoffer(g, () => 0.7999)).toBe("NIETE");
    expect(zieheKoffer(g, () => 0.8)).toBe("SCHARF");
    expect(zieheKoffer(g, () => 0.9999)).toBe("SCHARF");
  });
});

describe("Schwarze Umschläge", () => {
  it("acht Karten, jede genau einmal im Deck", () => {
    expect(UMSCHLAG_REIHENFOLGE).toHaveLength(8);
    expect(new Set(UMSCHLAG_REIHENFOLGE).size).toBe(8);
    for (const id of UMSCHLAG_REIHENFOLGE) {
      expect(UMSCHLAEGE[id].id).toBe(id);
      expect(UMSCHLAEGE[id].titel.length).toBeGreaterThan(3);
      expect(UMSCHLAEGE[id].text.length).toBeGreaterThan(10);
    }
    const deck = mischeUmschlagDeck(() => 0.42);
    expect([...deck].sort()).toEqual([...UMSCHLAG_REIHENFOLGE].sort());
  });

  it("Schlucke je falscher Seitenwette: 1 bis 2", () => {
    expect(einsatzSchluck(5_000)).toBe(1);
    expect(einsatzSchluck(15_000)).toBe(2);
    expect(einsatzSchluck(30_000)).toBe(2);
  });
});
