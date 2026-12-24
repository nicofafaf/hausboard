/** Warme Fehlersprache für die Anmeldung und den ersten Start. */
export const LOGIN_ERRORS = {
  wrong: "Der Code passt nicht. Gib ihn neu ein.",
  locked: "Zu viele Versuche. Warte kurz und versuche es erneut.",
  loggedOut: "Du bist abgemeldet. Melde dich neu an.",
  choosePerson: "Wähle zuerst dein Gesicht aus.",
  offline: "Keine Verbindung. Prüfe dein Netz und versuche es erneut.",
  generic: "Das hat nicht geklappt. Versuche es erneut.",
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
