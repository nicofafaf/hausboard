/** TV-Kopplung: drei klare Schritte und warme Texte für jeden Zustand. */

export const PAIR_STEPS = [
  { number: 1, id: "code", label: "Code am TV zeigen" },
  { number: 2, id: "confirm", label: "Am Handy bestätigen" },
  { number: 3, id: "done", label: "Fertig" },
] as const;

export type PairStepNumber = 1 | 2 | 3;

export function pairStepNumber({ hasInput, done }: { hasInput: boolean; done: boolean }): PairStepNumber {
  if (done) return 3;
  return hasInput ? 2 : 1;
}

export function pairPhoneStep({ paired }: { paired: boolean }): PairStepNumber {
  return paired ? 3 : 1;
}

export type PairErrorKey = "empty" | "invalid" | "expired" | "no-code" | "offline" | "locked";

export const PAIR_ERROR_TEXT: Record<PairErrorKey, string> = {
  empty: "Der Code hat fünf Ziffern. Tippe alle ein.",
  invalid: "Der Code passt nicht. Tippe ihn neu ein.",
  expired: "Der Code ist abgelaufen – tippe den neuen ein, sobald er am TV steht.",
  "no-code": "Am TV steht kein Code. Öffne die Kopplung am Fernseher.",
  offline: "Keine Verbindung. Prüfe dein Netz und versuche es erneut.",
  locked: "Der TV ist für Gäste gesperrt. Ein Bewohner kann ihn freigeben.",
};

export type TvPairPresence = "code" | "paired" | "expired" | "no-code";

/** Was das Handy über den TV sagen kann, ohne den Code selbst zu kennen. */
export const PAIR_PRESENCE_TEXT: Record<TvPairPresence, string> = {
  code: "Der TV wartet auf deinen Code.",
  paired: "Der TV ist gekoppelt.",
  expired: "Der Code am TV ist abgelaufen.",
  "no-code": "Am TV ist gerade kein Code.",
};

const PAIR_HINT_TEXT: Record<TvPairPresence, string> = {
  code: "Der Code steht am Fernseher. Er gilt fünf Minuten.",
  paired: "Der TV ist schon gekoppelt – öffne die Fernbedienung auf dem gekoppelten Handy.",
  expired: "Am TV erscheint gleich ein neuer Code. Tippe ihn dann hier ein.",
  "no-code": "Öffne am Fernseher die Kopplung.",
};

/** Ein Satz, der in jedem Kopplungszustand sagt, was als Nächstes zu tun ist. */
export function pairHintFor(presence: TvPairPresence): string {
  return PAIR_HINT_TEXT[presence];
}

export function pairPresenceFor(input: {
  pairedCount: number;
  activeCodes: number;
  expiredCodes: number;
}): TvPairPresence {
  if (input.pairedCount > 0) return "paired";
  if (input.activeCodes > 0) return "code";
  if (input.expiredCodes > 0) return "expired";
  return "no-code";
}

/** Serverantwort oder Netzfehler in den passenden Zustand übersetzen. */
export function pairErrorForResponse(status: number, reason?: string | null): PairErrorKey {
  if (status === 0) return "offline";
  if (reason === "locked") return "locked";
  if (reason === "expired") return "expired";
  if (reason === "no-code") return "no-code";
  if (reason === "invalid") return "invalid";
  if (status === 400) return "invalid";
  if (status === 403) return "locked";
  return "no-code";
}

export type PairTvState = "loading" | "offline" | "no-code" | "forbidden" | "code" | "done";

export function pairTvState(input: {
  loading: boolean;
  error: boolean;
  offline: boolean;
  paired: boolean;
  hasCode: boolean;
  forbidden?: boolean;
}): PairTvState {
  if (input.forbidden) return "forbidden";
  if (input.loading) return "loading";
  if (input.offline) return "offline";
  if (input.error) return "no-code";
  if (input.paired) return "done";
  if (!input.hasCode) return "no-code";
  return "code";
}
