import { describe, expect, it } from "vitest";
import { brettTiles } from "./brettTiles";

describe("Spiele-Kacheln", () => {
  it("gibt jeder Kachel Name, Zustand und genau eine Aktion", () => {
    const tiles = brettTiles({ running: null, minigameCount: 5 });
    expect(tiles.map((tile) => tile.name)).toEqual([
      "FamilieParty",
      "Übungsrunde",
      "Sofortspiel",
      "Wo liegt was?",
    ]);
    for (const tile of tiles) {
      expect(tile.state.length).toBeGreaterThan(0);
      expect(tile.action.length).toBeGreaterThan(0);
    }
    expect(tiles[0]).toMatchObject({
      state: "Bereit · 2 bis 4 Spieler · 15 bis 120 Minuten",
      action: "Partie starten",
      href: "/familieparty#fp-start",
    });
    expect(tiles[1].href).toBeUndefined();
  });

  it("führt bei laufender Runde direkt zurück in den Raum", () => {
    const [partie] = brettTiles({
      running: { code: "4821", round: 3, phase: "playing" },
      minigameCount: 5,
    });
    expect(partie.state).toBe("Runde 3 · Code 4821");
    expect(partie.action).toBe("Weiter spielen");
    expect(partie.href).toBe("/spiele/familieparty/4821");
  });
});
