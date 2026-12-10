/**
 * Auszeichnungen der Siegerehrung.
 *
 * Gleichstandsregel: Alle Personen mit demselben Bestwert teilen sich die
 * Auszeichnung. Gibt es keinen positiven Bestwert (z. B. niemand hat eine
 * Karte gespielt), entfällt die Auszeichnung. So bekommt niemand einen Preis
 * für „0 von 0“.
 */
export type FamiliePartyAuszeichnungId =
  | "schluessel"
  | "taler"
  | "duelle"
  | "karten"
  | "strecke"
  | "comeback";

export interface FamiliePartyAuszeichnungKandidat {
  playerId: string;
  name: string;
  keys: number;
  coins: number;
  duelWins: number;
  handCards: number;
  distance: number;
  comeback: number;
}

export interface FamiliePartyAuszeichnung {
  id: FamiliePartyAuszeichnungId;
  title: string;
  subtitle: string;
  winnerIds: string[];
  winnerNames: string[];
  value: number;
  unit: string;
}

type WertKey = "keys" | "coins" | "duelWins" | "handCards" | "distance" | "comeback";

interface Definition {
  id: FamiliePartyAuszeichnungId;
  title: string;
  subtitle: string;
  unit: string;
  key: WertKey;
}

const DEFINITIONEN: readonly Definition[] = [
  {
    id: "schluessel",
    title: "Meiste Schlüssel",
    subtitle: "Die meisten Schlüssel im Gepäck.",
    unit: "Schlüssel",
    key: "keys",
  },
  {
    id: "taler",
    title: "Meiste Taler",
    subtitle: "Der größte Talerbeutel am Ende.",
    unit: "Taler",
    key: "coins",
  },
  {
    id: "duelle",
    title: "Meiste Duelle gewonnen",
    subtitle: "Die meisten Duelle für sich entschieden.",
    unit: "Duelle",
    key: "duelWins",
  },
  {
    id: "karten",
    title: "Meiste Karten gespielt",
    subtitle: "Die meisten Handkarten ausgespielt.",
    unit: "Karten",
    key: "handCards",
  },
  {
    id: "strecke",
    title: "Weiteste Strecke",
    subtitle: "Die meisten Felder zurückgelegt.",
    unit: "Felder",
    key: "distance",
  },
  {
    id: "comeback",
    title: "Bester Comeback",
    subtitle: "Den größten Rückstand aufgeholt.",
    unit: "Taler aufgeholt",
    key: "comeback",
  },
];

export function berechneAuszeichnungen(
  rows: readonly FamiliePartyAuszeichnungKandidat[],
): FamiliePartyAuszeichnung[] {
  if (rows.length === 0) return [];
  return DEFINITIONEN.flatMap((definition) => {
    const bestwert = Math.max(...rows.map((row) => row[definition.key]));
    if (!Number.isFinite(bestwert) || bestwert <= 0) return [];
    const winners = rows.filter((row) => row[definition.key] === bestwert);
    return [
      {
        id: definition.id,
        title: definition.title,
        subtitle: definition.subtitle,
        winnerIds: winners.map((row) => row.playerId),
        winnerNames: winners.map((row) => row.name),
        value: bestwert,
        unit: definition.unit,
      },
    ];
  });
}
