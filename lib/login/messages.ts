/** Warme Fehlersprache für die Anmeldung und den ersten Start. */
export const LOGIN_ERRORS = {
  wrong: "Der Code passt nicht. Nochmal?",
  locked: "Zu viele Versuche. warte bitte einen kurzen Moment.",
  loggedOut: "Du bist abgemeldet. Bis gleich.",
  choosePerson: "Wähle zuerst dein Gesicht aus.",
  offline: "Keine Verbindung. Prüfe dein Netz und versuche es nochmal.",
  generic: "Das hat gerade nicht geklappt. Versuche es nochmal.",
} as const;

export type LoginErrorKey = keyof typeof LOGIN_ERRORS;

/** Alte Adress-Parameter wie `?fehler=code` in warme Sprache übersetzen. */
export function loginMessageForError(raw: string | null | undefined): string | null {
  switch (raw) {
    case "code":
      return LOGIN_ERRORS.wrong;
    case "gesperrt":
      return LOGIN_ERRORS.locked;
    case "abgemeldet":
      return LOGIN_ERRORS.loggedOut;
    default:
      return null;
  }
}
