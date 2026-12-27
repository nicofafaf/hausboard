/**
 * Reine Regeln der TV-Kopplung: Cookiename, 180 Tage Laufzeit und der Viewer,
 * den ein gültiges Geräte-Token ergibt. Ohne Datenbank und ohne Cookie, damit
 * die Regeln testbar bleiben.
 */
import { isExpired, TV_SESSION_MS, type FamilyViewer } from "../access";

export const TV_COOKIE = "hausboard_tv";

/**
 * Der Wohnzimmer-Bildschirm öffnet ohne Anmeldung. Ohne Geräte-Cookie und ohne
 * TV-Rolle gilt dieser feste TV-Zugang: er bedient nur TV-Flächen, nie
 * Haushalt, Verwaltung oder persönliche Bereiche.
 */
export const ANONYMOUS_TV_ID = "tv:offen";

/** Cookie nur für den Server; im Browser nie lesbar. */
export const TV_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: "lax" as const,
  path: "/",
};

/** 180 Tage in Sekunden, wie sie ein Cookie als maxAge erwartet. */
export const TV_COOKIE_MAX_AGE = Math.floor(TV_SESSION_MS / 1000);

export type TvDeviceSession = {
  id: string;
  role: string;
  personId: string | null;
  expiresAt: Date;
};

/**
 * Ein Geräte-Token gilt nur, wenn es die Rolle TV trägt, an keine Person
 * gebunden ist und noch nicht abgelaufen ist. Es ergibt ausschließlich einen
 * TV-Viewer: kein Admin, kein Haushalt, keine persönlichen Aufgaben.
 */
/** Reiner TV-Zugang für normale Browser ohne Anmeldung. */
export function anonymousTvViewer(): FamilyViewer {
  return {
    kind: "family",
    personId: ANONYMOUS_TV_ID,
    name: "TV",
    role: "TV",
    adult: false,
    canConfirm: false,
    earnsPoints: false,
    getsReminders: false,
    expiresAt: null,
    photo: null,
    soundOn: false,
  };
}

export function tvViewerFor(
  session: TvDeviceSession,
  now: number = Date.now(),
): FamilyViewer | null {
  if (session.role !== "TV") return null;
  if (session.personId !== null) return null;
  if (isExpired(session.expiresAt, now)) return null;

  return {
    kind: "family",
    personId: `tv:${session.id}`,
    name: "TV",
    role: "TV",
    adult: false,
    canConfirm: false,
    earnsPoints: false,
    getsReminders: false,
    expiresAt: null,
    photo: null,
    soundOn: false,
  };
}
