import { describe, expect, it } from "vitest";
import { GAME_IDS, GAMES } from "../games/types";
import { gameCards, gameCatalog, mainAction } from "./games";

describe("Spiele-Bereich", () => {
  it("zeigt den echten Katalog, ein Eintrag je Spiel", () => {
    const lines = gameCatalog();
    expect(lines).toHaveLength(GAME_IDS.length);
    expect(lines.map((line) => line.id)).toEqual(GAME_IDS);
    for (const line of lines) {
      expect(line.title).toBe(GAMES[line.id].title);
      expect(line.players).toBe(GAMES[line.id].players);
      expect(line.duration).toBe(GAMES[line.id].duration);
      expect(line.start.length).toBeGreaterThan(10);
    }
  });

  it("sagt, wie eine Runde startet", () => {
    const lines = gameCatalog();
    for (const line of lines) expect(line.start).toMatch(/TV|Code/);
    const familieparty = lines.find((line) => line.id === "familieparty");
    expect(familieparty?.start).toContain("Modus und Dauer");
  });

  it("führt FamilieParty, Spielewelt, Wo liegt was und Solo mit", () => {
    const cards = gameCards();
    expect(cards).toHaveLength(5);
    const hrefs = cards.map((card) => card.href);
    expect(hrefs).toEqual([
      "/bereich/spiele",
      "/familieparty",
      "/spiele/welt",
      "/wo-liegt-was",
      "/spiele/solo",
    ]);
    expect(cards.every((card) => card.unit.trim().length > 0)).toBe(true);
  });

  it("zählt nur, was im Code steht", () => {
    const cards = gameCards();
    expect(cards.find((card) => card.id === "katalog")?.value).toBe(String(GAME_IDS.length));
    expect(cards.find((card) => card.id === "welt")?.title).toBe("Spielewelt");
    expect(cards.find((card) => card.id === "welt")?.hint).toContain("2–8");
  });

  it("eröffnet die FamilieParty als echte Aktion", () => {
    const action = mainAction();
    expect(action.game).toBe("familieparty");
    expect(action.label).toBe("FamilieParty eröffnen");
    expect(action.hint.length).toBeGreaterThan(5);
  });
});
