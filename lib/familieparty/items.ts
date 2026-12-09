import type { FamiliePartyItemDefinition, FamiliePartyItemId } from "../games/types";

/**
 * Der Shop ist fest: neun Gegenstände, feste Preise, keine Zufallsangebote.
 * Taler bezahlen alles; Schlüssel sind kein Zahlungsmittel.
 */
export const FAMILIE_PARTY_ITEMS: readonly FamiliePartyItemDefinition[] = [
  {
    id: "fahrkarte",
    name: "Fahrkarte",
    price: 5,
    effect: "Bewegung ohne Wurf",
    description: "Drei Felder weiter, ohne zu würfeln.",
  },
  {
    id: "taschenlampe",
    name: "Taschenlampe",
    price: 5,
    effect: "Nachtsicht und nächste Abkürzung",
    description: "Am Bukowski-Nachtfeld gibt es 3 Taler Bonus und die nächste Abkürzung wird sichtbar.",
  },
  {
    id: "glueckswuerfel",
    name: "Glückswürfel",
    price: 8,
    effect: "Wurf 1 bis 10 wählbar",
    description: "Einmal einen Wurf zwischen 1 und 10 selbst wählen.",
  },
  {
    id: "funkgeraet",
    name: "Funkgerät",
    price: 9,
    effect: "Eine Nachricht an eine Person",
    description: "Schick genau eine kurze Nachricht an eine Mitspieler-Person.",
  },
  {
    id: "bootsschluessel",
    name: "Bootsschlüssel",
    price: 10,
    effect: "Abkürzung über den Neckarsteg",
    description: "Vom linken Ufer direkt zum Hauptbahnhof.",
  },
  {
    id: "brezel",
    name: "Brezel",
    price: 12,
    effect: "+1 Wurf",
    description: "Nach dem Feld gibt es einen zusätzlichen Wurf.",
  },
  {
    id: "stadtplan",
    name: "Stadtplan",
    price: 12,
    effect: "Abzweigung wählen",
    description: "Beim nächsten Weg entscheiden: Hauptweg oder Abkürzung.",
  },
  {
    id: "bukowski",
    name: "Bukowski-Armband",
    price: 7,
    effect: "Begegnung ausweichen, nachts mindestens 3",
    description: "Weicht einer Begegnung aus; am Nachtfeld zählt jeder Wurf mindestens 3.",
  },
  {
    id: "schleusenmarke",
    name: "Schleusen-Marke",
    price: 15,
    effect: "Einlass an der Schleuse",
    description: "Einmal Einlass an der Schleuse Horkheim, plus 5 Taler. Der zweite Finalversuch bringt zusätzlich 5 Taler.",
  },
] as const;

export const FAMILIE_PARTY_ITEM_IDS = FAMILIE_PARTY_ITEMS.map((item) => item.id);

export function familiePartyItem(id: string): FamiliePartyItemDefinition | null {
  return FAMILIE_PARTY_ITEMS.find((item) => item.id === id) ?? null;
}

export function isFamiliePartyItemId(value: string): value is FamiliePartyItemId {
  return FAMILIE_PARTY_ITEMS.some((item) => item.id === value);
}

export function familiePartyItemName(id: FamiliePartyItemId): string {
  return familiePartyItem(id)?.name ?? "Unbekannter Gegenstand";
}

export function familiePartyItemPrice(id: FamiliePartyItemId): number {
  return familiePartyItem(id)?.price ?? 0;
}
