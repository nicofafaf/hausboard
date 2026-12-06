/**
 * Rollen und Zugriffsregeln – reine Funktionen, ohne Datenbank und ohne Cookie.
 * Server-Actions und Seiten benutzen dieselben Prädikate, damit die Prüfung
 * nicht nur in der Oberfläche passiert.
 */

export type Role = "ADMIN" | "FAMILY" | "GUEST";

export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: "Admin",
  FAMILY: "Familie",
  GUEST: "Gast",
};

export type FamilyViewer = {
  kind: "family";
  personId: string;
  name: string;
  role: "ADMIN" | "FAMILY";
  /** Vom Admin freigegeben, nicht aus dem Geburtsdatum abgeleitet. */
  adult: boolean;
};

export type GuestViewer = {
  kind: "guest";
  role: "GUEST";
  expiresAt: number;
  /** Stabile Kennung der Gast-Sitzung – Grundlage für den Spieler im Raum. */
  sessionId: string;
};

export type Viewer = FamilyViewer | GuestViewer;

export type FamilyActor = FamilyViewer | null;

export const FAMILY_SESSION_MS = 90 * 24 * 60 * 60 * 1000;
export const GUEST_CODE_MS = 6 * 60 * 60 * 1000;
export const GUEST_SESSION_MS = GUEST_CODE_MS;

/** Abgelaufen ist alles, dessen Zeitpunkt nicht mehr in der Zukunft liegt. */
export function isExpired(expiresAt: Date | number, now: number = Date.now()): boolean {
  const time = expiresAt instanceof Date ? expiresAt.getTime() : expiresAt;
  return !Number.isFinite(time) || time <= now;
}

/** Schreibrechte auf Familien-Daten: nur angemeldete Familienmitglieder. */
export function canEdit(viewer: FamilyActor | Viewer | null): boolean {
  return viewer?.kind === "family";
}

export function isAdmin(viewer: Viewer | null): boolean {
  return viewer?.kind === "family" && viewer.role === "ADMIN";
}

/** Spiele sind für Familie und Gäste gedacht – nie für Nicht-Angemeldete. */
export function canSeeGames(viewer: Viewer | null): boolean {
  return viewer !== null;
}

/**
 * Abendspiele (18+) sind ein eigener Bereich: nur Familie, nie Gäste, und nur
 * mit ausdrücklicher Admin-Freigabe. Die Prüfung passiert serverseitig.
 */
export function canSeeEveningGames(viewer: Viewer | null): viewer is FamilyViewer {
  return viewer?.kind === "family" && viewer.adult === true;
}

/** Private Bereiche sieht ausschließlich, wer ihnen zugeordnet ist – auch kein Admin. */
export function canSeeArea(
  area: { type: string; ownerIds: string[] },
  personId: string | null,
): boolean {
  if (area.type !== "PRIVATE") return true;
  return personId !== null && area.ownerIds.includes(personId);
}

/** Private Aufgaben ebenso; `ownerIds` sind die effektiven Besitzer der Aufgabe. */
export function canSeeTask(
  task: { scope: string; ownerIds: string[] },
  personId: string | null,
): boolean {
  if (task.scope !== "PRIVATE") return true;
  return personId !== null && task.ownerIds.includes(personId);
}

/** Erledigen darf nur, wer die Aufgabe sehen darf – Gäste nie. */
export function canCompleteTask(
  task: { scope: string; ownerIds: string[] },
  viewer: Viewer | null,
): boolean {
  if (!viewer || viewer.kind !== "family") return false;
  return canSeeTask(task, viewer.personId);
}

/**
 * Ein Gast-Token endet spätestens mit dem Gast-Code: sechs Stunden ab Erzeugung,
 * nie länger als der Code selbst.
 */
export function guestSessionEnd(codeExpiresAt: Date | number, now: number = Date.now()): number {
  const codeEnd = codeExpiresAt instanceof Date ? codeExpiresAt.getTime() : codeExpiresAt;
  return Math.min(codeEnd, now + GUEST_SESSION_MS);
}

// --- Bremse gegen Durchprobieren -------------------------------------------

export const MAX_CODE_ATTEMPTS = 3;
export const LOCK_MS = 60 * 1000;
export const ATTEMPT_WINDOW_MS = 10 * 60 * 1000;

export interface AttemptState {
  fails: number;
  firstFailAt: number;
  lockedUntil: number;
}

export function emptyAttemptState(): AttemptState {
  return { fails: 0, firstFailAt: 0, lockedUntil: 0 };
}

export function isLocked(state: AttemptState, now: number = Date.now()): boolean {
  return state.lockedUntil > now;
}

/**
 * Zählt einen Fehlversuch. Nach drei Fehlern innerhalb des Fensters wird für
 * eine Minute gesperrt; die Meldung bleibt dabei neutral.
 */
export function registerFailure(state: AttemptState, now: number = Date.now()): AttemptState {
  const withinWindow = now - state.firstFailAt <= ATTEMPT_WINDOW_MS;
  const fails = withinWindow ? state.fails + 1 : 1;
  const firstFailAt = withinWindow && state.firstFailAt > 0 ? state.firstFailAt : now;
  const lockedUntil = fails >= MAX_CODE_ATTEMPTS ? now + LOCK_MS : state.lockedUntil;
  return { fails, firstFailAt, lockedUntil };
}
