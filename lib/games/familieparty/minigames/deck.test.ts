import { describe, expect, it } from "vitest";
import {
  familyPartyDeckGuarantees,
  implementedCatalogCards,
  planEtappe0Deck,
  planEtappe1Deck,
  planFamilyPartyDeck,
  type FamilyDeckCard,
} from "./deck";
import { LEGACY_MINIGAMES, MINIGAME_CATALOG } from "./catalog";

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

  it("zieht in Etappe 1 die sechs fertigen Karten und die acht Legacy-Karten", () => {
    const fertig = implementedCatalogCards();
    expect(fertig.map((card) => card.id).sort()).toEqual(
      MINIGAME_CATALOG.filter((game) => game.implemented)
        .map((game) => game.id)
        .sort(),
    );
    // Jede fertige Karte trägt den Modus ihrer Katalogkarte – auch „team“.
    for (const card of fertig) {
      expect(card.mode, card.id).toBe(MINIGAME_CATALOG.find((game) => game.id === card.id)?.mode);
    }

    const erlaubt = new Set<string>([
      ...LEGACY_MINIGAMES.map((game) => game.id),
      ...fertig.map((card) => card.id),
    ]);
    for (let run = 0; run < 2_000; run += 1) {
      const deck = planEtappe1Deck({ rounds: 6, players: 4 });
      expect(deck).toHaveLength(6);
      for (const card of deck) expect(erlaubt.has(card.id), card.id).toBe(true);
      // Jede Karte belegt genau ihr eigenes Feld: keine Karte steht für zwei Spiele.
      for (const card of deck) {
        const treffer = MINIGAME_CATALOG.filter((game) => game.id === card.id);
        expect(treffer.length, card.id).toBeLessThanOrEqual(1);
      }
      for (let index = 3; index < deck.length; index += 1) {
        expect(deck.slice(index - 3, index).map((card) => card.id)).not.toContain(deck[index].id);
      }
    }
  });

  it("hält jede fertige Karte im Deck erreichbar und keine doppelt", () => {
    const ids = implementedCatalogCards().map((card) => card.id);
    // Die Bildkarte steht nur im Deck, solange ein lizenziertes Foto vorliegt.
    expect(ids.includes("karte-05-altstadt-wo-war-das")).toBe(true);
    const seen = new Set<string>();
    for (let run = 0; run < 2_000; run += 1) {
      for (const card of planEtappe1Deck({ rounds: 6, players: 4 })) seen.add(card.id);
    }
    const modus = (id: string) => MINIGAME_CATALOG.find((game) => game.id === id)?.mode;
    // Seit es Duellkarten gibt, greifen die Garantien: Team- und Duellkarten
    // sind erreichbar, nicht nur die freien Karten.
    for (const id of ids) expect(seen.has(id), id).toBe(true);
    expect(ids.filter((id) => modus(id) === "team")).toHaveLength(10);
    expect(ids.filter((id) => modus(id) === "duel")).toHaveLength(8);
  });

  it("deckt den vollständigen Katalog: 12 frei, 10 Team, 8 Duell", () => {
    const katalog = MINIGAME_CATALOG.map((game) => ({ id: game.id, mode: game.mode, implemented: game.implemented }));
    expect(katalog.filter((card) => card.mode === "ffa")).toHaveLength(12);
    expect(katalog.filter((card) => card.mode === "team")).toHaveLength(10);
    expect(katalog.filter((card) => card.mode === "duel")).toHaveLength(8);
    expect(katalog.every((card) => card.implemented)).toBe(true);
    // Das Deck zieht alle 30 – ohne Legacy-Karten, die dieselben Ideen doppeln.
    const ids = implementedCatalogCards().map((card) => card.id);
    expect(ids).toHaveLength(30);
    expect(ids.some((id) => LEGACY_MINIGAMES.some((game) => game.id === id))).toBe(false);
  });

  it("greift jetzt wirklich: Team- und Duellkarten werden nach Plan gezogen", () => {
    for (const rounds of [5, 7, 10, 15, 20]) {
      const guarantees = familyPartyDeckGuarantees(rounds, 4);
      for (const seed of [1, 7, 42]) {
        const deck = planEtappe1Deck({ rounds, players: 4, random: seeded(seed) });
        expect(deck, `${rounds} Runden, Seed ${seed}`).toHaveLength(rounds);
        expect(deck.filter((card) => card.mode === "duel"), `${rounds}/${seed}`).toHaveLength(
          guarantees.duels,
        );
        expect(deck.filter((card) => card.mode === "team"), `${rounds}/${seed}`).toHaveLength(
          guarantees.teams,
        );
        // Die letzte Karte ist ein Duell, die erste bleibt frei und erklärbar.
        expect(deck[deck.length - 1].mode, `${rounds}/${seed}`).toBe("duel");
        expect(deck[0].mode, `${rounds}/${seed}`).toBe("ffa");
        // Gezogen werden nur echte, fertige Karten – Katalog oder Legacy.
        for (const card of deck) {
          const katalog = MINIGAME_CATALOG.find((game) => game.id === card.id);
          const legacy = LEGACY_MINIGAMES.find((game) => game.id === card.id);
          expect(katalog?.implemented ?? legacy?.implemented, card.id).toBe(true);
          expect(card.mode, card.id).toBe(katalog ? katalog.mode : "ffa");
        }
      }
    }

    // Zwei Personen: Duelle ja, Teamkarten nein.
    for (const seed of [3, 11]) {
      const deck = planEtappe1Deck({ rounds: 10, players: 2, random: seeded(seed) });
      expect(deck.filter((card) => card.mode === "team")).toHaveLength(0);
      expect(deck.filter((card) => card.mode === "duel")).toHaveLength(2);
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
