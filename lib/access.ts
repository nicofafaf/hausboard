/**
 * Rollen und Zugriffsregeln – reine Funktionen, ohne Datenbank und ohne Cookie.
 * Server-Actions und Seiten benutzen dieselben Prädikate, damit die Prüfung
 * nicht nur in der Oberfläche passiert.
 */

export type Role = "ADMIN" | "FAMILY" | "FRIEND" | "GUEST" | "TV";

export const ROLES: Role[] = ["ADMIN", "FAMILY", "FRIEND", "GUEST", "TV"];

export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: "Admin",
  FAMILY: "Familie",
  FRIEND: "Freund",
  GUEST: "Gast",
  TV: "TV",
};

export function normalizeRole(value: string | null | undefined): Role {
  const upper = String(value ?? "").toUpperCase();
  return (ROLES as string[]).includes(upper) ? (upper as Role) : "FAMILY";
}

export type FamilyViewer = {
  kind: "family";
  personId: string;
  name: string;
  role: Role;
  /** Vom Admin freigegeben, nicht aus dem Geburtsdatum abgeleitet. */
  adult: boolean;
  /** Zusatzschalter je Person. */
  canConfirm: boolean;
  earnsPoints: boolean;
  getsReminders: boolean;
  /** Nur GUEST: Ende des Zugangs als Zeitstempel. */
  expiresAt: number | null;
  /** Freiwilliges Foto als Daten-URL. */
  photo?: string | null;
  /** Ton bei Aktionen; null = Vorgabe (Handy an, TV aus). */
  soundOn?: boolean | null;
};

export type GuestViewer = {
  kind: "guest";
  role: "GUEST";
  expiresAt: number;
  /** Stabile Kennung der Gast-Sitzung – Grundlage für den Spieler im Raum. */
  sessionId: string;
  /** Nur Gäste mit Familien-Gastcode; kurzlebige Lobby-Gäste sehen nur ihre Rolle. */
  hasGuestCode?: boolean;
};

export type Viewer = FamilyViewer | GuestViewer;

export type FamilyActor = FamilyViewer | null;

/// Zuhause bleibt man 30 Tage angemeldet, auch auf demselben Gerät; TV ein halbes Jahr.
export const FAMILY_SESSION_MS = 30 * 24 * 60 * 60 * 1000;
export const REMEMBERED_SESSION_MS = FAMILY_SESSION_MS;
export const TV_SESSION_MS = 180 * 24 * 60 * 60 * 1000;
export const GUEST_CODE_MS = 6 * 60 * 60 * 1000;
export const GUEST_SESSION_MS = GUEST_CODE_MS;
export const GUEST_ACCESS_MS = 24 * 60 * 60 * 1000;
export const GUEST_DURATIONS = [1, 3, 7] as const;
export type GuestDuration = (typeof GUEST_DURATIONS)[number];

/** Ablauf für eine gewählte Dauer; 1 Tag ist die Vorgabe. */
export function guestEndFor(days: number, now: number = Date.now()): number {
  const safe = (GUEST_DURATIONS as readonly number[]).includes(days) ? days : 1;
  return now + safe * GUEST_ACCESS_MS;
}

/** Abgelaufen ist alles, dessen Zeitpunkt nicht mehr in der Zukunft liegt. */
export function isExpired(expiresAt: Date | number, now: number = Date.now()): boolean {
  const time = expiresAt instanceof Date ? expiresAt.getTime() : expiresAt;
  return !Number.isFinite(time) || time <= now;
}

/** Ein Gast-Zugang endet mit expiresAt; fehlt der Wert, ist er ungültig. */
export function isGuestExpired(
  role: string,
  expiresAt: Date | number | null,
  now: number = Date.now(),
): boolean {
  if (normalizeRole(role) !== "GUEST") return false;
  if (expiresAt === null) return true;
  return isExpired(expiresAt, now);
}

/**
 * Haushalt: nur aktive Bewohner mit Rolle ADMIN. Familie, Freunde, Gäste und
 * TV sind Gäste – sie dürfen TV bedienen und Spiele mitspielen, aber nicht im
 * Haushalt mitmachen.
 */
