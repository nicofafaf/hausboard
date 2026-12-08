import { describe, expect, it } from "vitest";
import { boardNode, boardOutgoingEdges } from "./board-graph";
import {
  BOARD_CONSOLATION_COINS,
  BOARD_NIGHT_LOSS,
  BOARD_START_COINS,
  BOARD_TALER_GAIN,
  advanceBoardTurn,
  boardCoinMultiplier,
  boardLastPlaceIds,
  boardRanking,
  chooseBoardJunction,
  createBoardState,
  currentBoardPlayer,
  rollBoardTurn,
  totalBoardKeys,
  type BoardState,
} from "./board-engine";

const players = [
  { id: "a", name: "Anna" },
  { id: "b", name: "Ben" },
] as const;

function state(totalRounds = 10): BoardState {
  return createBoardState(players, { totalRounds });
}

function withPosition(base: BoardState, playerId: string, position: string): BoardState {
  const next = structuredClone(base);
  next.players.find((player) => player.id === playerId)!.position = position;
  return next;
}

describe("FamilieParty – Bewegungs- und Regelkern", () => {
  it("startet mit 10 Talern, ohne Schlüssel und am Marktplatz", () => {
    const game = state();
    expect(game.round).toBe(1);
    expect(game.turnIndex).toBe(0);
    expect(game.goal).toBe("local-schleuse-horkheim");
    for (const player of game.players) {
      expect(player.position).toBe("local-marktplatz");
      expect(player.coins).toBe(BOARD_START_COINS);
      expect(totalBoardKeys(player.keys)).toBe(0);
    }
    expect(currentBoardPlayer(game)?.id).toBe("a");
  });

  it("weist ungültige Spieler- und Rundenzahlen ab", () => {
    expect(() => createBoardState([players[0]])).toThrow(/2 bis 4/);
    expect(() =>
      createBoardState([...players, { id: "c", name: "C" }, { id: "d", name: "D" }, { id: "e", name: "E" }]),
    ).toThrow(/2 bis 4/);
    expect(() => createBoardState(players, { totalRounds: 61 })).toThrow(/1 und 60/);
    expect(() => createBoardState([players[0], players[0]])).toThrow(/eindeutig/);
  });

  it("würfelt, zieht Feld für Feld und gibt den Zug weiter", () => {
    const game = rollBoardTurn(state(), "a", () => 0);
    const anna = game.players[0];
    expect(anna.position).toBe("local-museum");
    expect(anna.keys.haus).toBe(1);
    expect(anna.coins).toBe(BOARD_START_COINS);
    expect(game.turnIndex).toBe(1);
    expect(game.lastRoll).toMatchObject({ playerId: "a", die: 1, steps: 1 });
    expect(game.lastRoll?.path).toEqual(["local-museum"]);
  });

  it("geht nur vorwärts und nur über vorhandene Kanten", () => {
    const game = rollBoardTurn(state(), "a", () => 0.7);
    const path = game.lastRoll?.path ?? [];
    expect(path.length).toBeGreaterThan(1);
    let from = "local-marktplatz";
    for (const to of path) {
      const edge = boardOutgoingEdges(from).find((entry) => entry.to === to);
      expect(edge, `${from} → ${to}`).toBeTruthy();
      expect(boardNode(to)!.index).toBeGreaterThan(boardNode(from)!.index);
      from = to;
    }
  });

  it("hält an einer Gabelung an und läuft mit Restschritten weiter", () => {
    let game = rollBoardTurn(state(), "a", () => 0.7); // 5 Schritte: 0→4, 1 Schritt übrig
    expect(game.phase).toBe("junction");
    expect(game.pending).toMatchObject({
      playerId: "a",
      nodeId: "local-stadtpark",
      remainingSteps: 1,
    });
    expect(game.pending?.options).toEqual(["local-ballei", "local-laube"]);
    expect(game.turnIndex).toBe(0);

    game = chooseBoardJunction(game, "a", "local-ballei");
    expect(game.players[0].position).toBe("local-ballei");
    expect(game.players[0].coins).toBe(BOARD_START_COINS + BOARD_TALER_GAIN);
    expect(game.phase).toBe("turn");
    expect(game.turnIndex).toBe(1);
  });

  it("speichert die Wegwahl, wenn der Wurf exakt auf der Gabelung endet", () => {
    let game = rollBoardTurn(state(), "a", () => 0.5); // 4 Schritte: exakt Stadtpark
    expect(game.phase).toBe("junction");
    expect(game.pending?.remainingSteps).toBe(0);

    game = chooseBoardJunction(game, "a", "local-laube");
    expect(game.players[0].position).toBe("local-stadtpark");
    expect(game.players[0].coins).toBe(BOARD_START_COINS - 2);
    expect(game.routeChoices.a).toBe("local-laube");
    expect(game.turnIndex).toBe(1);

    // Ben zieht; danach ist Anna wieder dran und nimmt die gespeicherte Wahl.
    game = rollBoardTurn(game, "b", () => 0);
    game = rollBoardTurn(game, "a", () => 0);
    expect(game.players[0].position).toBe("local-laube");
    expect(game.players[0].coins).toBe(
      BOARD_START_COINS - 2 + BOARD_CONSOLATION_COINS - BOARD_NIGHT_LOSS,
    );
    expect(game.routeChoices.a).toBeNull();
    expect(game.paidShortcuts.a).toBeNull();
  });

  it("verweigert den Shortcut ohne zwei Taler, lässt aber den Hauptweg zu", () => {
    let game = rollBoardTurn(state(), "a", () => 0.7);
    expect(game.phase).toBe("junction");
    expect(game.pending?.remainingSteps).toBe(1);
    game.players[0].coins = 0;
    expect(() => chooseBoardJunction(game, "a", "local-laube")).toThrow(/2 Taler/);
    game = chooseBoardJunction(game, "a", "local-ballei");
    expect(game.players[0].position).toBe("local-ballei");
  });

  it("lässt das Ziel wandern und mehrere Treffer pro Runde zu", () => {
    let game = state();
    game = withPosition(game, "a", "schluesselfund-rostig");
    game = withPosition(game, "b", "local-marktplatz");
    game.goal = "local-schleuse-horkheim";

    game = rollBoardTurn(game, "a", () => 0);
    expect(game.players[0].position).toBe("local-schleuse-horkheim");
    expect(game.players[0].keys.golden).toBe(1);
    expect(game.goal).toBe("local-museum");

    game = rollBoardTurn(game, "b", () => 0);
    expect(game.players[1].position).toBe("local-museum");
    expect(game.players[1].keys.haus).toBe(1);
    expect(game.players[1].keys.golden).toBe(1);
    expect(game.goal).toBe("local-laube");
  });

  it("verdoppelt in den letzten fünf Runden nur positive Taler", () => {
    let game = state(10);
    game.round = 5;
    game = withPosition(game, "a", "local-museum");
    game = rollBoardTurn(game, "a", () => 0);
    expect(game.players[0].coins).toBe(BOARD_START_COINS + BOARD_TALER_GAIN);
    expect(game.lastLanding?.doubledCoins).toBe(false);

    game = state(10);
    game.round = 6;
    game = withPosition(game, "a", "local-museum");
    game = rollBoardTurn(game, "a", () => 0);
    expect(game.players[0].coins).toBe(BOARD_START_COINS + BOARD_TALER_GAIN * 2);
    expect(game.lastLanding?.doubledCoins).toBe(true);
    expect(boardCoinMultiplier(game)).toBe(2);

    // Bei sieben Runden beginnen die letzten fünf in Runde 3.
    const seven = state(7);
    seven.round = 2;
    expect(boardCoinMultiplier(seven)).toBe(1);
    seven.round = 3;
    expect(boardCoinMultiplier(seven)).toBe(2);
  });

  it("zieht auf Nachtfeldern drei Taler ab, auch auf Bukowski", () => {
    let game = state();
    game = withPosition(game, "a", "duell-neckar");
    game = rollBoardTurn(game, "a", () => 0);
    expect(game.players[0].position).toBe("local-laube");
    expect(game.players[0].coins).toBe(BOARD_START_COINS - BOARD_NIGHT_LOSS);

    let bukowski = state();
    bukowski = withPosition(bukowski, "a", "schluesselfund-golden");
    bukowski = rollBoardTurn(bukowski, "a", () => 0);
    expect(bukowski.phase).toBe("junction");
    expect(bukowski.players[0].position).toBe("local-bukowski");
    expect(bukowski.players[0].coins).toBe(BOARD_START_COINS - BOARD_NIGHT_LOSS);
    bukowski = chooseBoardJunction(bukowski, "a", "taler-runde-horkheim");
    expect(bukowski.players[0].position).toBe("local-bukowski");
    expect(bukowski.routeChoices.a).toBe("taler-runde-horkheim");
  });

  it("gibt allen punktgleichen Letzten Trosttaler", () => {
    const game = state();
    game.players[0].coins = 10;
    game.players[1].coins = 4;
    game.round = 1;
    game.turnIndex = 1;
    const next = advanceBoardTurn(game);
    expect(next.round).toBe(2);
    expect(next.players[1].coins).toBe(4 + BOARD_CONSOLATION_COINS);
    expect(next.players[0].coins).toBe(10);
    expect(boardLastPlaceIds(game)).toEqual(["b"]);
  });

  it("wertet Schlüssel vor Talern vor Position und lässt Gleichstand zu", () => {
    const game = state();
    game.players[0].keys = { haus: 2, golden: 0, rostig: 0 };
    game.players[1].keys = { haus: 2, golden: 0, rostig: 0 };
    game.players[0].coins = 9;
    game.players[1].coins = 20;
    let ranking = boardRanking(game);
    expect(ranking[0].playerId).toBe("b");
    expect(ranking[0].winner).toBe(true);

    game.players[0].coins = 20;
    game.players[0].position = "local-museum";
    game.players[1].position = "local-scala";
    ranking = boardRanking(game);
    expect(ranking[0].playerId).toBe("b");

    game.players[1].position = "local-museum";
    ranking = boardRanking(game);
    expect(ranking.filter((row) => row.winner)).toHaveLength(2);
    expect(ranking.every((row) => row.place === 1)).toBe(true);
  });

  it("beendet am Finale und überspringt keine Felder", () => {
    let game = state(1);
    game = withPosition(game, "a", "schluesselfund-rostig");
    game = withPosition(game, "b", "schluesselfund-rostig");
    game.players[0].keys.golden = 3;
    game = rollBoardTurn(game, "a", () => 0.99);
    expect(game.players[0].position).toBe("local-schleuse-horkheim");
    expect(game.finished).toBe(false);

    game = rollBoardTurn(game, "b", () => 0);
    expect(game.finished).toBe(true);
    expect(game.phase).toBe("finished");
    expect(game.winnerIds).toEqual(["a"]);
  });
});
