import { describe, expect, it } from "vitest";
import { STAR_PRICE } from "./board";
import { MAX_ITEMS } from "./items";
import {
  ROUNDS,
  TURN_MS,
  autoRollIfDue,
  buyItem,
  buyStar,
  createParty,
  currentPlayer,
  joinParty,
  partyHand,
  partyView,
  rejoinParty,
  rollTurn,
  startParty,
} from "./game";
import type { PartyPlayer, PartyState } from "./game";

function seats(count: number) {
  return Array.from({ length: count }, (_, index) => ({ id: `p${index}`, name: `P${index}` }));
}

function started(count = 2, teamMode = false, now = 1000): PartyState {
  return startParty(createParty("1234", "seed", seats(count), now, teamMode), now);
}

function setPlayer(state: PartyState, playerId: string, patch: Partial<PartyPlayer>): PartyState {
  return {
    ...state,
    players: state.players.map((player) => (player.id === playerId ? { ...player, ...patch } : player)),
  };
}

describe("Partie-Grundgerüst", () => {
  it("braucht zwei bis acht Plätze", () => {
    const alone = createParty("1", "s", seats(1), 1);
    expect(alone.players).toHaveLength(1);
    expect(() => startParty(alone, 2)).toThrow();
    expect(() => createParty("1", "s", seats(9), 1)).toThrow();
    expect(createParty("1", "s", seats(2), 1).players).toHaveLength(2);
    expect(createParty("1", "s", seats(8), 1).players).toHaveLength(8);
  });

  it("nimmt im Lobbybetrieb weitere Plätze auf", () => {
    let party = createParty("1", "s", seats(2), 1);
    party = joinParty(party, { id: "p2", name: "P2" }, 2);
    expect(party.players).toHaveLength(3);
    expect(party.order).toEqual(["p0", "p1", "p2"]);
  });

  it("rotieren die Reihenfolge jede Runde", () => {
    let party = started(3);
    const firstUp = currentPlayer(party)?.id;
    for (let turn = 0; turn < 3; turn += 1) {
      party = rollTurn(party, currentPlayer(party)!.id, 2000 + turn, 1);
    }
    expect(party.round).toBe(2);
    expect(currentPlayer(party)?.id).not.toBe(firstUp);
    expect(party.order[0]).not.toBe("p0");
  });

  it("würfelt nach 45 Sekunden selbst", () => {
    const party = started(2, false, 1000);
    expect(party.deadlineAt).toBe(1000 + TURN_MS);
    const early = autoRollIfDue(party, 1000 + TURN_MS - 1);
    expect(early).toBe(party);

    const late = autoRollIfDue(party, 1000 + TURN_MS + 1);
    expect(late.dice).not.toBeNull();
    expect(late.dice!.playerId).toBe("p0");
    expect(currentPlayer(late)?.id).toBe("p1");
    expect(late.deadlineAt).toBe(1000 + TURN_MS + 1 + TURN_MS);
  });

  it("lässt nach 60 Sekunden den Platz reserviert – und danach nicht mehr", () => {
    const party = started(2, false, 1000);
    const inside = rejoinParty(party, "p0", 1000 + 59_000);
    expect(inside.ok).toBe(true);
    expect(inside.state.players[0].coins).toBe(party.players[0].coins);
    expect(inside.state.players[0].position).toBe(party.players[0].position);

    const outside = rejoinParty(party, "p0", 1000 + 61_000);
    expect(outside.ok).toBe(false);
  });

  it("gibt acht Spielern in zwei Teams acht Züge pro Runde", () => {
    let party = started(8, true);
    expect(party.teamMode).toBe(true);
    let turns = 0;
    while (party.round === 1 && turns < 40) {
      party = rollTurn(party, currentPlayer(party)!.id, 2000 + turns, 1);
      turns += 1;
    }
    expect(turns).toBe(8);
    expect(party.round).toBe(2);
  });

  it("endet nach acht Runden", () => {
    let party = started(2);
    let guard = 0;
    while (party.phase === "spiel" && guard < 40) {
      party = rollTurn(party, currentPlayer(party)!.id, 2000 + guard, 1);
      guard += 1;
    }
    expect(party.phase).toBe("abend");
    expect(party.round).toBe(ROUNDS);
    expect(guard).toBe(16);
  });
});