export function isHousehold(viewer: Viewer | null): viewer is FamilyViewer {
  return viewer?.kind === "family" && viewer.role === "ADMIN";
}

/** Schreibrechte auf Familien-Daten: nur Haushalt. */
export function canEdit(viewer: FamilyActor | Viewer | null): boolean {
  return isHousehold(viewer);
}

export function isAdmin(viewer: Viewer | null): boolean {
  return viewer?.kind === "family" && viewer.role === "ADMIN";
}

/** Aufgaben, Punkte, private Bereiche und Wochenansicht. */
export function canSeeTasks(viewer: Viewer | null): boolean {
  return isHousehold(viewer);
}

/** Bestätigen nur Haushalt und nur mit dem Schalter. */
export function canConfirm(viewer: Viewer | null): boolean {
  return isHousehold(viewer) && viewer.canConfirm;
}

/** Punkte nur Haushalt und nur mit dem Schalter. */
export function canEarnPoints(viewer: Viewer | null): boolean {
  return isHousehold(viewer) && viewer.earnsPoints;
}

/** Einstellungen, Figur und Kalender-Abo. */
export function canSeeSettings(viewer: Viewer | null): boolean {
  return isHousehold(viewer);
}

/** Einkauf schreiben: Haushalt. Freunde und Gäste lesen nur. */
export function canWriteShopping(viewer: Viewer | null): boolean {
  return isHousehold(viewer);
}

/** Personen und Rollen verwaltet nur der Admin. */
export function canManagePeople(viewer: Viewer | null): boolean {
  return isAdmin(viewer);
}

/** Nur die TV-Rolle darf die TV-Ansicht zeigen. */
export function canSeeTv(viewer: Viewer | null): boolean {
  return viewer?.kind === "family" && viewer.role === "TV";
}

/** Gäste sehen nur gemeinsame Bereiche auf Etage 0 und 1. */
export const GUEST_FLOORS = ["0", "1"] as const;

export function canGuestSeeFloor(floor: string): boolean {
  return (GUEST_FLOORS as readonly string[]).includes(floor);
}

/**
 * Gäste übernehmen keine Haushaltsaufgaben. Die Regel bleibt als eigene
 * Funktion stehen, damit Aufrufer und Tests dieselbe Antwort bekommen.
 */
export function canGuestTakeTask(
  _task: { scope: string },
  _area: { type: string; floor: string },
  _viewer: Viewer | null,
): boolean {
  return false;
}

/** Spiele sind für alle angemeldeten Personen gedacht. */
export function canSeeGames(viewer: Viewer | null): boolean {
  return viewer !== null;
}

/**
 * Abendspiele (18+) sind ein eigener Bereich: nur Haushalt, nie Gäste, und nur
 * mit ausdrücklicher Admin-Freigabe. Die Prüfung passiert serverseitig.
 */
export function canSeeEveningGames(viewer: Viewer | null): viewer is FamilyViewer {
  return isHousehold(viewer) && viewer.adult === true;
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

/** Erledigen darf nur der Haushalt, der die Aufgabe sehen darf. */
export function canCompleteTask(
  task: { scope: string; ownerIds: string[] },
  viewer: Viewer | null,
): boolean {
  if (!isHousehold(viewer)) return false;
  return canSeeTask(task, viewer.personId);
}

/**
 * Der letzte Admin bleibt Admin. Gilt für Herabstufen und Löschen.
 * `adminCount` zählt aktive Admins vor der Änderung.
 */
export function lastAdminError(params: {
  targetRole: string;
  nextRole?: string;
  adminCount: number;
}): string | null {
  const target = normalizeRole(params.targetRole);
  const next = params.nextRole === undefined ? null : normalizeRole(params.nextRole);
  if (target !== "ADMIN") return null;
  if (next === "ADMIN") return null;
  if (params.adminCount > 1) return null;
  return "Der letzte Admin bleibt Admin.";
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
