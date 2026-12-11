/**
 * Bestätigung erledigter Aufgaben. Reine Regeln, damit Ablauf und 24-Stunden-
 * Grenze ohne Datenbank prüfbar bleiben.
 *
 * - Gemeinsame Aufgabe: fertig melden → PENDING → jemand anderes bestätigt.
 * - Nach 24 Stunden ohne Bestätigung gilt sie automatisch als erledigt (AUTO).
 * - Zurückweisen setzt sie auf offen zurück, mit Grund.
 * - Private Aufgaben bestätigt der Besitzer selbst (CONFIRMED).
 */
import type { DayKey } from "../date";

export type CompletionStatus = "CONFIRMED" | "PENDING" | "REJECTED" | "AUTO";

export const CONFIRM_WINDOW_MS = 24 * 60 * 60 * 1000;

/** Zählt diese Erledigung für Punkte und Verlauf? */
export function isSettled(status: string | null | undefined): boolean {
  // Alte Zeilen ohne Status sind bestätigte Erledigungen.
  return status == null || status === "CONFIRMED" || status === "AUTO";
}

/** Wartet diese Erledigung noch auf eine zweite Person? */
export function isPending(status: string | null | undefined): boolean {
  return status === "PENDING";
}

/**
 * Bestätigen darf jedes andere Haushaltsmitglied – nie die meldende Person,
 * und nie bei privaten Bereichen.
 */
export function mayConfirm(input: {
  reporterId: string;
  viewerId: string;
  areaType: string;
  status: string;
}): boolean {
  if (input.areaType !== "SHARED") return false;
  if (input.status !== "PENDING") return false;
  return input.reporterId !== input.viewerId;
}

/** Ist die 24-Stunden-Frist abgelaufen? */
export function autoConfirmDue(
  reportedAt: string | null | undefined,
  now: number = Date.now(),
): boolean {
  if (!reportedAt) return false;
  const time = new Date(reportedAt).getTime();
  if (!Number.isFinite(time)) return false;
  return now - time >= CONFIRM_WINDOW_MS;
}

/** Joker verdient, wenn die Arbeit für eine andere Person gemacht wurde. */
export function earnsJoker(
  expectedAssigneeId: string | null | undefined,
  workerId: string,
): boolean {
  return Boolean(expectedAssigneeId) && expectedAssigneeId !== workerId;
}

/** „Nacharbeit: <Grund>“ – der Hinweis, den die Aufgabe danach trägt. */
export function rejectHint(reason: string): string {
  const clean = reason.trim().slice(0, 120);
  return clean ? `Nacharbeit: ${clean}` : "Nacharbeit";
}

export function statusLabel(status: string): string {
  if (status === "PENDING") return "wartet auf Bestätigung";
  if (status === "AUTO") return "ohne Bestätigung";
  if (status === "REJECTED") return "Nacharbeit";
  return "erledigt";
}

/** Kurzer Satz für die Bestätigen-Seite. */
export function pendingSinceLabel(reportedAt: string | null, now: number = Date.now()): string {
  if (!reportedAt) return "";
  const time = new Date(reportedAt).getTime();
  if (!Number.isFinite(time)) return "";
  const hours = Math.max(0, Math.floor((now - time) / 3_600_000));
  if (hours < 1) return "gerade gemeldet";
  if (hours === 1) return "seit 1 Stunde";
  return `seit ${hours} Stunden`;
}

/** Ablauf in Worten – für Tests und die ruhige Anzeige. */
export function confirmDeadline(reportedOn: DayKey, now: number = Date.now()): number {
  const start = new Date(`${reportedOn}T12:00:00Z`).getTime();
  return start + CONFIRM_WINDOW_MS - now;
}