describe("Der Zug", () => {
  it("löst den Feldeffekt genau einmal aus", () => {
    const party = started(2);
    expect(party.players[0].coins).toBe(10);
    const after = rollTurn(party, "p0", 2000, 1);
    // Feld 1 ist eine Münze über 10.
    expect(after.players[0].coins).toBe(20);
    expect(after.dice?.to).toBe(1);

    expect(() => rollTurn(after, "p0", 2001, 1)).toThrow();
    expect(after.players[0].coins).toBe(20);
  });

  it("nimmt bei einer Falle Münzen weg, aber nicht unter null", () => {
    let party = started(2);
    party = setPlayer(party, "p0", { position: 4, coins: 10 });
    const after = rollTurn(party, "p0", 2000, 1);
    expect(after.players[0].position).toBe(5);
    expect(after.players[0].coins).toBe(0);
  });

  it("springt über eine Abkürzung, ohne ein zweites Feld auszulösen", () => {
    let party = started(2);
    party = setPlayer(party, "p0", { position: 6, coins: 10 });
    const after = rollTurn(party, "p0", 2000, 1);
    expect(after.dice?.landed).toBe(7);
    expect(after.players[0].position).toBe(12);
    expect(after.players[0].coins).toBe(10);
  });

  it("lässt die Schleuse eine Runde aussetzen", () => {
    let party = started(2);
    party = setPlayer(party, "p0", { position: 20 });
    party = rollTurn(party, "p0", 2000, 1);
    expect(party.players[0].position).toBe(21);
    expect(party.players[0].skipTurns).toBe(1);

    // p1 zieht weiter; wenn die Reihe an p0 kommt, wird die Runde ausgesetzt.
    party = rollTurn(party, "p1", 2100, 2);
    expect(currentPlayer(party)?.id).toBe("p1");
    party = rollTurn(party, "p1", 2200, 2);
    expect(currentPlayer(party)?.id).toBe("p0");
    expect(party.players[0].skipTurns).toBe(0);
    expect(party.log.some((entry) => entry.text.includes("setzt aus"))).toBe(true);
  });

  it("würfelt nur mit 1 bis 10", () => {
    const party = started(2);
    expect(() => rollTurn(party, "p0", 2000, 0)).toThrow();
    expect(() => rollTurn(party, "p0", 2000, 11)).toThrow();
    expect(() => rollTurn(party, "p0", 2000, 2.5)).toThrow();
  });
});

describe("Münzen, Sterne, Shop und Gegenstände", () => {
  it("kauft nur mit genug Münzen", () => {
    let party = started(2);
    party = setPlayer(party, "p0", { position: 4, coins: 10 });
    expect(() => buyItem(party, "p0", "schluessel", 2000)).toThrow();

    party = setPlayer(party, "p0", { coins: 40 });
    const bought = buyItem(party, "p0", "schluessel", 2000);
    expect(bought.players[0].coins).toBe(10);
    expect(bought.players[0].items).toEqual(["schluessel"]);
  });

  it("kauft nur im Shop und höchstens zwei Gegenstände", () => {
    let party = started(2);
    party = setPlayer(party, "p0", { coins: 60, position: 0 });
    expect(() => buyItem(party, "p0", "postkarte", 2000)).toThrow();

    party = setPlayer(party, "p0", { position: 4 });
    party = buyItem(party, "p0", "postkarte", 2000);
    party = buyItem(party, "p0", "korken", 2001);
    expect(party.players[0].items).toHaveLength(MAX_ITEMS);
    expect(() => buyItem(party, "p0", "laterne", 2002)).toThrow();
  });

  it("lässt den Stern zur kaufenden Person wandern", () => {
    let party = started(2);
    party = setPlayer(party, "p0", { position: 9, coins: STAR_PRICE + 5 });
    expect(party.starOwner).toBeNull();

    party = buyStar(party, "p0", 2000);
    expect(party.starOwner).toBe("p0");
    expect(party.players[0].coins).toBe(5);

    party = setPlayer(party, "p1", { position: 9, coins: 60 });
    party = buyStar(party, "p1", 2001);
    expect(party.starOwner).toBe("p1");
  });

  it("verlangt für den Stern genug Münzen", () => {
    let party = started(2);
    party = setPlayer(party, "p0", { position: 9, coins: STAR_PRICE - 1 });
    expect(() => buyStar(party, "p0", 2000)).toThrow();
  });
});

describe("Sichten", () => {
  it("zeigt am Handy nur die eigenen Werte und ob gewürfelt werden darf", () => {
    const party = started(2);
    const view = partyHand(party, "p0");
    expect(view.name).toBe("P0");
    expect(view.canRoll).toBe(true);
    expect(partyHand(party, "p1").canRoll).toBe(false);
    expect(partyView(party).turnId).toBe("p0");
    expect(partyView(party).seats).toHaveLength(2);
  });
});
