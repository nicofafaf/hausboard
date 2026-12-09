/**
 * Was der Bereich „Charaktere" zeigt: die echten Personen im Haus, ihre Figur
 * und die Punkte dieser Woche. Nur was in Snapshot und Punkte-Stand steht.
 */
import type { PauseRecord, PersonRecord } from "../types";
import type { PersonScore } from "../haushalt/scores";

export interface CharacterLine {
  id: string;
  name: string;
  roleLabel: string;
  /** true, wenn eine eigene Figur gespeichert ist. */
  hasFigure: boolean;
  /** Der gespeicherte Seed; null heißt: Initiale. */
  figureSeed: string | null;
  paused: boolean;
  weekPoints: number;
  isViewer: boolean;
  /** Ohne aktive Rotation – für Admins trotzdem bearbeitbar. */
  inactive: boolean;
}

export interface CharacterCard {
  id: string;
  title: string;
  value: string;
  unit: string;
  hint: string;
  href: string;
}

/** Rollen, wie sie im Datenmodell stehen. */
export function roleLabel(role: string): string {
  if (role === "ADMIN") return "Verwaltung";
  if (role === "GUEST") return "Gast";
  return "Familie";
}

/** Pause gilt am Stichtag, auch wenn sie offen endet. */
export function isPausedOn(pauses: PauseRecord[], personId: string, dayKey: string): boolean {
  return pauses.some(
    (pause) =>
      pause.personId === personId &&
      pause.startsOn <= dayKey &&
      (!pause.endsOn || pause.endsOn >= dayKey),
  );
}

export function characterLines(
  people: PersonRecord[],
  pauses: PauseRecord[],
  scores: PersonScore[],
  viewerId: string,
  dayKey: string,
  includeInactive = false,
): CharacterLine[] {
  const byPerson = new Map(scores.map((row) => [row.personId, row]));
  return people
    .filter((person) => includeInactive || person.active)
    .map((person) => ({
      id: person.id,
      name: person.name,
      roleLabel: roleLabel(person.role),
      hasFigure: Boolean(person.avatarSeed),
      figureSeed: person.avatarSeed ?? null,
      paused: isPausedOn(pauses, person.id, dayKey),
      weekPoints: byPerson.get(person.id)?.week ?? 0,
      isViewer: person.id === viewerId,
      inactive: !person.active,
    }));
}

export function characterCards(
  people: PersonRecord[],
  scores: PersonScore[],
  names: string[],
): CharacterCard[] {
  const active = people.filter((person) => person.active);
  const figures = active.filter((person) => Boolean(person.avatarSeed)).length;
  const week = scores.reduce((sum, row) => sum + row.week, 0);
  return [
    {
      id: "personen",
      title: "Personen",
      value: String(active.length),
      unit: "aktiv",
      hint: names.length > 0 ? names.join(" · ") : "Noch niemand eingetragen",
      href: "/einstellungen",
    },
    {
      id: "figuren",
      title: "Figuren",
      value: String(figures),
      unit: `von ${active.length}`,
      hint: figures === active.length ? "alle haben eine Figur" : "Rest zeigt die Initiale",
      href: "/figur",
    },
    {
      id: "punkte",
      title: "Punkte & Belohnungen",
      value: String(week),
      unit: "Punkte",
      hint: "diese Woche im Haus",
      href: "/verlauf",
    },
  ];
}
