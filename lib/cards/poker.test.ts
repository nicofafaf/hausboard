import { describe, expect, it } from "vitest";
import { buildDeck } from "./deck";
import type { Card } from "./deck";
import {
  BIG_BLIND,
  MAX_DISCARD,
  START_STACK,
  allCards,
  callBet,
  cardsBalanced,
  compareValues,
  createPoker,
  dealHand,
  discardCards,
  evaluateFive,
  foldHand,
  nextHand,
  pokerHand,
  pokerView,
  rebuy,
  showHand,
  showdown,
} from "./poker";
import type { PokerState } from "./poker";

const DECK = buildDeck();

/** „sA sK sQ sJ sT" → fünf Karten aus dem echten Blatt. */
function cards(spec: string): Card[] {
  const suits: Record<string, string> = { h: "herz", d: "karo", s: "pik", c: "kreuz" };
  const ranks: Record<string, string> = {
    A: "ass",
    K: "koenig",
    Q: "dame",
    J: "bube",
    T: "zehn",
    "9": "neun",
    "8": "acht",
    "7": "sieben",
    "6": "sechs",
    "5": "fuenf",
    "4": "vier",
    "3": "drei",
    "2": "zwei",
  };
  return spec.split(/\s+/).map((token) => {
    const card = DECK.find((entry) => entry.id === `${suits[token[0]]}-${ranks[token[1]]}`);
    if (!card) throw new Error(`Unbekannte Karte: ${token}`);
    return card;
  });
}

function table(hands: string[], stack = 480): PokerState {
  const base = createPoker(
    "1234",
    "test",
    hands.map((_, index) => ({ id: `p${index}`, name: `P${index}` })),
    1,
  );
  return {
    ...base,
    phase: "zeigen",
    pot: 100,
    currentBet: 20,
    turn: -1,
    players: base.players.map((player, index) => ({
      ...player,
      stack,
      bet: 20,
      hand: cards(hands[index]),
    })),
  };
}

describe("Handwertung", () => {
  it("erkennt den Royal Flush", () => {
    const value = evaluateFive(cards("sA sK sQ sJ sT"));
    expect(value.category).toBe("royal-flush");
    expect(value.label).toBe("Royal Flush");
  });

  it("erkennt eine Straße in einer Farbe", () => {
    expect(evaluateFive(cards("d9 d8 d7 d6 d5")).category).toBe("straight-flush");
    expect(evaluateFive(cards("dA d2 d3 d4 d5")).category).toBe("straight-flush");
  });

  it("erkennt den Vierling mit Kicker", () => {
    const value = evaluateFive(cards("h9 d9 s9 c9 hA"));
    expect(value.category).toBe("four");
    expect(value.rank).toEqual([9, 14]);
  });

  it("erkennt das Full House", () => {
    const value = evaluateFive(cards("h9 d9 s9 cK dK"));
    expect(value.category).toBe("full-house");
    expect(value.rank).toEqual([9, 13]);
  });

  it("erkennt den Flush mit fünf gleichen Farben", () => {
    const value = evaluateFive(cards("cA cJ c8 c5 c2"));
    expect(value.category).toBe("flush");
    expect(value.rank).toEqual([14, 11, 8, 5, 2]);
  });

  it("erkennt die Straße hoch bis Ass", () => {
    const value = evaluateFive(cards("hT dJ sQ cK hA"));
    expect(value.category).toBe("straight");
    expect(value.rank).toEqual([14]);
  });

  it("zählt das Ass auch niedrig in der Straße", () => {
    const value = evaluateFive(cards("hA d2 s3 c4 h5"));
    expect(value.category).toBe("straight");
    expect(value.rank).toEqual([5]);
  });

  it("erkennt Drilling, Zwei Paare, Paar und Hoch", () => {
    expect(evaluateFive(cards("h7 d7 s7 cK dQ")).category).toBe("three");
    expect(evaluateFive(cards("h7 d7 sK cK dQ")).category).toBe("two-pair");
    expect(evaluateFive(cards("h7 d7 sK cQ dJ")).category).toBe("pair");
    expect(evaluateFive(cards("hA dK sQ cJ d9")).category).toBe("high");
  });

  it("vergleicht Kicker sauber", () => {
    const withAce = evaluateFive(cards("h7 d7 sA cQ d9"));
    const withQueen = evaluateFive(cards("h7 d7 sQ cJ d9"));
    expect(compareValues(withAce, withQueen)).toBeGreaterThan(0);
    expect(compareValues(withQueen, withAce)).toBeLessThan(0);
  });

  it("ordnet die Kategorien", () => {
    const flush = evaluateFive(cards("cA cJ c8 c5 c2"));
    const straight = evaluateFive(cards("hT dJ sQ cK hA"));
    const full = evaluateFive(cards("h9 d9 s9 cK dK"));
    expect(compareValues(full, flush)).toBeGreaterThan(0);
    expect(compareValues(flush, straight)).toBeGreaterThan(0);
  });

  it("erkennt Gleichstand als echtes Unentschieden", () => {
    const left = evaluateFive(cards("sA sK sQ sJ s9"));
    const right = evaluateFive(cards("hA hK hQ hJ h9"));
    expect(compareValues(left, right)).toBe(0);
  });
});

