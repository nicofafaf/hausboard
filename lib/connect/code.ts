/**
 * Verbinden mit Runden-Codes: reine Regeln für Code, Rolle und Texte.
 * Ohne Datenbank, ohne Cookie und ohne DOM – dadurch überall und einzeln prüfbar.
 *
 * Jede laufende Runde (Activity-Partie, Spielrunde, TV-Fernbedienung, Bühne,
 * Erinnerung, Zug) bekommt einen frischen vierstelligen Code. Der Code gilt
 * nur für diese eine Runde und bestimmt selbst das Ziel am Handy.
 */

export const CONNECT_CODE_LENGTH = 4;
export const CONNECT_COOKIE = "hausboard_connect";
/** Jedes Handy führt sein eigenes Bindungstoken mit; das Cookie bleibt als Rückfallweg. */
export const CONNECT_TOKEN_HEADER = "x-hb-connect-token";

/** So lange lebt ein Runden-Code höchstens (die Runde endet meist früher). */
export const CONNECT_CODE_TTL_MS = 6 * 60 * 60 * 1000;
/** Lebende TV-Flächen melden sich regelmäßig; ohne Lebenszeichen verfällt ihr Code. */
export const CONNECT_LIVE_TTL_MS = 2 * 60 * 1000;
export const CONNECT_COOKIE_MAX_AGE = 6 * 60 * 60;

export type ConnectKind = "activity" | "spiel" | "remote" | "kopfgeld" | "nullstunde" | "schwarzmarkt";

export type ConnectContext =
  | "activity"
  | "kopfgeld"
  | "nullstunde"
  | "schwarzmarkt"
  | "spiel"
  | "auto"
  | "remote"
  | "buehne"
  | "erinnerung"
  | "zug"
  | "live";

export const CONNECT_CONTEXTS: readonly ConnectContext[] = [
  "activity",
  "kopfgeld",
  "nullstunde",
  "schwarzmarkt",
  "spiel",
  "auto",
  "remote",
  "buehne",
  "erinnerung",
  "zug",
  "live",
];

export function isConnectContext(value: unknown): value is ConnectContext {
  return typeof value === "string" && (CONNECT_CONTEXTS as readonly string[]).includes(value);
}

/** Welche Aufgabe hat das verbundene Handy? Die Runde bestimmt die Rolle. */
export type ConnectRole = "activity" | "spieler" | "zuschauer" | "fernbedienung";

export const CONNECT_ROLE_LABEL: Record<ConnectRole, string> = {
  activity: "Activity",
  spieler: "Spieler",
  zuschauer: "Zuschauer",
  fernbedienung: "Fernbedienung",
};

export const CONNECT_TITLE: Record<ConnectContext, string> = {
  activity: "Activity",
  kopfgeld: "Kopfgeld",
  nullstunde: "Nullstunde",
  schwarzmarkt: "Schwarzmarkt",
  spiel: "Spielrunde",
  auto: "Spielrunde",
  remote: "Fernbedienung",
  buehne: "Bühne",
  erinnerung: "Erinnerung",
  zug: "Wochenzug",
  live: "TV",
};

/** Nur Ziffern, höchstens vier – Leerzeichen und Striche fallen weg. */
export function normalizeConnectCode(raw: string): string {
  return String(raw ?? "").replace(/\D/g, "").slice(0, CONNECT_CODE_LENGTH);
}

export function isConnectCode(value: string): boolean {
  return /^\d{4}$/.test(value);
}

export type ConnectErrorKey =
  | "empty"
  | "incomplete"
  | "invalid"
  | "expired"
  | "ended"
  | "full"
  | "running"
  | "locked"
  | "offline"
  | "unauthenticated";

export const CONNECT_ERROR_TEXT: Record<ConnectErrorKey, string> = {
  empty: "Gib den Code vom TV ein.",
  incomplete: "Der Code hat vier Ziffern. Tippe alle ein.",
  invalid: "Der Code passt nicht. Prüfe den Code am TV.",
  expired: "Der Code ist abgelaufen. Der TV zeigt jetzt einen neuen Code.",
  ended: "Die Runde ist beendet. Der TV zeigt jetzt einen neuen Code.",
  full: "Die Lobby ist voll.",
  running: "Warte, bis die Runde zu Ende ist.",
  locked: "Der TV ist für Gäste gesperrt. Ein Bewohner kann ihn freigeben.",
  offline: "Keine Verbindung. Prüfe dein Netz und versuche es erneut.",
  unauthenticated: "Melde dich zuerst an.",
};

export type ConnectErrorReason = "invalid" | "expired" | "ended" | "full" | "running" | "locked" | "unauthenticated";

export function connectErrorReason(status: number, reason?: string | null): ConnectErrorKey {
  if (reason === "locked") return "locked";
  if (reason === "ended") return "ended";
  if (reason === "full") return "full";
  if (reason === "running") return "running";
  if (reason === "expired") return "expired";
  if (reason === "invalid") return "invalid";
  if (reason === "unauthenticated") return "unauthenticated";
  if (status === 0) return "offline";
  if (status === 401) return "unauthenticated";
  if (status === 403) return "locked";
  if (status === 410) return "expired";
  return "invalid";
}

/** Darf dieses Handy mit diesem Ziel verbunden werden? Gäste bleiben Gäste. */
export function connectAccess(
  kind: ConnectKind,
  role: string | null | undefined,
  guestControl: boolean,
): "ok" | "locked" {
  if (kind !== "remote") return "ok";
  if (role === "ADMIN") return "ok";
  if (role === "FAMILY" || role === "FRIEND" || role === "GUEST") {
    return guestControl ? "ok" : "locked";
  }
  return "locked";
}

/** Gäste-Sitzungen (ohne Familienkonto) bekommen beim Spiel den stillen Namen. */
export function connectTargetHref(
  target: string,
  kind: ConnectKind,
  viewerKind: "family" | "guest",
): string {
  if (viewerKind !== "guest" || kind !== "spiel") return target;
  if (target.includes("name=")) return target;
  return `${target}${target.includes("?") ? "&" : "?"}name=Gast`;
}
