/** Einstellungsschlüssel für das eine Kalender-Abo des Haushalts. */
export const CALENDAR_TOKEN_KEY = "calendar_feed_token";

/** Adresse, die Apple und Google abonnieren. */
export function calendarPath(token: string): string {
  return `/api/kalender/${token}.ics`;
}
