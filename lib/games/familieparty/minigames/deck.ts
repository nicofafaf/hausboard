/**
 * Etappe 0 des Produktionsplans: das Deck.
 *
 * Der Katalog liefert Karten mit genau einem Modus. Diese Datei entscheidet
 * nur, welche Karte wann kommt – sie erfindet keine Namen, Orte oder Dauern.
 * Regeln: 2 Personen ohne Teamkarten, harte Duell-/Teamgarantien, erste Karte
 * frei und erklärbar, letzte Karte ein Duell, keine Wiederholung in drei
 * aufeinanderfolgenden Ziehungen.
 */
import { LEGACY_MINIGAMES, MINIGAME_CATALOG } from "./catalog";
import { ortsFotoVerfuegbar } from "./minigame-05-altstadt-wo-war-das";

export type FamilyDeckMode = "ffa" | "team" | "duel";

export interface FamilyDeckCard {
  id: string;
  mode: FamilyDeckMode;
  /** Eines der fünf erklärbarsten Spiele; nur die erste Karte darf daraus kommen. */
  firstFriendly?: boolean;
}

export interface FamilyDeckGuarantees {
  duels: number;
  teams: number;
}

export interface FamilyDeckInput {
  cards: readonly FamilyDeckCard[];
  rounds: number;
  players: number;
  /** Injizierbar für deterministische Tests. */
  random?: () => number;
  /** Etappe 0 zieht nur Legacy-Karten und prüft noch keine Team-/Duellquote. */
  enforceGuarantees?: boolean;
}

/** Garantien aus dem Produktionsplan (5/7/10/15/20 Runden). */
export function familyPartyDeckGuarantees(rounds: number, players: number): FamilyDeckGuarantees {
  const duels = rounds >= 20 ? 4 : rounds >= 15 ? 3 : rounds >= 10 ? 2 : rounds >= 5 ? 1 : 0;
  return { duels, teams: players >= 3 ? duels : 0 };
}

function pickOne<T>(items: readonly T[], random: () => number): T {
  const index = Math.min(items.length - 1, Math.max(0, Math.floor(random() * items.length)));
  return items[index];
}

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy;
}

function uniqueCards(cards: readonly FamilyDeckCard[]): FamilyDeckCard[] {
  const seen = new Set<string>();
  const unique: FamilyDeckCard[] = [];
  for (const card of cards) {
    if (seen.has(card.id)) continue;
    seen.add(card.id);
    unique.push(card);
  }
  return unique;
}

function countMode(cards: readonly FamilyDeckCard[], mode: FamilyDeckMode): number {
  return cards.filter((card) => card.mode === mode).length;
}

/**
 * Plant die Ziehung einer Partie. Wirft mit klarer Meldung, wenn der Katalog
 * die Garantien nicht hergibt, statt still eine Regel zu brechen.
 */
