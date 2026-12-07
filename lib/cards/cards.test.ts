import { describe, expect, it } from "vitest";
import {
  DECK_SIZE,
  buildDeck,
  cardLabel,
  shuffledDeck,
  sortHand,
  seedHash,
} from "./deck";
import type { Card } from "./deck";
import {
  HAND_SIZE,
  allCards,
  clearOpen,
  createTable,
  deal,
  deckBalanced,
  drawCard,
  handView,
  joinTable,
  playCard,
  revealCard,
  tableView,
} from "./table";
import type { CardTableState } from "./table";

const SEATS = [
  { id: "p:nico", name: "Nico" },
  { id: "p:selina", name: "Selina" },
  { id: "g:gast1", name: "Gast" },
];

function table(seed = "abend-2026"): CardTableState {
  return createTable("1234", seed, SEATS, 1_000);
}

function ids(cards: readonly Card[]): string[] {
  return cards.map((card) => card.id);
}

describe("Deck", () => {
  it("hat 52 Karten mit deutschen Namen", () => {
    const deck = buildDeck();
    expect(deck).toHaveLength(DECK_SIZE);
    expect(deck).toHaveLength(52);
    expect(new Set(ids(deck)).size).toBe(52);
    const herzSieben = deck.find((card) => card.id === "herz-sieben");
    expect(herzSieben).toBeDefined();
    expect(cardLabel(herzSieben!)).toBe("Herz Sieben");
    expect(cardLabel(deck.find((card) => card.id === "pik-ass")!)).toBe("Pik Ass");
  });

  it("mischt deterministisch: gleicher Seed, gleiche Reihenfolge", () => {
    expect(ids(shuffledDeck("abend-2026"))).toEqual(ids(shuffledDeck("abend-2026")));
    expect(ids(shuffledDeck("abend-2026"))).not.toEqual(ids(shuffledDeck("abend-2027")));
  });

  it("mischt überhaupt: nicht die Ausgangsreihenfolge", () => {
    expect(ids(shuffledDeck("abend-2026"))).not.toEqual(ids(buildDeck()));
  });

  it("gleicher Text ergibt denselben Seed-Hash", () => {
    expect(seedHash("haus")).toBe(seedHash("haus"));
    expect(seedHash("haus")).not.toBe(seedHash("haus2"));
  });
});

describe("Geben und Bilanz", () => {
  it("gibt jeder Person fünf Karten und behält die Bilanz", () => {
    const dealt = deal(table(), HAND_SIZE, 2_000);
    expect(dealt.players.map((player) => player.hand.length)).toEqual([5, 5, 5]);
    expect(dealt.deck).toHaveLength(52 - 15);
    expect(deckBalanced(dealt)).toBe(true);
  });

  it("legt nach Ziehen, Spielen und Abräumen weder Karten doppelt noch weg", () => {
    let state = deal(table(), HAND_SIZE, 2_000);
    const first = state.players[0].id;
    state = drawCard(state, first, 3_000);
    state = playCard(state, state.players[1].id, state.players[1].hand[0].id, 4_000);
    state = revealCard(state, state.players[2].id, 5_000);
    state = clearOpen(state, first, 6_000);

    expect(allCards(state)).toHaveLength(52);
    expect(new Set(ids(allCards(state))).size).toBe(52);
    expect(deckBalanced(state)).toBe(true);
    expect(state.discard).toHaveLength(2);
    expect(state.open).toHaveLength(0);
  });

  it("gibt nicht zweimal", () => {
    const dealt = deal(table(), HAND_SIZE, 2_000);
    expect(deal(dealt, HAND_SIZE, 3_000)).toBe(dealt);
  });

  it("sortiert die Hand nach Farbe und Rang", () => {
    const hand = sortHand(shuffledDeck("x").slice(0, 8));
    expect(hand).toHaveLength(8);
    expect(ids(hand)).toEqual(ids(sortHand(hand)));
  });
});

describe("Sichtbarkeit am TV", () => {
  it("liefert an den TV keine einzige Handkarte", () => {
    const dealt = deal(table(), HAND_SIZE, 2_000);
    const view = tableView(dealt);
    const json = JSON.stringify(view);

    for (const player of dealt.players) {
      expect(view.seats.find((seat) => seat.id === player.id)?.handCount).toBe(HAND_SIZE);
      for (const card of player.hand) {
        expect(json).not.toContain(card.id);
        expect(json).not.toContain(cardLabel(card));
      }
    }
    // Was alle sehen dürfen, steht drin.
    expect(json).toContain("deckCount");
    expect(view.deckCount).toBe(37);
    expect(view.total).toBe(52);
  });

  it("zeigt offene Karten und den aktiven Platz, aber keine Hände", () => {
    let state = deal(table(), HAND_SIZE, 2_000);
    state = revealCard(state, state.players[0].id, 3_000);
    const view = tableView(state);
    expect(view.open).toHaveLength(1);
    expect(JSON.stringify(view)).toContain(view.open[0].id);
    expect(view.turnId).toBe(state.players[1].id);
    expect(view.seats.filter((seat) => seat.active)).toHaveLength(1);
  });
});

describe("Rechte an der eigenen Hand", () => {
  it("gibt einer Person nur ihre eigene Hand", () => {
    const dealt = deal(table(), HAND_SIZE, 2_000);
    const view = handView(dealt, "p:selina");
    expect(ids(view.cards)).toEqual(ids(dealt.players[1].hand));
    const json = JSON.stringify(view);
    for (const card of dealt.players[0].hand) expect(json).not.toContain(card.id);
    for (const card of dealt.players[2].hand) expect(json).not.toContain(card.id);
  });

  it("weist fremde Plätze ab", () => {
    const dealt = deal(table(), HAND_SIZE, 2_000);
    expect(() => handView(dealt, "p:fremd")).toThrow("Du sitzt nicht an diesem Tisch.");
  });

  it("lässt nur die Person am Zug ziehen", () => {
    const dealt = deal(table(), HAND_SIZE, 2_000);
    const notMyTurn = dealt.players[1].id;
    expect(() => drawCard(dealt, notMyTurn, 3_000)).toThrow("Du bist nicht dran.");
    expect(() => playCard(dealt, notMyTurn, dealt.players[1].hand[0].id, 3_000)).toThrow(
      "Du bist nicht dran.",
    );
  });
});

describe("Wiedereinstieg", () => {
  it("gibt nach einem Abbruch dieselbe Hand, ohne neu zu geben", () => {
    const dealt = deal(table(), HAND_SIZE, 2_000);
    const before = handView(dealt, "p:nico");
    // Verbindung weg, Seite neu geladen: der Tisch bleibt, wie er war.
    const after = handView(dealt, "p:nico");
    expect(ids(after.cards)).toEqual(ids(before.cards));
    expect(after.deckCount).toBe(before.deckCount);
    expect(after.myTurn).toBe(true);
  });

  it("nimmt eine dritte Person auf, solange nicht gegeben ist", () => {
    const state = table();
    const joined = joinTable(state, { id: "p:lukas", name: "Lukas" }, 1_500);
    expect(joined.players).toHaveLength(4);
    expect(deckBalanced(joined)).toBe(true);
    expect(() => joinTable(joined, { id: "p:mehr", name: "Mehr" }, 1_600)).toThrow(
      "Der Tisch ist voll.",
    );
    // Wer schon sitzt, bleibt sitzen – ohne Fehler.
    expect(joinTable(joined, { id: "p:lukas", name: "Lukas" }, 1_700)).toBe(joined);
  });
});
