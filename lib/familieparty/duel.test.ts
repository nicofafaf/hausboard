import { describe, expect, it } from "vitest";
import { createBoardState, type BoardPlayerState } from "./board-engine";
import {
  DUEL_KEY_PRIORITY,
  affordableDuelStakes,
  createDuel,
  duelPotLabel,
  duelStakeLabel,
  resolveDuelRound,
} from "./duel";

const seeds = [
  { id: "a", name: "Anna" },
  { id: "b", name: "Ben" },
  { id: "c", name: "Clara" },
] as const;

function players(): BoardPlayerState[] {
  return createBoardState(seeds, { totalRounds: 10 }).players;
}

describe("FamilieParty – Einsatzduell", () => {
  it("wählt Gegner und Einsatz zufällig, aber nie sich selbst", () => {
    const duel = createDuel(players(), "a", () => 0);
    expect(duel.challengerId).toBe("a");
    expect(duel.opponentId).toBe("b");
    expect(duel.stake).toEqual({ kind: "coins", amount: 1 });
    expect(duel.status).toBe("ready");
    expect(duelStakeLabel(duel.stake)).toBe("1 Taler");
    expect(duelPotLabel(duel.stake)).toBe("2 Taler");
  });

  it("bietet nur Einsätze an, die beide bezahlen können", () => {
    const list = players();
    list[0].coins = 4;
    list[1].coins = 4;
    expect(affordableDuelStakes(list, "a", "b")).toEqual([
      { kind: "coins", amount: 1 },
      { kind: "coins", amount: 3 },
    ]);

    list[0].coins = 0;
    list[1].coins = 0;
    list[0].keys = { haus: 1, golden: 0, rostig: 0 };
    list[1].keys = { haus: 0, golden: 0, rostig: 1 };
    expect(affordableDuelStakes(list, "a", "b")).toEqual([{ kind: "key", amount: 1 }]);
  });

  it("entscheidet Best of 3 und verschiebt Taler", () => {
    const list = players();
    const duel = createDuel(list, "a", () => 0);
    const first = resolveDuelRound(list, duel, "b");
    expect(first.duel.status).toBe("active");
    expect(first.duel.wins.b).toBe(1);
    expect(first.players[0].coins).toBe(10);
    expect(first.players[1].coins).toBe(10);

    const second = resolveDuelRound(first.players, first.duel, "b");
    expect(second.duel.status).toBe("done");
    expect(second.duel.winnerId).toBe("b");
    expect(second.players[0].coins).toBe(9);
    expect(second.players[1].coins).toBe(11);
  });

  it("überträgt bei einem Schlüssel-Einsatz genau einen Schlüssel", () => {
    const list = players();
    list[0].coins = 0;
    list[1].coins = 0;
    list[2].coins = 0;
    list[0].keys = { haus: 1, golden: 0, rostig: 0 };
    list[1].keys = { haus: 0, golden: 0, rostig: 1 };
    const duel = createDuel(list, "a", () => 0.99);
    expect(duel.stake).toEqual({ kind: "key", amount: 1 });

    const first = resolveDuelRound(list, duel, "a");
    const second = resolveDuelRound(first.players, first.duel, "a");
    expect(second.duel.status).toBe("done");
    expect(second.players[0].keys).toEqual({ haus: 1, golden: 0, rostig: 1 });
    expect(second.players[1].keys).toEqual({ haus: 0, golden: 0, rostig: 0 });
    expect(DUEL_KEY_PRIORITY).toEqual(["rostig", "haus", "golden"]);
  });

  it("verweigert ein Duell ohne zahlungsfähigen Gegner", () => {
    const list = players();
    list[1].coins = 0;
    list[2].coins = 0;
    expect(() => createDuel(list, "a", () => 0)).toThrow(/Gegner/);
  });

  it("verweigert Fremde und ein bereits beendetes Duell", () => {
    const list = players();
    const duel = createDuel(list, "a", () => 0);
    expect(() => resolveDuelRound(list, duel, "c")).toThrow(/kämpft nicht/);
    const done = { ...duel, status: "done" as const, winnerId: "b" };
    expect(() => resolveDuelRound(list, done, "b")).toThrow(/vorbei/);
  });
});