describe("Showdown und Split-Pot", () => {
  it("teilt den Topf bei gleichen Händen", () => {
    const state = table(["sA sK sQ sJ s9", "hA hK hQ hJ h9"]);
    const done = showdown(state, 2);
    expect(done.winners).toHaveLength(2);
    expect(done.players.map((player) => player.stack)).toEqual([530, 530]);
  });

  it("gibt den Rest des Topfes der ersten Person am Tisch", () => {
    const state = { ...table(["sA sK sQ sJ s9", "hA hK hQ hJ h9", "cA cK cQ cJ c9"]), pot: 101 };
    const done = showdown(state, 2);
    expect(done.players.map((player) => player.stack)).toEqual([514, 514, 513]);
  });

  it("lässt nur die beste Hand gewinnen", () => {
    const state = table(["sA sK sQ sJ s9", "h7 d7 sA cQ d9"]);
    const done = showdown(state, 2);
    expect(done.winners).toEqual(["p0"]);
    expect(done.players[0].stack).toBe(580);
    expect(done.results?.[0].value.category).toBe("flush");
    // Bilanz zählt den eigenen Einsatz mit: 100 Topf minus 20 Einsatz.
    expect(done.results?.[0].net).toBe(80);
    expect(done.results?.[1].net).toBe(-20);
  });

  it("zeigt die Hände der Reihe nach und deckt erst am Ende auf", () => {
    const state = table(["sA sK sQ sJ s9", "h7 d7 sA cQ d9"]);
    const one = showHand({ ...state, players: state.players.map((player) => ({ ...player, shown: false })) }, "p0", 3);
    expect(one.winners).toBeNull();
    expect(pokerView(one).showdown?.map((row) => row.playerId)).toEqual(["p0"]);
    const both = showHand(one, "p1", 4);
    expect(both.winners).toEqual(["p0"]);
    expect(pokerView(both).showdown).toHaveLength(2);
  });

  it("gibt den Topf dem Letzten, wenn alle anderen passen", () => {
    const base = createPoker("1234", "test", [
      { id: "a", name: "A" },
      { id: "b", name: "B" },
    ], 1);
    const state: PokerState = {
      ...base,
      phase: "setzen",
      pot: 40,
      currentBet: 20,
      turn: 1,
      players: base.players.map((player) => ({ ...player, bet: 20, stack: 480 })),
    };
    const done = foldHand(state, "b", 2);
    expect(done.winners).toEqual(["a"]);
    expect(done.players[0].stack).toBe(520);
  });
});

describe("Blinds und Einsätze", () => {
  it("teilt Blinds aus und dreht sie weiter", () => {
    const base = createPoker("1234", "blinds", [
      { id: "a", name: "A" },
      { id: "b", name: "B" },
      { id: "c", name: "C" },
    ], 1);
    const first = dealHand(base, 2);
    expect(first.dealerIndex).toBe(0);
    expect(first.smallBlindIndex).toBe(1);
    expect(first.bigBlindIndex).toBe(2);
    expect(first.players[1].bet).toBe(10);
    expect(first.players[2].bet).toBe(BIG_BLIND);
    expect(first.pot).toBe(30);
    expect(first.turn).toBe(0);

    const second = dealHand(first, 3);
    expect(second.dealerIndex).toBe(1);
    expect(second.smallBlindIndex).toBe(2);
    expect(second.bigBlindIndex).toBe(0);
  });

  it("setzt nie über den eigenen Stapel", () => {
    const base = createPoker("1234", "kurz", [
      { id: "a", name: "A" },
      { id: "b", name: "B" },
    ], 1);
    const state: PokerState = {
      ...base,
      phase: "setzen",
      pot: 100,
      currentBet: 100,
      turn: 0,
      players: base.players.map((player, index) => ({
        ...player,
        stack: index === 0 ? 5 : 400,
        bet: 0,
      })),
    };
    const done = callBet(state, "a", 2);
    expect(done.players[0].stack).toBe(0);
    expect(done.players[0].bet).toBe(5);
    expect(done.pot).toBe(105);
  });

  it("lässt Passen nicht als Einsatz zählen", () => {
    const base = createPoker("1234", "fold", [
      { id: "a", name: "A" },
      { id: "b", name: "B" },
      { id: "c", name: "C" },
    ], 1);
    const state: PokerState = {
      ...base,
      phase: "setzen",
      pot: 60,
      currentBet: 20,
      turn: 1,
      players: base.players.map((player) => ({ ...player, bet: 20, stack: 300 })),
    };
    const done = foldHand(state, "b", 2);
    expect(done.players[1].bet).toBe(20);
    expect(done.players[1].stack).toBe(300);
    expect(done.pot).toBe(60);
    expect(done.players[1].folded).toBe(true);
  });
});

