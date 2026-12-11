/**
 * Papierkorb-Regel: 30 Tage aufbewahren, dann endgültig löschen.
 * Reine Funktionen – die Seiten und der Zeitplan nutzen dieselbe Grenze.
 */

export const TRASH_DAYS = 30;

export type TrashKind = "task" | "shopping" | "person";

export const TRASH_LABEL: Record<TrashKind, string> = {
  task: "Aufgabe",
  shopping: "Einkauf",
  person: "Person",
};

export function trashCutoff(now: Date = new Date(), days: number = TRASH_DAYS): Date {
  return new Date(now.getTime() - days * 86_400_000);
}

export function isTrashExpired(
  deletedAt: Date,
  now: Date = new Date(),
  days: number = TRASH_DAYS,
): boolean {
  return deletedAt.getTime() <= trashCutoff(now, days).getTime();
}

/** „heute“, „seit 1 Tag“, „seit 12 Tagen“. Nie negativ. */
export function trashSinceLabel(deletedAt: Date, now: Date = new Date()): string {
  const days = Math.max(0, Math.floor((now.getTime() - deletedAt.getTime()) / 86_400_000));
  if (days === 0) return "heute";
  if (days === 1) return "seit 1 Tag";
  return `seit ${days} Tagen`;
}

/** Restlaufzeit in Tagen, für die ruhige Zeile im Papierkorb. */
export function trashDaysLeft(
  deletedAt: Date,
  now: Date = new Date(),
  days: number = TRASH_DAYS,
): number {
  const end = deletedAt.getTime() + days * 86_400_000;
  return Math.max(0, Math.ceil((end - now.getTime()) / 86_400_000));
}
