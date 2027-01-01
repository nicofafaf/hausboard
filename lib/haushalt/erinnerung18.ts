/**
 * W5 P5: Erinnerung um 18 Uhr. Ein kurzer Push für die offenen Aufgaben des
 * Tages, abschaltbar je Person, höchstens ein Eintrag pro Person und Tag.
 * Reine Regeln ohne Datenbank; Versand und „einmal pro Tag“ liegen in
 * lib/push/erinnerung18Send.ts.
 */
import type { PushDraft } from "../push/notifications";

/** 18:00 in Europe/Berlin, als Minuten seit Mitternacht. */
export const ERINNERUNG_STUNDE = 18;
export const ERINNERUNG_MINUTE = ERINNERUNG_STUNDE * 60;
/** Zehn Minuten Spielraum, damit ein Minuten-Takt nichts verpasst. */
export const ERINNERUNG_FENSTER_MINUTEN = 10;

/** Schlüssel für PushRun: ein Eintrag pro Person und Tag. */
export function erinnerungSchluessel(dayKey: string, personId: string): string {
  return `erinnerung18:${dayKey}:${personId}`;
}

/** Wahr im Zeitfenster ab 18:00 (zehn Minuten). */
export function istErinnerungZeit(minuteOfDay: number): boolean {
  return minuteOfDay >= ERINNERUNG_MINUTE && minuteOfDay < ERINNERUNG_MINUTE + ERINNERUNG_FENSTER_MINUTEN;
}

/** Je Person abschaltbar; ohne Eintrag gilt die Erinnerung als an. */
export function erinnerungErlaubt(pref: { erinnerung18?: boolean | null } | null | undefined): boolean {
  return pref?.erinnerung18 !== false;
}

/** Fällig nur im Zeitfenster, wenn erlaubt und heute noch nicht gesendet. */
export function erinnerungFaellig(
  pref: { erinnerung18?: boolean | null } | null | undefined,
  minuteOfDay: number,
  bereitsGesendet: boolean,
): boolean {
  if (bereitsGesendet) return false;
  if (!erinnerungErlaubt(pref)) return false;
  return istErinnerungZeit(minuteOfDay);
}

/** Offene Aufgaben des Tages: Titel ohne leere oder heute erledigte Einträge. */
export function offeneAufgabenDesTages(
  aufgaben: Array<{ title: string; completedInPeriod?: boolean }>,
): string[] {
  return aufgaben
    .filter((aufgabe) => !aufgabe.completedInPeriod)
    .map((aufgabe) => aufgabe.title.trim())
    .filter(Boolean);
}

function titelListe(titel: string[]): string {
  const sauber = titel.slice(0, 2);
  const rest = titel.length - sauber.length;
  const liste = sauber.join(", ");
  return rest > 0 ? `${liste} +${rest} weitere` : liste;
}

/** Kurzer Text: „Noch 2 offen: Bad putzen, Müll rausbringen.“ – ohne Emojis. */
export function erinnerungPushText(titel: string[]): string | null {
  const sauber = titel.map((titel) => titel.trim()).filter(Boolean);
  if (sauber.length === 0) return null;
  const zahl = sauber.length === 1 ? "1 Aufgabe" : `${sauber.length} Aufgaben`;
  return `Noch ${zahl} offen: ${titelListe(sauber)}.`;
}

/** Fertige Nachricht für eine Person – oder null, wenn nichts offen ist. */
export function erinnerungDraft(titel: string[], dayKey: string): PushDraft | null {
  const body = erinnerungPushText(titel);
  if (!body) return null;
  return {
    kind: "tasks",
    title: "HausBoard",
    body,
    tag: `hb-erinnerung18-${dayKey}`,
    url: "/meine",
  };
}
