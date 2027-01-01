/**
 * W5 P8: Urlaub/Abwesenheit. Reine Regeln auf den bestehenden Pausen
 * (PersonPause): wer ist an einem Tag abwesend, welche ruhige Zeile steht
 * dafür am TV, und wer darf in dieser Zeit nicht erinnert werden.
 */
import type { DayKey } from "../date";

export const URLAUB_GRUENDE = ["VACATION", "SICK", "AWAY"] as const;
export type UrlaubGrund = (typeof URLAUB_GRUENDE)[number];

export const URLAUB_GRUND_LABEL: Record<UrlaubGrund, string> = {
  VACATION: "im Urlaub",
  SICK: "krank",
  AWAY: "unterwegs",
};

export interface UrlaubEintrag {
  personId: string;
  startsOn: DayKey;
  endsOn: DayKey | null;
  kind?: string | null;
}

export function urlaubGrundLabel(kind: string | null | undefined): string {
  if (kind === "SICK" || kind === "AWAY" || kind === "VACATION") return URLAUB_GRUND_LABEL[kind];
  return URLAUB_GRUND_LABEL.AWAY;
}

/** Gilt das Zeitfenster an diesem Tag? endsOn null = offen. */
export function zeitfensterAktiv(eintrag: UrlaubEintrag, dayKey: DayKey): boolean {
  return eintrag.startsOn <= dayKey && (eintrag.endsOn === null || eintrag.endsOn >= dayKey);
}

/** Abwesenheit (Urlaub, krank oder unterwegs) der Person an diesem Tag. */
export function abwesenheitAmTag<T extends UrlaubEintrag>(
  pausen: T[],
  personId: string,
  dayKey: DayKey,
): T | null {
  return pausen.find((pause) => pause.personId === personId && zeitfensterAktiv(pause, dayKey)) ?? null;
}

/** Ist die Person an diesem Tag abwesend? Dann keine Erinnerungen, nichts überfällig. */
export function imUrlaub(pausen: UrlaubEintrag[], personId: string, dayKey: DayKey): boolean {
  return abwesenheitAmTag(pausen, personId, dayKey) !== null;
}

export interface UrlaubZeile {
  id: string;
  name: string;
  kind: UrlaubGrund;
  label: string;
}

/** Ruhige Zeile „Name · im Urlaub" für alle, die an diesem Tag abwesend sind. */
export function urlaubZeilen(
  pausen: UrlaubEintrag[],
  personen: Array<{ id: string; name: string }>,
  dayKey: DayKey,
): UrlaubZeile[] {
  const out: UrlaubZeile[] = [];
  for (const person of personen) {
    const pause = abwesenheitAmTag(pausen, person.id, dayKey);
    if (!pause) continue;
    const kind: UrlaubGrund =
      pause.kind === "SICK" || pause.kind === "AWAY" || pause.kind === "VACATION" ? pause.kind : "AWAY";
    out.push({ id: person.id, name: person.name, kind, label: URLAUB_GRUND_LABEL[kind] });
  }
  return out;
}

/** Zeitraum kurz: „12.01. – 20.01." oder „ab 12.01." */
export function urlaubZeitraum(eintrag: Pick<UrlaubEintrag, "startsOn" | "endsOn">): string {
  const kurz = (tag: string) => `${tag.slice(8, 10)}.${tag.slice(5, 7)}.`;
  if (!eintrag.endsOn) return `ab ${kurz(eintrag.startsOn)}`;
  return `${kurz(eintrag.startsOn)}–${kurz(eintrag.endsOn)}`;
}

/** Keine Erinnerungen für Personen, die an diesem Tag abwesend sind. */
export function erinnerungErlaubt(pausen: UrlaubEintrag[], personId: string, dayKey: DayKey): boolean {
  return !imUrlaub(pausen, personId, dayKey);
}
