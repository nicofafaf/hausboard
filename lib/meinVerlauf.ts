/** Eigener Verlauf: nur die Zeilen der anlegenden Person, neueste zuerst. */
export type OwnEventKind = "task" | "confirm" | "box" | "duel";

export interface OwnEvent {
  id: string;
  at: string;
  kind: OwnEventKind;
  title: string;
  detail: string;
  points?: number;
}

export const OWN_KIND_LABEL: Record<OwnEventKind, string> = {
  task: "Aufgabe",
  confirm: "Bestätigung",
  box: "Kiste",
  duel: "Duell",
};

export function sortOwnEvents(events: OwnEvent[]): OwnEvent[] {
  return [...events].sort((a, b) =>
    a.at === b.at ? a.id.localeCompare(b.id) : b.at.localeCompare(a.at),
  );
}

export function ownEventWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
