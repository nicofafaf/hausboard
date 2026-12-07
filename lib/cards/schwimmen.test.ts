import { describe, expect, it } from "vitest";
import { buildDeck } from "./deck";
import type { Card, Rank, Suit } from "./deck";
import {
  HAND_CARDS,
  MAX_STROKES,
  allCards,
  cardsBalanced,
  compareHands,
  createSchwimmen,
  dealRound,
  discardDrawn,
  drawFromDeck,
  knock,
  nextRound,
  reveal,
  schwimmenHand,
  schwimmenView,
  scoreOf,
  takeDiscard,
} from "./schwimmen";
import type { SchwimmenState } from "./schwimmen";

const SEATS = [
  { id: "p:nico", name: "Nico" },
  { id: "p:selina", name: "Selina" },
  { id: "p:lukas", name: "Lukas" },
];

const card = (suit: Suit, rank: Rank): Card => ({ id: `${suit}-${rank}`, suit, rank });

const herzAss = card("herz", "ass");
const herzKoenig = card("herz", "koenig");
const herzDame = card("herz", "dame");
const herzZwei = card("herz", "zwei");
const pikSieben = card("pik", "sieben");
const karoSieben = card("karo", "sieben");
const kreuzSieben = card("kreuz", "sieben");
const pikKoenig = card("pik", "koenig");
const pikAss = card("pik", "ass");
const pikDame = card("pik", "dame");
const karoAss = card("karo", "ass");
const karoKoenig = card("karo", "koenig");
const karoDame = card("karo", "dame");

function state(): SchwimmenState {
  return createSchwimmen("4242", "abend-seed", SEATS, 1_000);
}

/** Zustand mit festen Händen – für Punkte, Gleichstand und Striche. */
function withHands(hands: Card[][], strokes: number[] = [0, 0, 0]): SchwimmenState {
  const base = state();
  const used = new Set(hands.flat().map((entry) => entry.id));
  const rest = buildDeck().filter((entry) => !used.has(entry.id));
  return {
    ...base,
    players: base.players.map((player, index) => ({
      ...player,
      hand: hands[index] ?? [],
      strokes: strokes[index] ?? 0,
    })),
    deck: rest.slice(1),
    discard: [rest[0]],
    phase: "spiel",
    dealt: true,
  };
}

describe("Werte", () => {
  it("zählt 31 in einer Farbe", () => {
    const score = scoreOf([herzAss, herzKoenig, herzDame]);
    expect(score.score).toBe(31);
    expect(score.suitCards).toBe(3);
    expect(score.ready).toBe(true);
  });

  it("zählt drei Gleiche als 30,5 und damit als fertig", () => {
    const score = scoreOf([pikSieben, karoSieben, kreuzSieben]);
    expect(score.score).toBe(30.5);
    expect(score.ready).toBe(true);
    expect(score.label).toContain("30,5");
  });

  it("nimmt die beste Farbe, wenn das Blatt gemischt ist", () => {
    expect(scoreOf([herzAss, herzDame, pikKoenig]).score).toBe(21);
    expect(scoreOf([pikKoenig, herzDame, herzAss]).suitCards).toBe(2);
  });

  it("vergleicht punktgleich über Farbe und höchste Karte", () => {
    expect(compareHands([herzAss, herzKoenig, herzDame], [pikSieben, karoSieben, kreuzSieben])).toBeGreaterThan(0);
    expect(compareHands([herzAss, herzKoenig, herzZwei], [herzAss, herzKoenig, pikKoenig])).toBeGreaterThan(0);
    expect(compareHands([herzAss, herzKoenig], [herzAss, herzKoenig])).toBe(0);
  });
});

describe("Geben", () => {
  it("gibt drei Karten je Person und eine offene Karte", () => {
    const dealt = dealRound(state(), 2_000);
    expect(dealt.players.map((player) => player.hand.length)).toEqual([3, 3, 3]);
    expect(dealt.discard).toHaveLength(1);
    expect(dealt.deck).toHaveLength(52 - 9 - 1);
    expect(dealt.phase).toBe("spiel");
    expect(cardsBalanced(dealt)).toBe(true);
  });

  it("legt keine Karte doppelt und verliert keine", () => {
    let played = dealRound(state(), 2_000);
    played = takeDiscard(played, played.players[0].id, played.players[0].hand[0].id, 3_000);
    played = drawFromDeck(played, played.players[1].id, 4_000);
    played = discardDrawn(played, played.players[1].id, played.players[1].hand[0].id, 5_000);
    expect(allCards(played)).toHaveLength(52);
    expect(new Set(allCards(played).map((entry) => entry.id)).size).toBe(52);
    expect(cardsBalanced(played)).toBe(true);
    expect(played.players.every((player) => player.hand.length === HAND_CARDS)).toBe(true);
  });

  it("lässt nur die Person am Zug handeln", () => {
    const dealt = dealRound(state(), 2_000);
    const other = dealt.players[1].id;
    expect(() => takeDiscard(dealt, other, dealt.players[1].hand[0].id, 3_000)).toThrow("Du bist nicht dran.");
    expect(() => knock(dealt, other, 3_000)).toThrow("Du bist nicht dran.");
  });
});

