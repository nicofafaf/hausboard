/**
 * Farbfolge: Eine Reihe aus Farben wächst am TV. Alle tippen sie am Handy
 * nach. Wer am weitesten kommt, gewinnt.
 *
 * Die volle Reihe entsteht auf dem Server; ausgeliefert wird immer nur der
 * bereits sichtbare Anfang. Ein Fehler setzt die eigene Reihe auf null
 * zurück, die beste Tiefe bleibt stehen. Punkte zählt ausschließlich der
 * Server aus seiner eigenen Reihe.
 */
import type { MinigameInput, MinigameModule, MinigamePlayer, MinigameResult } from "./framework";

export const FARBFOLGE_ANZAHL = 4;
export const FARBFOLGE_GROW_MS = 3_000;
export const FARBFOLGE_MAX = 8;
export const FARBFOLGE_DURATION_MS = 45_000;

export interface FarbfolgeEintrag {
  index: number;
  best: number;
  fehler: number;
}

export interface FarbfolgeState {
  startedAt: number;
  sequence: number[];
  progress: Record<string, FarbfolgeEintrag>;
}

/** Wie viele Farben gerade sichtbar sind: startet mit einer, wächst alle drei Sekunden. */
export function sichtbareLaenge(state: FarbfolgeState, now: number): number {
  const gewachsen = 1 + Math.floor(Math.max(0, now - state.startedAt) / FARBFOLGE_GROW_MS);
  return Math.min(FARBFOLGE_MAX, Math.max(1, gewachsen));
}

export function sichtbareReihe(state: FarbfolgeState, now: number): number[] {
  return state.sequence.slice(0, sichtbareLaenge(state, now));
}

export const farbfolge: MinigameModule<FarbfolgeState> = {
  id: "farbfolge",
  title: "Farbfolge",
  auftrag: "Tippe die Farben in der Reihenfolge nach, in der sie am TV erscheinen.",
  durationMs: FARBFOLGE_DURATION_MS,

  start(players: MinigamePlayer[], random: () => number, now: number): FarbfolgeState {
    const sequence: number[] = [];
    for (let index = 0; index < FARBFOLGE_MAX; index += 1) {
      sequence.push(Math.min(FARBFOLGE_ANZAHL - 1, Math.floor(random() * FARBFOLGE_ANZAHL)));
    }
    return {
      startedAt: now,
      sequence,
      progress: Object.fromEntries(
        players.map((player) => [player.id, { index: 0, best: 0, fehler: 0 }]),
      ),
    };
  },

  aktion(state, playerId, input: MinigameInput, at: number): FarbfolgeState {
    if (input.kind !== "farbe") return state;
    const farbe = input.value;
    if (!Number.isInteger(farbe) || farbe < 0 || farbe >= FARBFOLGE_ANZAHL) return state;
    const current = state.progress[playerId];
    if (!current) return state;

    // Nur der bereits gezeigte Anfang ist spielbar – nichts aus der Zukunft.
    const sichtbar = sichtbareLaenge(state, at);
    if (current.index >= sichtbar) return state;

    const erwartet = state.sequence[current.index];
    const naechster: FarbfolgeEintrag =
      farbe === erwartet
        ? {
            index: current.index + 1,
            best: Math.max(current.best, current.index + 1),
            fehler: current.fehler,
          }
        : { index: 0, best: current.best, fehler: current.fehler + 1 };

    return { ...state, progress: { ...state.progress, [playerId]: naechster } };
  },

  reihe(state, now) {
    return sichtbareReihe(state, now);
  },

  anzeige(state, players) {
    return players
      .map((player) => {
        const entry = state.progress[player.id] ?? { index: 0, best: 0, fehler: 0 };
        return {
          playerId: player.id,
          name: player.name,
          score: entry.best,
          label: `${entry.best} von ${FARBFOLGE_MAX} Farben`,
        };
      })
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, "de"));
  },

  auswerten(state, players): MinigameResult {
    const rows = players
      .map((player) => {
        const entry = state.progress[player.id] ?? { index: 0, best: 0, fehler: 0 };
        return {
          playerId: player.id,
          name: player.name,
          score: entry.best,
          label: `${entry.best} von ${FARBFOLGE_MAX} Farben`,
        };
      })
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, "de"));
    const tiedTop = rows.length > 1 && rows[0].score === rows[1].score;
    return { id: "farbfolge", title: "Farbfolge", rows, tiedTop };
  },
};
