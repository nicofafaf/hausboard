/**
 * Wippe: fünfzehn Sekunden die eigene Wippe in der Mitte halten.
 *
 * Jede Person hat eine eigene Wippe. Die Position ist serverseitig; das TV
 * rechnet nur die Anzeige zwischen zwei Eingaben weiter. Punkte zählen die
 * Sekunden, in denen die Wippe mittig steht (|Position| ≤ 0,2).
 */
import type { MinigameInput, MinigameModule, MinigamePlayer, MinigameResult } from "./framework";

export interface WippeBoard {
  p: number;
  v: number;
  centerMs: number;
  lastAt: number;
}

export interface WippeState {
  boards: Record<string, WippeBoard>;
}

export const WIPPE_CENTER = 0.2;
export const WIPPE_THRUST = 1.25;

function advance(board: WippeBoard, now: number): void {
  const dt = Math.max(0, (now - board.lastAt) / 1000);
  if (dt === 0) return;
  board.lastAt = now;
  board.p += board.v * dt;
  board.v *= Math.exp(-0.55 * dt);
  if (board.p > 1) {
    board.p = 1;
    board.v = -Math.abs(board.v) * 0.7;
  } else if (board.p < -1) {
    board.p = -1;
    board.v = Math.abs(board.v) * 0.7;
  }
  if (Math.abs(board.p) <= WIPPE_CENTER) board.centerMs += dt * 1000;
}

export const wippe: MinigameModule<WippeState> = {
  id: "wippe",
  title: "Wippe",
  auftrag: "Halte den Balken in der Mitte: links und rechts tippen, nicht kippen.",
  durationMs: 15_000,

  start(players: MinigamePlayer[], random: () => number, now: number): WippeState {
    const boards: Record<string, WippeBoard> = {};
    for (const player of players) {
      boards[player.id] = {
        p: (random() - 0.5) * 0.5,
        v: (random() - 0.5) * 0.4,
        centerMs: 0,
        lastAt: now,
      };
    }
    return { boards };
  },

  aktion(state, playerId, input: MinigameInput, at: number): WippeState {
    const board = state.boards[playerId];
    if (!board) return state;
    const next: WippeState = { boards: { ...state.boards, [playerId]: { ...board } } };
    const own = next.boards[playerId];
    advance(own, at);

    if (input.kind === "left") own.v = -WIPPE_THRUST;
    else if (input.kind === "right") own.v = WIPPE_THRUST;
    else if (input.kind === "tilt") {
      const value = Math.max(-1, Math.min(1, input.value));
      own.v = Math.max(-WIPPE_THRUST * 1.4, Math.min(WIPPE_THRUST * 1.4, own.v + value * 0.9));
    }
    return next;
  },

  anzeige(state, players, now) {
    return players
      .map((player) => {
        const source = state.boards[player.id];
        const board: WippeBoard = source
          ? { ...source }
          : { p: 0, v: 0, centerMs: 0, lastAt: now };
        advance(board, now);
        return {
          playerId: player.id,
          name: player.name,
          score: Math.round(board.centerMs),
          label: `${(board.centerMs / 1000).toFixed(1)} s mittig`,
          position: Math.round(board.p * 1000) / 1000,
          velocity: Math.round(board.v * 1000) / 1000,
        };
      })
      .sort((a, b) => b.score - a.score);
  },

  auswerten(state, players, now): MinigameResult {
    const rows = players
      .map((player) => {
        const source = state.boards[player.id];
        const board: WippeBoard = source
          ? { ...source }
          : { p: 0, v: 0, centerMs: 0, lastAt: now };
        advance(board, now);
        const centerMs = board.centerMs;
        return {
          playerId: player.id,
          name: player.name,
          score: Math.round(centerMs),
          label: `${(centerMs / 1000).toFixed(1)} s mittig`,
        };
      })
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, "de"));
    const tiedTop = rows.length > 1 && rows[0].score === rows[1].score;
    return { id: "wippe", title: "Wippe", rows, tiedTop };
  },
};