describe("Klopfen", () => {
  it("beendet die Runde erst nach einer Runde", () => {
    let played = dealRound(state(), 2_000);
    played = knock(played, played.players[0].id, 3_000);
    expect(played.phase).toBe("klopfen");
    expect(played.knockTurns).toBe(2);
    expect(played.result).toBeNull();

    played = takeDiscard(played, played.players[1].id, played.players[1].hand[0].id, 4_000);
    expect(played.phase).toBe("klopfen");
    expect(played.result).toBeNull();

    played = takeDiscard(played, played.players[2].id, played.players[2].hand[0].id, 5_000);
    expect(played.phase).toBe("aufdecken");
    expect(played.result).not.toBeNull();
    expect(played.result?.knockerId).toBe("p:nico");
  });

  it("gibt dem Schlechtesten einen Strich", () => {
    const built = withHands([
      [herzAss, herzKoenig, herzDame],
      [pikSieben, karoSieben, kreuzSieben],
      [pikKoenig, pikSieben, herzDame],
    ]);
    const done = reveal(built, 6_000);
    expect(done.players.find((player) => player.id === "p:lukas")?.strokes).toBe(1);
    expect(done.players.find((player) => player.id === "p:nico")?.strokes).toBe(0);
    expect(done.result?.loserIds).toEqual(["p:lukas"]);
  });

  it("vergibt bei Gleichstand auf dem letzten Platz keinen Strich", () => {
    // Alle drei haben 31 in ihrer Farbe – niemand verliert die Runde.
    const built = withHands([
      [herzAss, herzKoenig, herzDame],
      [pikAss, pikKoenig, pikDame],
      [karoAss, karoKoenig, karoDame],
    ]);
    const done = reveal(built, 6_000);
    expect(done.result?.loserIds).toEqual([]);
    expect(done.players.every((player) => player.strokes === 0)).toBe(true);
  });
});

describe("Fünf Striche und Wiedereinstieg", () => {
  it("wirft bei fünf Strichen aus dem Spiel", () => {
    const built = withHands(
      [
        [herzAss, herzKoenig, herzDame],
        [pikSieben, karoSieben, kreuzSieben],
        [pikKoenig, pikSieben, herzDame],
      ],
      [0, 0, MAX_STROKES - 1],
    );
    const done = reveal(built, 6_000);
    const lukas = done.players.find((player) => player.id === "p:lukas");
    expect(lukas?.strokes).toBe(MAX_STROKES);
    const out = done.players.filter((player) => player.strokes >= MAX_STROKES).map((player) => player.id);
    expect(out).toEqual(["p:lukas"]);
  });

  it("gibt nach einem Abbruch dieselbe Hand, ohne neu zu geben", () => {
    const dealt = dealRound(state(), 2_000);
    const before = schwimmenHand(dealt, "p:selina");
    const after = schwimmenHand(dealt, "p:selina");
    expect(after.cards.map((entry) => entry.id)).toEqual(before.cards.map((entry) => entry.id));
    expect(after.deckCount).toBe(before.deckCount);
    expect(after.phase).toBe("spiel");
  });

  it("teilt in der nächsten Runde nicht mehr an die ausgeschiedene Person", () => {
    const dealt = dealRound(
      withHands(
        [
          [herzAss, herzKoenig, herzDame],
          [pikSieben, karoSieben, kreuzSieben],
          [pikKoenig, pikSieben, herzDame],
        ],
        [0, 0, MAX_STROKES],
      ),
      6_000,
    );
    expect(dealt.players[2].hand).toHaveLength(0);
    expect(dealt.players.filter((player) => player.hand.length === HAND_CARDS)).toHaveLength(2);

    const next = nextRound({ ...dealt, phase: "aufdecken" }, 7_000);
    expect(next.phase).toBe("spiel");
    expect(next.players[2].hand).toHaveLength(0);
    expect(next.players.filter((player) => player.hand.length === HAND_CARDS)).toHaveLength(2);
    // 52 Karten bleiben im Spiel: die Karten der Ausgeschiedenen liegen im Stapel.
    expect(allCards(next)).toHaveLength(52);
  });
});

describe("Sichtbarkeit", () => {
  it("zeigt am TV keine Handkarten, solange gespielt wird", () => {
    const dealt = dealRound(state(), 2_000);
    const json = JSON.stringify(schwimmenView(dealt));
    for (const player of dealt.players) {
      for (const entry of player.hand) expect(json).not.toContain(entry.id);
    }
    expect(json).toContain("deckCount");
    expect(schwimmenView(dealt).reveal).toBeNull();
  });

  it("zeigt beim Aufdecken alle Karten der Runde", () => {
    const done = reveal(
      withHands([
        [herzAss, herzKoenig, herzDame],
        [pikSieben, karoSieben, kreuzSieben],
        [pikKoenig, pikSieben, herzDame],
      ]),
      6_000,
    );
    const view = schwimmenView(done);
    expect(view.reveal).toHaveLength(3);
    expect(view.reveal?.[0].score).toBe(31);
    expect(view.result?.loserIds).toEqual(["p:lukas"]);
  });

  it("weist fremde Plätze ab", () => {
    const dealt = dealRound(state(), 2_000);
    expect(() => schwimmenHand(dealt, "p:fremd")).toThrow("Du sitzt nicht an diesem Tisch.");
  });
});

it("endet auch nach einem verdeckten Zug mit dem Decken", () => {
  let state = createSchwimmen("7777", "seed-klopfen-ziehen", [
    { id: "a", name: "A" },
    { id: "b", name: "B" },
  ], 1);

  state = dealRound(state, 2);
  state = knock(state, state.players[state.turn].id, 3);
  const other = state.players[state.turn].id;
  state = drawFromDeck(state, other, 4);
  expect(state.phase).toBe("ziehen");

  const keep = state.players.find((player) => player.id === other)!.hand[0];
  state = discardDrawn(state, other, keep.id, 5);

  expect(state.phase).toBe("aufdecken");
  expect(schwimmenView(state).reveal).not.toBeNull();
  expect(state.result).not.toBeNull();
});
