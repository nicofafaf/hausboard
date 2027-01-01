/**
 * W6 P4: Wochenziel-Rückblick. Leise Regeln für den Sonntagsmoment und den
 * Fortschritt in der Wochenrückblick-Seite. Keine erfundenen Zahlen: alles
 * kommt aus dem Wochenziel (Setting) und den geschafften Aufgaben der Woche.
 */
import { weekdayIndex, type DayKey } from "../date";
import { fortschritt, ladeWochenziele } from "./wochenziel";

/** Ab dieser Stunde (Ortszeit) erscheint der leise Sonntagsmoment. */
export const WOCHENZIEL_MOMENT_AB_STUNDE = 17;

export interface RueckblickPerson {
  id: string;
  name: string;
  /** Geschaffte Aufgaben der Woche. */
  geschafft: number;
  /** Ziel der Woche; 0 = kein Ziel. */
  ziel: number;
  /** 0–100, gedeckelt. */
  prozent: number;
  /** Ruhiger Text: „3 von 5“. */
  text: string;
  /** Ziel erreicht (nur bei gesetztem Ziel). */
  erreicht: boolean;
  /** Kurzer Zustandstext für die Zeile. */
  zustand: string;
}

export interface RueckblickEingabe {
  id: string;
  name: string;
  done: number;
}

/** Eine Zeile je Person mit gesetztem Ziel; Personen ohne Ziel bleiben außen vor. */
export function wochenzielZeilen(
  personen: RueckblickEingabe[],
  ziele: Record<string, number>,
): RueckblickPerson[] {
  const zeilen: RueckblickPerson[] = [];
  for (const person of personen) {
    const ziel = Math.max(0, Math.round(ziele[person.id] ?? 0));
    if (ziel <= 0) continue;
    const f = fortschritt(person.done, ziel);
    const erreicht = f.geschafft >= ziel;
    zeilen.push({
      id: person.id,
      name: person.name,
      geschafft: f.geschafft,
      ziel,
      prozent: f.prozent,
      text: f.text,
      erreicht,
      zustand: erreicht ? "Ziel erreicht" : f.offen === 1 ? "1 Aufgabe fehlt" : `${f.offen} Aufgaben fehlen`,
    });
  }
  return zeilen;
}

/** Ruhiger Satz zum Rückblick: wer hat das Wochenziel erreicht? */
export function wochenzielSatz(zeilen: RueckblickPerson[]): string {
  if (zeilen.length === 0) return "Kein Wochenziel gesetzt.";
  const erreicht = zeilen.filter((zeile) => zeile.erreicht);
  if (erreicht.length === 0) return "Diese Woche hat noch niemand das Wochenziel erreicht.";
  if (erreicht.length === zeilen.length) {
    return zeilen.length === 1
      ? `${erreicht[0].name} hat das Wochenziel erreicht.`
      : "Alle haben ihr Wochenziel erreicht.";
  }
  if (erreicht.length === 1) return `${erreicht[0].name} hat das Wochenziel erreicht.`;
  const namen = erreicht.map((zeile) => zeile.name);
  const letzte = namen.pop();
  return `${namen.join(", ")} und ${letzte} haben ihr Wochenziel erreicht.`;
}

/** Anzahl der erreichten Ziele. */
export function wochenzielErreicht(zeilen: RueckblickPerson[]): number {
  return zeilen.filter((zeile) => zeile.erreicht).length;
}

/** Leiser Sonntagsmoment: nur sonntags und ab 17 Uhr. */
export function sonntagMomentFaellig(dayKey: DayKey, stunde: number): boolean {
  if (!Number.isFinite(stunde)) return false;
  return weekdayIndex(dayKey) === 6 && stunde >= WOCHENZIEL_MOMENT_AB_STUNDE;
}

/** Speicher-Schlüssel des Momentes: einmal je Woche und Person-Kontext. */
export function momentSchluessel(weekKey: string): string {
  return `hausboard.wochenzielmoment.${weekKey}`;
}

/** Ziel-Fortschritt für den Rückblick einer Woche (Ziele aus den Einstellungen). */
export async function ladeWochenzielRueckblick(
  personen: RueckblickEingabe[],
): Promise<{ zeilen: RueckblickPerson[]; satz: string; erreicht: number }> {
  const ids = personen.map((person) => person.id);
  const ziele = await ladeWochenziele(ids);
  const zeilen = wochenzielZeilen(personen, ziele);
  return { zeilen, satz: wochenzielSatz(zeilen), erreicht: wochenzielErreicht(zeilen) };
}
