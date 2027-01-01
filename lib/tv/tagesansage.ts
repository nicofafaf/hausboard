/**
 * W4 P2: Kurze, große Ansage-Zeile am TV. Sie nennt genau eine Sache des
 * Tages: eine überfällige Aufgabe, den Müll oder den Spielabend. Reine
 * Funktion, damit die Reihenfolge und die Sätze testbar bleiben.
 */
import type { FigurWerte } from "@/lib/figur";

export type TagesansageArt = "ueberfaellig" | "muell" | "spielabend" | "ruhe";

export interface Tagesansage {
  art: TagesansageArt;
  /** Genau dieser kurze Satz steht groß am TV. */
  text: string;
  personId: string | null;
  personName: string | null;
  figur: FigurWerte;
}

export interface TagesansageAufgabe {
  title: string;
  personId: string | null;
  personName: string | null;
}

export interface TagesansageMuell {
  when: "heute" | "morgen";
  kinds: string;
  personId: string | null;
  personName: string | null;
}

export interface TagesansageInput {
  ueberfaellig: TagesansageAufgabe[];
  muell: TagesansageMuell | null;
  spielabend: boolean;
  figurFuer: (personId: string | null) => FigurWerte;
}

/** Freitag und Samstag gelten als Spielabend (bisheriger Stand). */
export function istSpielabend(weekdayIndex: number): boolean {
  return weekdayIndex === 4 || weekdayIndex === 5;
}

/** W5 P3: Spielabend nach dem eingestellten Wochentag (0 = Montag). */
export function istSpielabendTag(weekdayIndex: number, tage: readonly number[]): boolean {
  return tage.includes(weekdayIndex);
}

export function buildTagesansage(input: TagesansageInput): Tagesansage {
  // 1. Überfällige Aufgabe, bevorzugt eine mit betroffener Person.
  if (input.ueberfaellig.length > 0) {
    const first = input.ueberfaellig.find((task) => task.personId) ?? input.ueberfaellig[0];
    return {
      art: "ueberfaellig",
      text: `Überfällig: ${first.title}`,
      personId: first.personId,
      personName: first.personName,
      figur: input.figurFuer(first.personId),
    };
  }
  // 2. Müll heute, sonst morgen.
  if (input.muell) {
    const when = input.muell.when === "heute" ? "heute" : "morgen";
    return {
      art: "muell",
      text: `Müll ${when}: ${input.muell.kinds}`,
      personId: input.muell.personId,
      personName: input.muell.personName,
      figur: input.figurFuer(input.muell.personId),
    };
  }
  // 3. Spielabend.
  if (input.spielabend) {
    return {
      art: "spielabend",
      text: "Spielabend heute",
      personId: null,
      personName: null,
      figur: input.figurFuer(null),
    };
  }
  return {
    art: "ruhe",
    text: "Heute ist nichts offen.",
    personId: null,
    personName: null,
    figur: input.figurFuer(null),
  };
}
