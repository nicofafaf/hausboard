/**
 * W5 P1: Timer am TV. Reine Regeln ohne Uhr und ohne Browser: der Countdown
 * rechnet immer aus einem festen Endzeitpunkt (kein Drift), Start, Pause, Neu
 * und Auswahl sind reine Übergänge auf dem Zustand.
 */
export type TimerArt = "aufgabe" | "spiel";
export type TimerPhase = "idle" | "running" | "paused" | "done";
export type TimerMinute = 5 | 10 | 15 | 20 | 30;

export const TIMER_ARTEN: readonly { id: TimerArt; label: string }[] = [
  { id: "aufgabe", label: "Aufgabe" },
  { id: "spiel", label: "Spiel" },
];

export const TIMER_MINUTEN: readonly TimerMinute[] = [5, 10, 15, 20, 30];

export const TIMER_STANDARD_MINUTE: TimerMinute = 10;

export function timerLabel(art: TimerArt): string {
  return art === "spiel" ? "Spiel" : "Aufgabe";
}

export function timerArtLabel(art: TimerArt): string {
  return timerLabel(art);
}

export interface TimerState {
  art: TimerArt;
  minutes: TimerMinute;
  phase: TimerPhase;
  /** Rest in Millisekunden beim letzten Stand. */
  restMs: number;
  /** Absoluter Endzeitpunkt, nur beim Laufen gesetzt. */
  endsAt: number | null;
}

export function timerStart(art: TimerArt = "aufgabe", minutes: TimerMinute = TIMER_STANDARD_MINUTE): TimerState {
  return {
    art,
    minutes,
    phase: "idle",
    restMs: minutes * 60_000,
    endsAt: null,
  };
}

/** Restzeit zum Zeitpunkt now; beim Laufen aus endsAt, sonst der gemerkte Rest. */
export function timerRest(state: TimerState, now: number): number {
  if (state.phase === "running" && state.endsAt !== null) {
    return Math.max(0, state.endsAt - now);
  }
  return Math.max(0, state.restMs);
}

/** OK: Start oder Pause. Aus „fertig" startet der Timer mit voller Zeit neu. */
export function timerToggle(state: TimerState, now: number): TimerState {
  if (state.phase === "running") {
    return { ...state, phase: "paused", restMs: timerRest(state, now), endsAt: null };
  }
  if (state.phase === "idle" || state.phase === "paused") {
    const rest = state.phase === "idle" ? state.minutes * 60_000 : Math.max(1, state.restMs);
    return { ...state, phase: "running", restMs: rest, endsAt: now + rest };
  }
  const voll = state.minutes * 60_000;
  return { ...state, phase: "running", restMs: voll, endsAt: now + voll };
}

/** Uhr-Takt: läuft die Zeit ab, wird der Timer „fertig". */
export function timerTick(state: TimerState, now: number): TimerState {
  if (state.phase !== "running") return state;
  const rest = timerRest(state, now);
  if (rest <= 0) {
    return { ...state, phase: "done", restMs: 0, endsAt: null };
  }
  if (rest === state.restMs) return state;
  return { ...state, restMs: rest };
}

/** Neu/Zurück: zurück auf Anfang mit der gewählten Zeit. */
export function timerReset(state: TimerState): TimerState {
  return { ...state, phase: "idle", restMs: state.minutes * 60_000, endsAt: null };
}

/** Minutenwahl (nur solange nicht läuft) – setzt ruhig auf Anfang zurück. */
export function timerWaehleMinute(state: TimerState, minutes: TimerMinute): TimerState {
  if (state.phase === "running") return state;
  if (state.minutes === minutes && state.phase === "idle") return state;
  return { ...state, minutes, phase: "idle", restMs: minutes * 60_000, endsAt: null };
}

export function timerNaechsteMinute(state: TimerState, direction: 1 | -1): TimerState {
  const index = TIMER_MINUTEN.indexOf(state.minutes);
  const next = TIMER_MINUTEN[(index + direction + TIMER_MINUTEN.length) % TIMER_MINUTEN.length]!;
  return timerWaehleMinute(state, next);
}

/** Artwechsel (Aufgabe/Spiel) – setzt ruhig auf Anfang zurück. */
export function timerWaehleArt(state: TimerState, art: TimerArt): TimerState {
  if (state.phase === "running") return state;
  if (state.art === art && state.phase === "idle") return state;
  return { ...state, art, phase: "idle", restMs: state.minutes * 60_000, endsAt: null };
}

export function timerAndereArt(state: TimerState): TimerState {
  return timerWaehleArt(state, state.art === "aufgabe" ? "spiel" : "aufgabe");
}

/** „MM:SS"; angebrochene Sekunden werden aufgerundet, nie negativ. */
export function formatiereZeit(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/** Anteil für die ruhige Fortschrittlinie (0 … 1). */
export function timerAnteil(state: TimerState, now: number): number {
  const voll = state.minutes * 60_000;
  if (voll <= 0) return 0;
  return Math.min(1, Math.max(0, timerRest(state, now) / voll));
}

export const TIMER_TON_NOTEN: readonly { freq: number; at: number; ms: number }[] = [
  { freq: 440, at: 0, ms: 240 },
  { freq: 587, at: 0.26, ms: 420 },
];

export const TIMER_TON_GAIN = 0.03;