export function planFamilyPartyDeck(input: FamilyDeckInput): FamilyDeckCard[] {
  const random = input.random ?? Math.random;
  const { rounds, players } = input;
  if (!Number.isInteger(rounds) || rounds < 1) {
    throw new Error("Eine Partie braucht mindestens eine Runde.");
  }
  if (!Number.isInteger(players) || players < 2) {
    throw new Error("FamilieParty braucht mindestens zwei Personen.");
  }

  const cards = uniqueCards(input.cards);
  if (cards.length === 0) throw new Error("Der Kartenkatalog ist leer.");

  // Bei zwei Personen werden Teamkarten vor dem Ziehen entfernt.
  const pool = players === 2 ? cards.filter((card) => card.mode !== "team") : cards;
  if (countMode(pool, "ffa") === 0) {
    throw new Error("Das Deck braucht mindestens eine freie Karte (ffa).");
  }

  const guarantees = input.enforceGuarantees === false
    ? { duels: 0, teams: 0 }
    : familyPartyDeckGuarantees(rounds, players);
  if (countMode(pool, "duel") < guarantees.duels) {
    throw new Error(
      `Das Deck braucht ${guarantees.duels} Duelle, der Katalog hat ${countMode(pool, "duel")}.`,
    );
  }
  if (countMode(pool, "team") < guarantees.teams) {
    throw new Error(
      `Das Deck braucht ${guarantees.teams} Teamkarten, der Katalog hat ${countMode(pool, "team")}.`,
    );
  }

  // Erst die Modi auf die Slots legen, dann die Karten ziehen.
  const modes: FamilyDeckMode[] = Array.from({ length: rounds }, () => "ffa");
  let duelsLeft = guarantees.duels;
  let teamsLeft = guarantees.teams;

  // Die letzte Karte ist ein Duell, solange eines garantiert ist.
  if (rounds > 1 && duelsLeft > 0) {
    modes[rounds - 1] = "duel";
    duelsLeft -= 1;
  } else if (rounds > 1 && teamsLeft > 0) {
    modes[rounds - 1] = "team";
    teamsLeft -= 1;
  }

  const freeSlots = shuffle(
    Array.from({ length: Math.max(0, rounds - 2) }, (_, index) => index + 1),
    random,
  );
  let slotIndex = 0;
  for (let count = 0; count < duelsLeft; count += 1) {
    const slot = freeSlots[slotIndex];
    if (slot === undefined) break;
    modes[slot] = "duel";
    slotIndex += 1;
  }
  for (let count = 0; count < teamsLeft; count += 1) {
    const slot = freeSlots[slotIndex];
    if (slot === undefined) break;
    modes[slot] = "team";
    slotIndex += 1;
  }

  const picks: FamilyDeckCard[] = [];
  for (let index = 0; index < rounds; index += 1) {
    const mode = modes[index];
    const recent = new Set(picks.slice(-3).map((card) => card.id));
    let candidates = pool.filter((card) => card.mode === mode && !recent.has(card.id));

    if (index === 0) {
      const friendly = candidates.filter((card) => card.mode === "ffa" && card.firstFriendly);
      if (friendly.length > 0) candidates = friendly;
    }

    // Reicht der Pool für die Wiederholungssperre nicht, gilt der Modus vor der Sperre.
    if (candidates.length === 0) {
      candidates = pool.filter((card) => card.mode === mode);
    }
    if (candidates.length === 0) {
      throw new Error(`Keine Karte für den Modus „${mode}“ im Katalog.`);
    }
    picks.push(pickOne(candidates, random));
  }

  return picks;
}

/**
 * Etappe 0: Das Deck zieht ausschließlich die acht Legacy-Karten. Keine
 * unfertige Katalogkarte darf in einer Partie landen.
 */
export function planEtappe0Deck(input: Omit<FamilyDeckInput, "cards" | "enforceGuarantees">): FamilyDeckCard[] {
  const cards: FamilyDeckCard[] = LEGACY_MINIGAMES.map((game) => ({
    id: game.id,
    mode: "ffa",
  }));
  return planFamilyPartyDeck({ ...input, cards, enforceGuarantees: false });
}

/**
 * Die Karten, die Etappe 1 wirklich spielen kann: die fertigen Katalogkarten
 * mit genau dem Modus ihrer Karte. Bildkarten ohne lizenziertes Foto fallen
 * hier heraus und belegen kein Feld im Deck.
 */
export function implementedCatalogCards(): FamilyDeckCard[] {
  return MINIGAME_CATALOG.filter((game) => game.implemented)
    .filter((game) => game.id !== "karte-05-altstadt-wo-war-das" || ortsFotoVerfuegbar())
    .map((game) => ({ id: game.id, mode: game.mode }));
}

/**
 * Legacy-Karten plus die fertigen Katalogkarten. Seit Etappe 5 sind die ersten
 * Duellkarten fertig, deshalb greifen die Team- und Duellgarantien jetzt
 * wirklich: `planFamilyPartyDeck` zieht Duelle und Teamkarten nach Plan, statt
 * sie nur zu erlauben. Bei zwei Personen bleiben Teamkarten draußen.
 */
export function planEtappe1Deck(input: Omit<FamilyDeckInput, "cards" | "enforceGuarantees">): FamilyDeckCard[] {
  const cards: FamilyDeckCard[] = [
    ...LEGACY_MINIGAMES.map((game) => ({ id: game.id, mode: "ffa" as const })),
    ...implementedCatalogCards(),
  ];
  return planFamilyPartyDeck({ ...input, cards, enforceGuarantees: true });
}
