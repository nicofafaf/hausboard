import { describe, expect, it } from "vitest";
import {
  FAMILY_MINIGAME_ACTIVE_IDS,
  FAMILY_MINIGAME_IDS,
} from "./minigames/framework";
import {
  MAP_MINIGAME_ID,
  cardsForPool,
  commitMinigameChoice,
  createMinigameBag,
  defaultMinigamePoolIds,
  drawMinigameOffer,
  minigameBagSize,
  minigameCard,
  minigameCategory,
} from "./minigame-pool";

const all = defaultMinigamePoolIds();

describe("FamilieParty – Minispiel-Rotation", () => {
  it("enthält alle 68 Spiele plus das Karten-Minispiel", () => {
    expect(FAMILY_MINIGAME_IDS).toHaveLength(73) // Runde BD: fünf neue Spiele;
    expect(all).toHaveLength(74) // Runde BD: fünf neue Spiele;
    expect(new Set(all).size).toBe(74) // Runde BD: fünf neue Spiele;
    expect(all).toContain(MAP_MINIGAME_ID);
    for (const id of FAMILY_MINIGAME_ACTIVE_IDS) expect(all).toContain(id);
    expect(cardsForPool()).toHaveLength(74) // Runde BD: fünf neue Spiele;
  });

  it("teilt Karten in Kategorien und markiert das Karten-Minispiel", () => {
    expect(minigameCard("hafenlauf").category).toBe("race");
    expect(minigameCard("blitzreaktion").category).toBe("survival");
    expect(minigameCard("schaetzen").category).toBe("estimate");
    expect(minigameCard("merkfolge").category).toBe("memory");
    expect(minigameCard("schleusenwaerter").category).toBe("time");
    expect(minigameCard(MAP_MINIGAME_ID)).toMatchObject({
      category: "map",
      isMap: true,
      teamCapable: false,
    });
    expect(minigameCategory("blitzduell")).toBe("time");
  });

  it("zieht drei Karten mit möglichst verschiedenen Kategorien", () => {
    const bag = createMinigameBag(all, () => 0.2);
    const offer = drawMinigameOffer(bag, () => 0.3);
    expect(offer.cards).toHaveLength(3);
    expect(new Set(offer.cards.map((card) => card.id)).size).toBe(3);
    expect(new Set(offer.cards.map((card) => card.category)).size).toBe(3);
    expect(minigameBagSize(offer.bag)).toBe(74) // Runde BD: fünf neue Spiele;
  });

  it("vermeidet die zuletzt gespielte Kategorie, wenn es Alternativen gibt", () => {
    let bag = createMinigameBag(all, () => 0.1);
    const first = drawMinigameOffer(bag, () => 0.1);
    bag = commitMinigameChoice(first.bag, first.cards[0].id);
    expect(bag.lastCategory).toBe(first.cards[0].category);
    const next = drawMinigameOffer(bag, () => 0.9);
    expect(next.cards.every((card) => card.category !== bag.lastCategory)).toBe(true);
  });

  it("entfernt die gewählte Karte und nimmt sie erst nach Leerung wieder auf", () => {
    let bag = createMinigameBag(all, () => 0);
    const offer = drawMinigameOffer(bag, () => 0);
    const chosen = offer.cards.find((card) => !card.isMap)!;
    bag = commitMinigameChoice(offer.bag, chosen.id);
    expect(bag.remaining).not.toContain(chosen.id);
    expect(bag.used).toContain(chosen.id);
    expect(bag.lastCategory).toBe(chosen.category);
  });

  it("bietet das Karten-Minispiel höchstens einmal an", () => {
    let bag = createMinigameBag([MAP_MINIGAME_ID, "schleusenwaerter", "hafenlauf"], () => 0);
    const offer = drawMinigameOffer(bag, () => 0, { count: 3 });
    expect(offer.cards.map((card) => card.id)).toContain(MAP_MINIGAME_ID);
    expect(offer.bag.mapUsed).toBe(true);

    if (!offer.cards.some((card) => card.id === MAP_MINIGAME_ID)) {
      // Der Beutel darf die Karte nur anbieten, wenn sie noch nicht benutzt ist.
      expect(offer.bag.remaining).not.toContain(MAP_MINIGAME_ID);
    }
    bag = commitMinigameChoice(offer.bag, "schleusenwaerter");
    const next = drawMinigameOffer(bag, () => 0, { count: 3 });
    expect(next.cards.map((card) => card.id)).not.toContain(MAP_MINIGAME_ID);
  });

  it("filtert Duelle auf 1v1-fähige Spiele und nie auf die Karte", () => {
    const bag = createMinigameBag(all, () => 0.5);
    const offer = drawMinigameOffer(bag, () => 0.5, { mode: "duel", playerCount: 2 });
    expect(offer.cards.length).toBeGreaterThan(0);
    expect(offer.cards.every((card) => card.duelCapable)).toBe(true);
    expect(offer.cards.every((card) => !card.isMap)).toBe(true);
  });

  it("liefert für Teamspiele nur bei vier Spielern Karten", () => {
    const bag = createMinigameBag(all, () => 0);
    expect(drawMinigameOffer(bag, () => 0, { mode: "team", playerCount: 3 }).cards).toEqual([]);
    const team = drawMinigameOffer(bag, () => 0, { mode: "team", playerCount: 4 });
    expect(team.cards.length).toBeGreaterThan(0);
    expect(team.cards.every((card) => card.teamCapable)).toBe(true);
  });
});
