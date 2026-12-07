import { describe, expect, it } from "vitest";
import { GAME_IDS, GAMES } from "../games/types";
import { SPIELABEND_DISCIPLINES } from "../games/spielabend/logic";
import { CARD_TABLES, eveningAction, gameCards, gameCatalog } from "./games";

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
    for (const line of lines) expect(line.start).toMatch(/TV|Code|Abend/);
    const abend = lines.find((line) => line.id === "spielabend");
    expect(abend?.start).toContain(String(SPIELABEND_DISCIPLINES.length));
  });

  it("führt Partymodus und Karten wieder erreichbar mit", () => {
    const cards = gameCards();
    expect(cards).toHaveLength(8);
    const hrefs = cards.map((card) => card.href);
    expect(hrefs).toContain("/party");
    expect(hrefs).toContain("/karten");
    expect(hrefs).toContain("/spiele/welt");
    expect(hrefs).toContain("/spiele/hausrallye");
    expect(hrefs).toContain("/familieparty");
    expect(hrefs.every((href) => href.startsWith("/"))).toBe(true);
    expect(cards.every((card) => card.unit.trim().length > 0)).toBe(true);
  });

  it("zählt nur, was im Code steht", () => {
    const cards = gameCards();
    expect(cards.find((card) => card.id === "katalog")?.value).toBe(String(GAME_IDS.length));
    expect(cards.find((card) => card.id === "spielabend")?.value).toBe(
      String(SPIELABEND_DISCIPLINES.length),
    );
    expect(cards.find((card) => card.id === "karten")?.value).toBe(String(CARD_TABLES.length));
    expect(cards.find((card) => card.id === "welt")?.title).toBe("Spielewelt");
    expect(cards.find((card) => card.id === "welt")?.hint).toContain("2–8");
    expect(CARD_TABLES.map((table) => table.label)).toEqual(["Schwimmen", "Poker"]);
  });

  it("eröffnet den Spielabend als echte Aktion", () => {
    const action = eveningAction();
    expect(action.game).toBe("spielabend");
    expect(action.label).toBe("Spielabend eröffnen");
    expect(action.hint.length).toBeGreaterThan(5);
  });
});
