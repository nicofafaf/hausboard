/**
 * W6 P4: Wochenziel-Rückblick. Leise Regeln für den Sonntagsmoment und den
 * Fortschritt in der Wochenrückblick-Seite. Keine erfundenen Zahlen: alles
 * kommt aus dem Wochenziel (Setting) und den geschafften Aufgaben der Woche.
 */
import { weekdayIndex, type DayKey } from "../date";
import { fortschritt, ladeWochenziele } from "./wochenziel";
import { t, mitWerten } from "../i18n/sprache";
import type { Sprache } from "../i18n/texte";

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
  sprache: Sprache = "de",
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
      zustand: erreicht
        ? sprache === "en"
          ? t("en", "wochenziel.erreicht")
          : "Ziel erreicht"
        : f.offen === 1
          ? sprache === "en"
            ? t("en", "wochenziel.fehlt1")
            : "1 Aufgabe fehlt"
          : sprache === "en"
            ? mitWerten(t("en", "wochenziel.fehltN"), { n: f.offen })
            : `${f.offen} Aufgaben fehlen`,
    });
  }
  return zeilen;
}

/** Ruhiger Satz zum Rückblick: wer hat das Wochenziel erreicht? */
export function wochenzielSatz(zeilen: RueckblickPerson[], sprache: Sprache = "de"): string {
  const erreicht = zeilen.filter((zeile) => zeile.erreicht);
  const namen = erreicht.map((zeile) => zeile.name);
  const letzte = namen.pop();
  if (sprache === "en") {
    if (zeilen.length === 0) return t("en", "wochenziel.keins");
    if (erreicht.length === 0) return t("en", "wochenziel.niemand");
    const einer = (name: string) => mitWerten(t("en", "wochenziel.erreichtSatz"), { name });
    if (erreicht.length === zeilen.length) {
      return zeilen.length === 1 ? einer(erreicht[0].name) : t("en", "wochenziel.alle");
    }
    if (erreicht.length === 1) return einer(erreicht[0].name);
    return mitWerten(t("en", "wochenziel.mehrere"), { namen: `${namen.join(", ")} and ${letzte}` });
  }
  if (zeilen.length === 0) return "Kein Wochenziel gesetzt.";
  if (erreicht.length === 0) return "Diese Woche hat noch niemand das Wochenziel erreicht.";
  if (erreicht.length === zeilen.length) {
    return zeilen.length === 1
      ? `${erreicht[0].name} hat das Wochenziel erreicht.`
      : "Alle haben ihr Wochenziel erreicht.";
  }
  if (erreicht.length === 1) return `${erreicht[0].name} hat das Wochenziel erreicht.`;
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
  sprache: Sprache = "de",
): Promise<{ zeilen: RueckblickPerson[]; satz: string; erreicht: number }> {
  const ids = personen.map((person) => person.id);
  const ziele = await ladeWochenziele(ids);
  const zeilen = wochenzielZeilen(personen, ziele, sprache);
  return { zeilen, satz: wochenzielSatz(zeilen, sprache), erreicht: wochenzielErreicht(zeilen) };
}
