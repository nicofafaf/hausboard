import type {
  FamilyMinigameEvaluation,
  FamilyMinigameModule,
  FamilyMinigamePhoneTask,
  FamilyMinigameRow,
  FamilyMinigameTvView,
} from "./types";
import { scoreRows } from "./scoring";

interface RaceState {
  taps: Record<string, number>;
  finishedAt: Record<string, number | null>;
  finishOrder: Record<string, number>;
  order: number;
  checkpoints: number;
  playAt: number;
}

const INPUTS = 8;
const CHECKPOINTS = 4;

/**
 * Hafenlauf: acht Eingaben, vier Checkpoints. Die erste Person im Ziel beendet
 * die gewertete Runde; die anderen dürfen im Ruhemodus weiterlaufen und sehen
 * ihren Checkpoint-Stand. Die Reihenfolge kommt vom Server-Zeitstempel.
 */
const hafenlauf: FamilyMinigameModule<RaceState> = {
  id: "hafenlauf",
  title: "Hafenlauf",
  description: "Acht Schritte, vier Checkpoints. Wer zuerst im Ziel ist, beendet das Rennen.",
  durationMs: 30_000,
  start(context) {
    return {
      taps: Object.fromEntries(context.players.map((player) => [player.id, 0])),
      finishedAt: Object.fromEntries(context.players.map((player) => [player.id, null])),
      finishOrder: Object.fromEntries(context.players.map((player) => [player.id, 0])),
      order: 0,
      checkpoints: CHECKPOINTS,
      playAt: context.playAt,
    };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "tap") return state;
    if (!(playerId in state.taps) || state.finishedAt[playerId] !== null) return state;
    const next = structuredClone(state);
    next.taps[playerId] += 1;
    if (next.taps[playerId] === INPUTS) {
      next.finishedAt[playerId] = at;
      next.order += 1;
      next.finishOrder[playerId] = next.order;
    }
    return next;
  },
  endsAt(state) {
    const finished = Object.values(state.finishedAt).filter((at): at is number => at !== null);
    // Fünf Sekunden Ruhemodus: Die Wertung steht beim ersten Ziel, die
    // anderen dürfen ihren Checkpoint-Stand noch zu Ende laufen.
    return finished.length > 0 ? Math.min(...finished) + 5_000 : null;
  },
  evaluate(state, players) {
    let winnerId: string | null = null;
    let winnerOrder = Number.POSITIVE_INFINITY;
    for (const [playerId, order] of Object.entries(state.finishOrder)) {
      if (order > 0 && order < winnerOrder) {
        winnerOrder = order;
        winnerId = playerId;
      }
    }
    const rows: FamilyMinigameRow[] = players.map((player) => {
      const taps = state.taps[player.id] ?? 0;
      const finishedAt = state.finishedAt[player.id];
      const progress = Math.min(CHECKPOINTS, Math.floor(taps / 2));
      const raceMs = finishedAt !== null ? Math.max(0, finishedAt - state.playAt) : null;
      const label =
        raceMs !== null
          ? `Ziel in ${raceMs} ms`
          : `${progress} von ${CHECKPOINTS} Checkpoints`;
      const score =
        raceMs !== null
          ? 1_000_000 - state.finishOrder[player.id] * 100 - Math.min(90_000, raceMs)
          : progress * 1_000;
      return {
        playerId: player.id,
        name: player.name,
        score,
        label,
        valid: finishedAt !== null,
      };
    });
    const evaluation = scoreRows(rows, players);
    evaluation.winnerIds = winnerId ? [winnerId] : [];
    evaluation.tiedTop = false;
    evaluation.rows = [...evaluation.rows].sort((a, b) => {
      const aOrder = state.finishOrder[a.playerId] || Number.POSITIVE_INFINITY;
      const bOrder = state.finishOrder[b.playerId] || Number.POSITIVE_INFINITY;
      if (aOrder !== bOrder) return aOrder - bOrder;
      return (state.taps[b.playerId] ?? 0) - (state.taps[a.playerId] ?? 0);
    });
    evaluation.awards = {};
    evaluation.ranking = evaluation.rows.map((row) => row.playerId);
    evaluation.solution = winnerId
      ? `${evaluation.rows[0]?.name ?? "Jemand"} war zuerst im Ziel.`
      : "Niemand hat das Ziel erreicht.";
    evaluation.coreValues = Object.fromEntries(
      players.map((player) => {
        const taps = state.taps[player.id] ?? 0;
        const finishedAt = state.finishedAt[player.id];
        const progress = Math.min(CHECKPOINTS, Math.floor(taps / 2));
        const raceMs = finishedAt !== null ? Math.max(0, finishedAt - state.playAt) : null;
        return [
          player.id,
          raceMs !== null
            ? {
                value: raceMs,
                display: `Ziel in ${raceMs} ms`,
                unit: "ms",
                better: "lower" as const,
              }
            : {
                value: 999_999,
                display: `${progress} von ${CHECKPOINTS} Checkpoints`,
                unit: "ms",
                better: "lower" as const,
              },
        ];
      }),
    );
    return evaluation;
  },
  tv(state, players, now, phase, evaluation): FamilyMinigameTvView {
    return {
      gameId: "hafenlauf",
      phase,
      kicker: "FamilieParty · Rennen",
      headline: "Hafenlauf",
      instruction:
        phase === "result"
          ? (evaluation?.solution ?? "Rennen vorbei.")
          : "Immer wieder tippen. Vier Checkpoints bis ins Ziel.",
      detail: "Die erste Person im Ziel beendet das Rennen.",
      cells: Array.from({ length: CHECKPOINTS }, (_, index) => ({
        label: `Checkpoint ${index + 1}`,
        tone: "active" as const,
      })),
      columns: 4,
      players: players.map((player) => {
        const taps = state.taps[player.id] ?? 0;
        const progress = Math.min(CHECKPOINTS, Math.floor(taps / 2));
        const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
        return {
          playerId: player.id,
          name: player.name,
          status:
            phase === "result"
              ? (row?.label ?? "–")
              : state.finishedAt[player.id] !== null
                ? "im Ziel"
                : `${progress} von ${CHECKPOINTS}`,
          value: `${progress}/${CHECKPOINTS}`,
          tone:
            state.finishedAt[player.id] !== null
              ? ("good" as const)
              : progress > 0
                ? ("done" as const)
                : ("waiting" as const),
        };
      }),
      footer: now > 0 ? "Tippen, nicht wischen." : null,
      solution: phase === "result" ? (evaluation?.solution ?? null) : null,
    };
  },
  phone(_state, _playerId, _players, _now, phase): FamilyMinigamePhoneTask {
    return {
      gameId: "hafenlauf",
      phase,
      title: "Hafenlauf",
      instruction: "Tippe im Rhythmus. Jeder zweite Tipp ist ein Checkpoint.",
      detail: "Acht Tipps bis ins Ziel.",
      mode: "tap",
      disabled: phase !== "task",
      submitted: false,
      status: phase === "countdown" ? "Gleich geht es los." : "Los!",
    };
  },
};

export const RACE_MODULES = { hafenlauf } as const;
