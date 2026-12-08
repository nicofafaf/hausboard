import { describe, expect, it } from "vitest";
import {
  familyPartyDeckGuarantees,
  planEtappe0Deck,
  planFamilyPartyDeck,
  type FamilyDeckCard,
} from "./deck";
import { LEGACY_MINIGAMES } from "./catalog";

function fixture(): FamilyDeckCard[] {
  return [
    ...Array.from({ length: 12 }, (_, index) => ({
      id: `ffa-${index + 1}`,
      mode: "ffa" as const,
      firstFriendly: index < 5,
    })),
    ...Array.from({ length: 10 }, (_, index) => ({
      id: `team-${index + 1}`,
      mode: "team" as const,
    })),
    ...Array.from({ length: 8 }, (_, index) => ({
      id: `duel-${index + 1}`,
      mode: "duel" as const,
    })),
  ];
}

function seeded(seed: number): () => number {
  let value = seed;
  return () => {
    value = (value * 1664525 + 1013904223) % 4294967296;
    return value / 4294967296;
  };
}

describe("FamilieParty – Deck (Etappe 0)", () => {
  it("garantiert die Werte aus dem Produktionsplan", () => {
    expect(familyPartyDeckGuarantees(5, 4)).toEqual({ duels: 1, teams: 1 });
    expect(familyPartyDeckGuarantees(7, 4)).toEqual({ duels: 1, teams: 1 });
    expect(familyPartyDeckGuarantees(10, 4)).toEqual({ duels: 2, teams: 2 });
    expect(familyPartyDeckGuarantees(15, 4)).toEqual({ duels: 3, teams: 3 });
    expect(familyPartyDeckGuarantees(20, 4)).toEqual({ duels: 4, teams: 4 });
    expect(familyPartyDeckGuarantees(10, 2)).toEqual({ duels: 2, teams: 0 });
  });

  it("zieht für 5, 7, 10, 15 und 20 Runden genau die geplante Länge", () => {
    for (const rounds of [5, 7, 10, 15, 20]) {
      const deck = planFamilyPartyDeck({ cards: fixture(), rounds, players: 4, random: seeded(7) });
      expect(deck, `${rounds} Runden`).toHaveLength(rounds);
    }
  });

  it("hält die Duell- und Teamgarantien ein", () => {
    for (const rounds of [5, 7, 10, 15, 20]) {
      const deck = planFamilyPartyDeck({ cards: fixture(), rounds, players: 4, random: seeded(11) });
      const guarantees = familyPartyDeckGuarantees(rounds, 4);
      expect(deck.filter((card) => card.mode === "duel")).toHaveLength(guarantees.duels);
      expect(deck.filter((card) => card.mode === "team")).toHaveLength(guarantees.teams);
    }
  });

  it("beginnt frei und erklärbar und endet mit einem Duell", () => {
    const deck = planFamilyPartyDeck({ cards: fixture(), rounds: 10, players: 4, random: seeded(3) });
    expect(deck[0].mode).toBe("ffa");
    expect(deck[0].firstFriendly).toBe(true);
    expect(deck[deck.length - 1].mode).toBe("duel");
  });

  it("zieht bei zwei Personen keine Teamkarte", () => {
    const deck = planFamilyPartyDeck({ cards: fixture(), rounds: 20, players: 2, random: seeded(5) });
    expect(deck.some((card) => card.mode === "team")).toBe(false);
    expect(deck.filter((card) => card.mode === "duel")).toHaveLength(4);
  });

  it("wertet Teamkarten bei drei Personen als Teamkarten", () => {
    const deck = planFamilyPartyDeck({ cards: fixture(), rounds: 10, players: 3, random: seeded(9) });
    expect(deck.filter((card) => card.mode === "team")).toHaveLength(2);
    expect(deck.filter((card) => card.mode === "duel")).toHaveLength(2);
  });

  it("wiederholt keine Karte in drei aufeinanderfolgenden Ziehungen", () => {
    for (const seed of [1, 2, 42, 99]) {
      const deck = planFamilyPartyDeck({ cards: fixture(), rounds: 20, players: 4, random: seeded(seed) });
      for (let index = 3; index < deck.length; index += 1) {
        const recent = deck.slice(index - 3, index).map((card) => card.id);
        expect(recent, `Seed ${seed}, Position ${index}`).not.toContain(deck[index].id);
      }
    }
  });

  it("ist mit demselben Zufallsstrom deterministisch", () => {
    const one = planFamilyPartyDeck({ cards: fixture(), rounds: 15, players: 4, random: seeded(123) });
    const two = planFamilyPartyDeck({ cards: fixture(), rounds: 15, players: 4, random: seeded(123) });
    expect(one.map((card) => card.id)).toEqual(two.map((card) => card.id));
  });

  it("funktioniert mit einer einzigen Runde", () => {
    const deck = planFamilyPartyDeck({ cards: fixture(), rounds: 1, players: 4, random: seeded(1) });
    expect(deck).toHaveLength(1);
    expect(deck[0].mode).toBe("ffa");
    expect(deck[0].firstFriendly).toBe(true);
  });

  it("zieht in Etappe 0 in 10.000 Läufen nur Legacy-Karten", () => {
    const legacy = new Set<string>(LEGACY_MINIGAMES.map((game) => game.id));
    for (let run = 0; run < 10_000; run += 1) {
      const deck = planEtappe0Deck({ rounds: 5, players: 4 });
      expect(deck).toHaveLength(5);
      for (const card of deck) expect(legacy.has(card.id), card.id).toBe(true);
      for (let index = 3; index < deck.length; index += 1) {
        expect(deck.slice(index - 3, index).map((card) => card.id)).not.toContain(deck[index].id);
      }
    }
  });

  it("bricht mit klarer Meldung ab, wenn der Katalog die Garantien nicht hergibt", () => {
    const noDuel = fixture().filter((card) => card.mode !== "duel");
    expect(() =>
      planFamilyPartyDeck({ cards: noDuel, rounds: 10, players: 4, random: seeded(1) }),
    ).toThrow(/Duelle/);

    const noTeam = fixture().filter((card) => card.mode !== "team");
    expect(() =>
      planFamilyPartyDeck({ cards: noTeam, rounds: 5, players: 4, random: seeded(1) }),
    ).toThrow(/Teamkarten/);

    expect(() =>
      planFamilyPartyDeck({ cards: [], rounds: 5, players: 4, random: seeded(1) }),
    ).toThrow(/leer/);
  });
});