describe("Ziehen", () => {
  it("tauscht bis zu drei Karten und lässt keine doppelt", () => {
    const base = createPoker("1234", "ziehen", [
      { id: "a", name: "A" },
      { id: "b", name: "B" },
    ], 1);
    const dealt = dealHand(base, 2);
    const actor = dealt.players[dealt.turn];
    const before = actor.hand;
    const thrown = before.slice(0, MAX_DISCARD).map((card) => card.id);
    const done = discardCards(dealt, actor.id, thrown, 3);
    const after = done.players.find((player) => player.id === actor.id)!;

    expect(after.drew).toBe(true);
    expect(after.hand).toHaveLength(5);
    expect(after.hand.some((card) => thrown.includes(card.id))).toBe(false);
    expect(cardsBalanced(done)).toBe(true);
    expect(allCards(done)).toHaveLength(52);
  });

  it("verweigert mehr als drei Karten", () => {
    const base = createPoker("1234", "zu viel", [
      { id: "a", name: "A" },
      { id: "b", name: "B" },
    ], 1);
    const dealt = dealHand(base, 2);
    const actor = dealt.players[dealt.turn];
    const four = actor.hand.slice(0, 4).map((card) => card.id);
    expect(() => discardCards(dealt, actor.id, four, 3)).toThrow();
  });

  it("wechselt nach dem Tauschen aller ins Setzen", () => {
    let state = dealHand(createPoker("1234", "phase", [
      { id: "a", name: "A" },
      { id: "b", name: "B" },
    ], 1), 2);
    state = discardCards(state, state.players[state.turn].id, [], 3);
    state = discardCards(state, state.players[state.turn].id, [], 4);
    expect(state.phase).toBe("setzen");
  });
});

describe("Sichten und Wiedereinstieg", () => {
  it("versteckt fremde Hände im TV-JSON", () => {
    const state = dealHand(createPoker("1234", "geheim", [
      { id: "a", name: "A" },
      { id: "b", name: "B" },
      { id: "c", name: "C" },
    ], 1), 2);
    const json = JSON.stringify(pokerView(state));
    for (const player of state.players) {
      for (const card of player.hand) {
        expect(json).not.toContain(card.id);
      }
    }
    expect(pokerView(state).seats.map((seat) => seat.cards)).toEqual([5, 5, 5]);
  });

  it("zeigt am Handy nur die eigene Hand", () => {
    const state = dealHand(createPoker("1234", "hand", [
      { id: "a", name: "A" },
      { id: "b", name: "B" },
    ], 1), 2);
    const hand = pokerHand(state, "b");
    expect(hand.cards).toEqual(state.players[1].hand);
    expect(JSON.stringify(hand)).not.toContain(state.players[0].hand[0].id);
  });

  it("behält den Stapel beim Wiedereinstieg", () => {
    const base = createPoker("1234", "wieder", [
      { id: "a", name: "A", stack: 320 },
      { id: "b", name: "B", stack: 640 },
    ], 1);
    expect(pokerHand(base, "a").stack).toBe(320);
    expect(pokerHand(base, "b").stack).toBe(640);
  });

  it("kauft nur bei leerem Stapel nach", () => {
    const base = createPoker("1234", "nachkauf", [
      { id: "a", name: "A" },
      { id: "b", name: "B" },
    ], 1);
    const broke: PokerState = {
      ...base,
      phase: "showdown",
      players: base.players.map((player, index) => ({
        ...player,
        stack: index === 0 ? 0 : START_STACK,
        sittingOut: index === 0,
      })),
    };
    expect(() => rebuy({ ...broke, players: broke.players.map((player) => ({ ...player, stack: 50 })) }, "a", 2)).toThrow();
    const done = rebuy(broke, "a", 3);
    expect(done.players[0].stack).toBe(START_STACK);
    expect(done.players[0].sittingOut).toBe(false);
  });
});

describe("Runden", () => {
  it("gibt nach dem Vergleich neu und lässt leere Stapel aussetzen", () => {
    const state = table(["sA sK sQ sJ s9", "h7 d7 sA cQ d9"]);
    const done = showdown(state, 2);
    const next = nextHand(done, 3);
    expect(next.phase).toBe("tauschen");
    expect(next.round).toBe(1);
    expect(next.pot).toBeGreaterThan(0);
    expect(cardsBalanced(next)).toBe(true);
  });

  it("braucht zum Geben zwei und hat höchstens sechs Plätze", () => {
    expect(() => dealHand(createPoker("1", "s", [{ id: "a", name: "A" }], 1), 2)).toThrow();
    const seven = Array.from({ length: 7 }, (_, index) => ({ id: `p${index}`, name: `P${index}` }));
    expect(() => createPoker("1", "s", seven, 1)).toThrow();
  });
});
