import { describe, expect, it } from "vitest";
import {
  gerichteAusPack,
  radDrehung,
  radGewinner,
  sektorWinkel,
  zielDrehung,
  zufallsZiel,
} from "./kochrad";

describe("W5 Koch-Rad", () => {
  it("nimmt nur aufgedeckte Gerichte aus dem Wochenpack, ohne Dopplungen", () => {
    const gerichte = gerichteAusPack({
      revealedCount: 3,
      cards: [
        { id: "a", drawIndex: 0, recipe: { name: "Kartoffelsuppe" } },
        { id: "b", drawIndex: 1, recipe: { name: "Ofengemüse mit Feta" } },
        { id: "c", drawIndex: 2, recipe: { name: "Kartoffelsuppe" } },
        { id: "d", drawIndex: 3, recipe: { name: "Noch verdeckt" } },
      ],
    });
    expect(gerichte.map((g) => g.name)).toEqual(["Kartoffelsuppe", "Ofengemüse mit Feta"]);
    expect(gerichte.every((g) => g.kurz.length <= 11)).toBe(true);
    expect(gerichteAusPack(null)).toEqual([]);
  });

  it("rechnet Sektor und Zielwinkel im Uhrzeigersinn ab oben", () => {
    expect(sektorWinkel(0, 4)).toBe(0);
    expect(sektorWinkel(1, 4)).toBe(90);
    expect(zielDrehung(0, 4)).toBe(0);
    expect(zielDrehung(1, 4)).toBe(270);
    expect(zielDrehung(3, 4)).toBe(90);
  });

  it("landet nach der Drehung genau auf dem Ziel", () => {
    for (const anzahl of [2, 3, 4, 5, 6]) {
      for (let ziel = 0; ziel < anzahl; ziel += 1) {
        let aktuell = 0;
        for (let runde = 0; runde < 4; runde += 1) {
          const neu = radDrehung(aktuell, ziel, anzahl);
          expect(neu).toBeGreaterThanOrEqual(aktuell + 360);
          expect(radGewinner(neu, anzahl)).toBe(ziel);
          expect(((neu % 360) + 360) % 360).toBe(zielDrehung(ziel, anzahl));
          aktuell = neu;
        }
      }
    }
  });

  it("wählt ein Ziel, nie dasselbe zweimal hintereinander", () => {
    expect(zufallsZiel(3, 1, 0)).toBe(0);
    expect(zufallsZiel(3, 1, 0.5)).toBe(2);
    expect(zufallsZiel(3, 1, 0.99)).toBe(2);
    expect(zufallsZiel(1, 0, 0.7)).toBe(0);
    expect(zufallsZiel(0, null, 0.7)).toBe(0);
  });
});
