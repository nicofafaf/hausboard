/** Schnelltippen: zehn Sekunden, wer am häufigsten tippt, gewinnt. */
import type { MinigameInput, MinigameModule, MinigamePlayer, MinigameResult } from "./framework";

export interface SchnelltippenState {
  taps: Record<string, number>;
}

export const schnelltippen: MinigameModule<SchnelltippenState> = {
  id: "schnelltippen",
  title: "Schnelltippen",
  auftrag: "Tippe zehn Sekunden lang so oft du kannst. Der größte Daumen gewinnt.",
  durationMs: 10_000,

  start(players: MinigamePlayer[]): SchnelltippenState {
    return { taps: Object.fromEntries(players.map((player) => [player.id, 0])) };
  },

  aktion(state, playerId, input: MinigameInput): SchnelltippenState {
    if (input.kind !== "tap") return state;
    return { taps: { ...state.taps, [playerId]: (state.taps[playerId] ?? 0) + 1 } };
  },

  anzeige(state, players) {
    return players
      .map((player) => ({
        playerId: player.id,
        name: player.name,
        score: state.taps[player.id] ?? 0,
        label: `${state.taps[player.id] ?? 0} Tipper`,
      }))
      .sort((a, b) => b.score - a.score);
  },

  auswerten(state, players): MinigameResult {
    const rows = players
      .map((player) => ({
        playerId: player.id,
        name: player.name,
        score: state.taps[player.id] ?? 0,
        label: `${state.taps[player.id] ?? 0} Tipper`,
      }))
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, "de"));
    const tiedTop = rows.length > 1 && rows[0].score === rows[1].score;
    return { id: "schnelltippen", title: "Schnelltippen", rows, tiedTop };
  },
};
