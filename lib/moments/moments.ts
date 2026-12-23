import { WEEK_TROPHY_STATUS } from "@/lib/mythic/schluss";

/**
 * Reine Bausteine für die großen Momente (Runde 27, Welle Y).
 * Sie erfinden keine Zahlen: alles kommt aus echten Ergebnissen oder bleibt
 * ehrlich leer (Wochenpokal ohne Datenquelle).
 */
export type MomentKind = "task" | "payout" | "sunday" | "trophy";

export interface MomentRow {
  label: string;
  value: string;
}

export interface MomentData {
  kind: MomentKind;
  kicker: string;
  title: string;
  text?: string;
  /** Zählwert; fehlt bei ehrlich leeren Momenten. */
  value?: number;
  unit?: string;
  rows?: MomentRow[];
  closeLabel: string;
  /** Ruhig leer: kein erfundener Wert, kein Zählwerk. */
  empty?: boolean;
}

function pluralPunkte(points: number): string {
  return points === 1 ? "Punkt" : "Punkte";
}

function euro(cents: number): string {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 2,
  }).format(cents / 100);
}

/** Aufgabe erledigt: Punkte und Taler sichtbar gutgeschrieben. */
export function taskMoment(input: {
  title: string;
  points: number;
  taler: number;
  pending?: boolean;
}): MomentData {
  const pending = Boolean(input.pending) || input.points <= 0;
  return {
    kind: "task",
    kicker: pending ? "Aufgabe gemeldet" : "Aufgabe erledigt",
    title: input.title,
    value: Math.max(0, Math.round(input.points)),
    unit: pluralPunkte(Math.max(0, Math.round(input.points))),
    text: pending
      ? "Sobald jemand bestätigt, werden die Punkte gebucht."
      : "Gutgeschrieben für euren Haushalt.",
    rows: [
      {
        label: "Punkte",
        value: input.points > 0 ? `+${input.points} ${pluralPunkte(input.points)} gutgeschrieben` : "Wartet auf Bestätigung",
      },
      {
        label: "Taler",
        value: input.taler > 0 ? `+${input.taler} Taler gutgeschrieben` : "Keine Gutschrift",
      },
    ],
    closeLabel: "Weiter",
  };
}

/** Taler-Auszahlung und Wochenabschluss: hochzählende Zahl, ruhiger Abschluss. */
export function payoutMoment(input: {
  weekKey: string;
  totalCreditedTaler: number;
  totalPoints: number;
  bonusTaler: number;
  bonusSentence: string;
  creditedNow?: number;
}): MomentData {
  const kw = input.weekKey.split("-W")[1] ?? input.weekKey;
  const total = Math.max(0, Math.round(input.totalCreditedTaler));
  return {
    kind: "payout",
    kicker: `Taler-Auszahlung · KW ${kw}`,
    title: "Woche abgeschlossen.",
    value: total,
    unit: "Taler gutgeschrieben",
    text: input.bonusSentence,
    rows: [
      {
        label: "Punkte",
        value: `${Math.max(0, Math.round(input.totalPoints))} ${pluralPunkte(input.totalPoints)}`,
      },
      {
        label: "Gemeinsamer Bonus",
        value: input.bonusTaler > 0 ? `+${input.bonusTaler} Taler` : "Kein Bonus",
      },
    ],
    closeLabel: "Zum Rückblick",
  };
}

/** Sonntagsritual: Taler und Budget in einem klaren Abschluss. */
export function sundayMoment(input: {
  weekKey: string;
  totalCreditedTaler: number;
  budgetCents: number;
  bonusTaler: number;
}): MomentData {
  const kw = input.weekKey.split("-W")[1] ?? input.weekKey;
  const total = Math.max(0, Math.round(input.totalCreditedTaler));
  const budgetCents = Math.max(0, Math.round(input.budgetCents));
  return {
    kind: "sunday",
    kicker: `Sonntagsritual · KW ${kw}`,
    title: "Dein Sonntag ist fertig.",
    value: total,
    unit: "Taler gutgeschrieben",
    text: "Taler und Budget sind gebucht. Die neue Woche kann beginnen.",
    rows: [
      {
        label: "Essensbudget",
        value: budgetCents > 0 ? `${euro(budgetCents)} pro Woche` : "Kein Budget gesetzt",
      },
      {
        label: "Gemeinsamer Bonus",
        value: input.bonusTaler > 0 ? `+${input.bonusTaler} Taler` : "Kein Bonus",
      },
    ],
    closeLabel: "Fertig",
  };
}

/** Wochenpokal: eigener Moment, ohne Datenquelle ehrlich offen. */
export function weekTrophyMoment(
  data: { weekKey: string; winnerName: string; points: number } | null,
): MomentData {
  if (!data) {
    return {
      kind: "trophy",
      kicker: "Wochenpokal",
      title: "Noch offen.",
      text: WEEK_TROPHY_STATUS.sentence,
      empty: true,
      closeLabel: "Schließen",
    };
  }
  return {
    kind: "trophy",
    kicker: `Wochenpokal · ${data.weekKey}`,
    title: `${data.winnerName} holt den Pokal.`,
    value: Math.max(0, Math.round(data.points)),
    unit: pluralPunkte(data.points),
    text: "Die beste Woche im Haushalt.",
    closeLabel: "Schließen",
  };
}
