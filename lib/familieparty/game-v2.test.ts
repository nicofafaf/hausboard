import { describe, expect, it } from "vitest";
import {
  chooseFamilyJunction,
  chooseFamilyMinigame,
  closeFamilyShop,
  createFamilyGame,
  familyPhonePlayerId,
  finishFamilyMinigame,
  recordFamilyHeat,
  rollFamilyTurn,
  buyFamilyShopItem,
  type FamilyGameState,
} from "./game-v2";

const SEEDS = [
  { id: "p:anna", name: "Anna" },
  { id: "p:ben", name: "Ben" },
];

function die(value: number): () => number {
  return () => (value - 1) / 6;
}

function roll(state: FamilyGameState, value: number): FamilyGameState {
  return rollFamilyTurn(state, die(value));
}

describe("FamilieParty – Partiezustand", () => {
  it("startet mit zwei Figuren, zehn Talern und offenem Wurf", () => {
    const game = createFamilyGame(SEEDS, { totalRounds: 10 }, () => 0.2);
    expect(game.stage).toBe("turn");
    expect(game.board.players).toHaveLength(2);
    expect(game.board.players.every((player) => player.coins === 10)).toBe(true);
    expect(game.board.goal).toBe("local-schleuse-horkheim");
    expect(familyPhonePlayerId(game)).toBe("p:anna");
  });

  it("gibt nach dem Wurf den Zug weiter und sammelt den Museumsschlüssel", () => {
    let game = createFamilyGame(SEEDS, { totalRounds: 10 }, () => 0.2);
    game = roll(game, 1);
    expect(game.board.players[0].position).toBe("local-museum");
    expect(game.board.players[0].keys.haus).toBe(1);
    expect(game.stage).toBe("turn");
    expect(familyPhonePlayerId(game)).toBe("p:ben");
  });

  it("hält an der Gabelung an und nimmt den Hauptweg als Wahl", () => {
    let game = createFamilyGame(SEEDS, { totalRounds: 10 }, () => 0.2);
    game = roll(game, 4);
    expect(game.stage).toBe("junction");
    expect(game.board.pending?.nodeId).toBe("local-stadtpark");
    expect(game.board.players[0].coins).toBe(10);
    game = chooseFamilyJunction(game, "local-ballei", () => 0);
    expect(game.board.players[0].position).toBe("local-stadtpark");
    expect(game.board.routeChoices["p:anna"]).toBe("local-ballei");
    expect(game.stage).toBe("turn");
  });

  it("nimmt den Shortcut für zwei Taler und nur als Wahl", () => {
    let game = createFamilyGame(SEEDS, { totalRounds: 10 }, () => 0.2);
    game = roll(game, 4);
    game = chooseFamilyJunction(game, "local-scheuerberg", () => 0);
    expect(game.board.players[0].coins).toBe(8);
    expect(game.board.paidShortcuts["p:anna"]).toBe("local-scheuerberg");
    expect(game.board.routeChoices["p:anna"]).toBe("local-scheuerberg");
  });

  it("öffnet auf dem Shopfeld drei Karten und verkauft höchstens einen Gegenstand", () => {
    let game = createFamilyGame(SEEDS, { totalRounds: 10 }, () => 0.2);
    game = roll(game, 3);
    expect(game.stage).toBe("shop");
    expect(game.board.players[0].position).toBe("local-weindorf");
    expect(game.shop).toHaveLength(3);
    const affordable = game.shop.find((id) => (id === "wurfglueck" || id === "rueckenwind" || id === "nachtarmband"));
    expect(affordable).toBeDefined();
    game = buyFamilyShopItem(game, affordable as string);
    expect(game.board.players[0].items.length).toBe(1);
    expect(game.board.players[0].coins).toBeLessThan(10);
    expect(() => buyFamilyShopItem(game, game.shop[0])).toThrow(/Runde/);
    game = closeFamilyShop(game, () => 0);
    expect(game.stage).toBe("turn");
  });

  it("startet auf dem Duellfeld ein zufälliges Duell", () => {
    let game = createFamilyGame(SEEDS, { totalRounds: 10 }, () => 0.2);
    game = roll(game, 6);
    expect(game.stage).toBe("junction");
    game = chooseFamilyJunction(game, "local-ballei", () => 0);
    expect(game.board.players[0].position).toBe("duell-neckar");
    expect(game.stage).toBe("duel");
    expect(game.duel?.duel.challengerId).toBe("p:anna");
    expect(game.duel?.duel.opponentId).toBe("p:ben");
    expect(game.duel?.card.duelCapable).toBe(true);
  });

  it("zieht nach der letzten Person eine Minispielkarte und wertet 10/4", () => {
    let game = createFamilyGame(SEEDS, { totalRounds: 10 }, () => 0.2);
    game = roll(game, 1);
    game = roll(game, 1);
    expect(game.stage).toBe("minigame-offer");
    expect(game.minigameRound).toBe(1);
    expect(game.offer.length).toBe(3);
    const card = game.offer[0];
    game = chooseFamilyMinigame(game, card.id, () => 0.1);
    expect(game.stage).toBe("minigame");
    expect(game.minigame?.playerIds).toEqual(["p:anna", "p:ben"]);
    game = recordFamilyHeat(game, { playerId: "p:anna", score: 10, label: "gut", valid: true });
    game = recordFamilyHeat(game, { playerId: "p:ben", score: 5, label: "okay", valid: true });
    game = finishFamilyMinigame(game);
    expect(game.stage).toBe("turn");
    expect(game.board.players[0].coins).toBe(23);
    expect(game.board.players[1].coins).toBe(17);
    expect(game.lastAwards).toEqual({ "p:anna": 10, "p:ben": 4 });
    expect(game.board.round).toBe(2);
  });

  it("lässt Aussetzer ohne Belohnung und ohne Verlust aussetzen", () => {
    let game = createFamilyGame(SEEDS, { totalRounds: 10 }, () => 0.2);
    game.board.players[0].skipMinigame = true;
    game = roll(game, 1);
    game = roll(game, 1);
    game = chooseFamilyMinigame(game, game.offer[0].id, () => 0.1);
    expect(game.minigame?.playerIds).toEqual(["p:ben"]);
    expect(game.minigame?.skipped).toEqual(["p:anna"]);
    game = recordFamilyHeat(game, { playerId: "p:ben", score: 1, label: "okay", valid: true });
    game = finishFamilyMinigame(game);
    expect(game.board.players[0].coins).toBe(13);
    expect(game.board.players[1].coins).toBe(23);
  });
});
