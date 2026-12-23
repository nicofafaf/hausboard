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
  empty: "Bitte alle sechs Ziffern eintippen. Der Code steht am Fernseher.",
  invalid: "Der Code passt nicht. Nochmal?",
  expired: "Der Code ist abgelaufen. Der TV zeigt gleich einen neuen.",
  "no-code": "Am TV ist gerade kein Code. Frag jemanden am Fernseher oder warte einen Moment.",
  offline: "Keine Verbindung. Prüfe dein Netz und versuche es nochmal.",
  locked: "Gäste dürfen den TV gerade nicht steuern. Ein Bewohner kann es erlauben.",
};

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
