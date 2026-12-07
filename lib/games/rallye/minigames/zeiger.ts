/**
 * Zeiger stoppen: Ein Zeiger läuft über eine Skala, jede Person tippt genau
 * einmal. Wer am nächsten an der Mitte stoppt, gewinnt.
 *
 * Position und Zeitpunkt entstehen ausschließlich auf dem Server: Der Client
 * schickt nur „stop“, niemals eine Position oder Punkte. Das TV rechnet die
 * Anzeige zwischen zwei Eingaben weiter – der hier gelieferte Ausschlag und
 * die Richtung reichen dafür.
 */
import type { MinigameInput, MinigameModule, MinigamePlayer, MinigameResult } from "./framework";

export const ZEIGER_PERIOD_MS = 2_400;
export const ZEIGER_DURATION_MS = 10_000;

export interface ZeigerState {
  startedAt: number;
  /** Zufälliger Startversatz, damit nicht jede Runde gleich beginnt. */
  offsetMs: number;
  /** playerId → Position (-1 … 1) im Moment des Stopps, null = läuft noch. */
  stops: Record<string, number | null>;
}

/** Dreieckswelle von -1 bis 1 und zurück; eine volle Fahrt dauert eine Periode. */
export function zeigerPosition(elapsedMs: number): number {
  const phase = ((elapsedMs % ZEIGER_PERIOD_MS) + ZEIGER_PERIOD_MS) % ZEIGER_PERIOD_MS;
  const half = ZEIGER_PERIOD_MS / 2;
  return phase <= half ? -1 + (phase / half) * 2 : 1 - ((phase - half) / half) * 2;
}

export function zeigerPositionAt(state: ZeigerState, at: number): number {
  return zeigerPosition(at - state.startedAt + state.offsetMs);
}

function round(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function abweichung(position: number): number {
  return Math.round(Math.abs(position) * 100) / 100;
}

export const zeiger: MinigameModule<ZeigerState> = {
  id: "zeiger",
  title: "Zeiger stoppen",
  auftrag: "Tippe genau einmal, wenn der Zeiger in der Mitte ist. Am nächsten dran gewinnt.",
  durationMs: ZEIGER_DURATION_MS,

  start(players: MinigamePlayer[], random: () => number, now: number): ZeigerState {
    return {
      startedAt: now,
      offsetMs: Math.floor(random() * ZEIGER_PERIOD_MS),
      stops: Object.fromEntries(players.map((player) => [player.id, null])),
    };
  },

  aktion(state, playerId, input: MinigameInput, at: number): ZeigerState {
    if (input.kind !== "stop") return state;
    if (!(playerId in state.stops)) return state;
    if (state.stops[playerId] !== null) return state;
    return {
      ...state,
      stops: { ...state.stops, [playerId]: zeigerPositionAt(state, at) },
    };
  },

  anzeige(state, players, now) {
    return players
      .map((player) => {
        const stop = state.stops[player.id] ?? null;
        const position = stop ?? zeigerPositionAt(state, now);
        const velocity =
          stop === null ? zeigerPositionAt(state, now + 1) - position : 0;
        return {
          playerId: player.id,
          name: player.name,
          score: stop === null ? 0 : Math.round((1 - Math.abs(stop)) * 1000),
          label:
            stop === null
              ? "Zeiger läuft"
              : `${Math.round(Math.abs(stop) * 100)} % aus der Mitte`,
          position: round(position, 4),
          velocity: round(velocity, 6),
          stopped: stop !== null,
        };
      })
      .sort((a, b) => b.score - a.score);
  },

  auswerten(state, players): MinigameResult {
    const rows = players
      .map((player) => {
        const stop = state.stops[player.id] ?? null;
        const distance = stop === null ? null : abweichung(stop);
        return {
          playerId: player.id,
          name: player.name,
          score: stop === null ? 0 : Math.round((1 - Math.abs(stop)) * 1000),
          label:
            stop === null || distance === null
              ? "nicht gestoppt"
              : `${Math.round(Math.abs(stop) * 100)} % aus der Mitte`,
          valid: stop !== null,
        };
      })
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, "de"));
    const valid = rows.filter((row) => row.valid);
    const tiedTop =
      valid.length > 1 && valid[0].score === valid[1].score;
    return { id: "zeiger", title: "Zeiger stoppen", rows, tiedTop };
  },
};
