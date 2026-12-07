/**
 * Schätzfrage: Eine Frage aus dem Haushalt, alle tippen eine Zahl, wer am
 * nächsten dran ist, gewinnt.
 *
 * Die Antwort verlässt den Server erst bei der Auflösung. Ein Client kann
 * deshalb nicht „nachschauen“ – und Punkte vergibt ohnehin nur der Server.
 */
import fragen from "../../../../data/schaetzfragen.json";
import type { MinigameInput, MinigameModule, MinigamePlayer, MinigameResult } from "./framework";

export interface Schaetzfrage {
  id: string;
  frage: string;
  einheit: string;
  antwort: number;
  hinweis?: string;
}

export const SCHAETZFRAGEN = (fragen as { fragen: Schaetzfrage[] }).fragen;
export const SCHAETZUNG_DURATION_MS = 30_000;
/** Grobe Grenze, damit keine absurden Werte durchrutschen. */
export const SCHAETZUNG_MAX = 1_000_000;

export interface SchaetzungState {
  frage: Schaetzfrage;
  /** playerId → letzte gültige Schätzung. */
  guesses: Record<string, number>;
}

export function schaetzungAbstand(guess: number, antwort: number): number {
  return Math.round(Math.abs(guess - antwort) * 100) / 100;
}

export function schaetzungPunkte(guess: number, antwort: number): number {
  // Höher ist besser: Ein Treffer ergibt 0 Abstand und damit den besten Wert.
  return -schaetzungAbstand(guess, antwort);
}

export const schaetzung: MinigameModule<SchaetzungState> = {
  id: "schaetzung",
  title: "Schätzfrage",
  auftrag: "Tippe eine Zahl – wer am nächsten an der richtigen Antwort ist, gewinnt.",
  durationMs: SCHAETZUNG_DURATION_MS,

  start(players: MinigamePlayer[], random: () => number): SchaetzungState {
    const index = Math.min(
      SCHAETZFRAGEN.length - 1,
      Math.max(0, Math.floor(random() * SCHAETZFRAGEN.length)),
    );
    void players;
    return { frage: SCHAETZFRAGEN[index], guesses: {} };
  },

  aktion(state, playerId, input: MinigameInput): SchaetzungState {
    if (input.kind !== "schaetzung") return state;
    const value = input.value;
    if (!Number.isFinite(value)) return state;
    const clamped = Math.max(-SCHAETZUNG_MAX, Math.min(SCHAETZUNG_MAX, value));
    return { ...state, guesses: { ...state.guesses, [playerId]: clamped } };
  },

  detail(state) {
    return state.frage.frage;
  },

  anzeige(state, players) {
    return players
      .map((player) => {
        const guess = state.guesses[player.id];
        return {
          playerId: player.id,
          name: player.name,
          score: guess === undefined ? 0 : schaetzungPunkte(guess, state.frage.antwort),
          label: guess === undefined ? "noch keine Zahl" : `${guess} ${state.frage.einheit}`,
          done: guess !== undefined,
        };
      })
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, "de"));
  },

  auswerten(state, players): MinigameResult {
    const rows = players
      .map((player) => {
        const guess = state.guesses[player.id];
        const answered = guess !== undefined;
        return {
          playerId: player.id,
          name: player.name,
          score: answered ? schaetzungPunkte(guess, state.frage.antwort) : 0,
          label: answered ? `${guess} ${state.frage.einheit}` : "keine Schätzung",
          valid: answered,
        };
      })
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, "de"));
    const valid = rows.filter((row) => row.valid);
    const tiedTop = valid.length > 1 && valid[0].score === valid[1].score;
    return {
      id: "schaetzung",
      title: "Schätzfrage",
      rows,
      tiedTop,
      loesung: `${state.frage.antwort} ${state.frage.einheit}`,
    };
  },
};
