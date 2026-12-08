/**
 * Karte 03 · Merkfolge an der Kilianskirche (Heilbronn Mitte, 13 s, Muster B).
 *
 * Drei Glockenfenster leuchten in einer Folge, die nachgetippt wird. Jede
 * geschaffte Runde ist einen Schritt länger; ein Fehler nimmt nur die eigene
 * Folge aus dem Spiel, nicht die der anderen. Ein Schritt dauert 600 ms.
 */
import type {
  FamilyMinigameEvaluation,
  FamilyMinigameModule,
  FamilyMinigameRow,
} from "./types";
import { scoreRows } from "./scoring";
import { cardPhone, cardTv, copy } from "./karten-common";

export const GLOCKEN_WINDOWS = 3;
export const GLOCKEN_STEP_MS = 600;
const GLOCKEN_INPUT_MS = 800;
const GLOCKEN_GAP_MS = 300;
const GLOCKEN_LEVELS = 6;

interface GlockenLevel {
  sequence: number[];
  revealStartsAt: number;
  revealEndsAt: number;
  closesAt: number;
}

interface GlockenProgress {
  level: number;
  index: number;
  best: number;
  out: boolean;
  bestAt: number | null;
}

interface GlockenState {
  playAt: number;
  levels: GlockenLevel[];
  progress: Record<string, GlockenProgress>;
}

function emptyProgress(): GlockenProgress {
  return { level: 0, index: 0, best: 0, out: false, bestAt: null };
}

const merkfolgeKilianskirche: FamilyMinigameModule<GlockenState> = {
  id: "karte-03-merkfolge-kilianskirche",
  title: "Merkfolge an der Kilianskirche",
  description: "Drei Glockenfenster leuchten; tippe die Folge nach, Runde für Runde länger.",
  durationMs: 13_000,
  start(context) {
    const levels: GlockenLevel[] = [];
    let cursor = context.playAt + 400;
    for (let index = 0; index < GLOCKEN_LEVELS; index += 1) {
      const length = 2 + index;
      if (cursor + length * GLOCKEN_STEP_MS >= context.endsAt) break;
      const sequence = Array.from({ length }, () => Math.floor(context.random() * GLOCKEN_WINDOWS));
      const revealEndsAt = cursor + length * GLOCKEN_STEP_MS;
      const closesAt = Math.min(context.endsAt, revealEndsAt + length * GLOCKEN_INPUT_MS + 400);
      levels.push({ sequence, revealStartsAt: cursor, revealEndsAt, closesAt });
      cursor = closesAt + GLOCKEN_GAP_MS;
    }
    return {
      playAt: context.playAt,
      levels,
      progress: Object.fromEntries(context.players.map((player) => [player.id, emptyProgress()])),
    };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "cell") return state;
    const value = Number(input.value ?? input.index);
    if (!Number.isInteger(value) || value < 0 || value >= GLOCKEN_WINDOWS) return state;
    const progress = state.progress[playerId];
    if (!progress || progress.out) return state;
    const level = state.levels[progress.level];
    if (!level) return state;
    // Während des Vormachens und nach dem eigenen Fenster zählt nichts.
    if (at < level.revealEndsAt || at > level.closesAt) return state;
    const next = copy(state);
    const mine = next.progress[playerId];
    if (value === level.sequence[mine.index]) {
      mine.index += 1;
      if (mine.index >= level.sequence.length) {
        mine.best = level.sequence.length;
        mine.bestAt = at;
        mine.level += 1;
        mine.index = 0;
      }
    } else {
      mine.out = true;
    }
    return next;
  },
  evaluate(state, players) {
    const rows: FamilyMinigameRow[] = players.map((player) => {
      const progress = state.progress[player.id] ?? emptyProgress();
      return {
        playerId: player.id,
        name: player.name,
        score: progress.best,
        label: progress.out && progress.best === 0 ? "Fehler in der ersten Folge" : `${progress.best} Schritte`,
        valid: progress.best > 0,
      };
    });
    const evaluation: FamilyMinigameEvaluation = scoreRows(rows, players);
    evaluation.coreValues = Object.fromEntries(
      rows.map((row) => [
        row.playerId,
        { value: row.score, display: `${row.score} Schritte`, unit: "Schritte", better: "higher" as const },
      ]),
    );
    evaluation.solution = state.levels
      .map((level, index) => `Folge ${index + 1}: ${level.sequence.map((cell) => cell + 1).join(" ")}`)
      .join(" · ");
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const levelIndex = Math.max(
      0,
      state.levels.findIndex((level) => now < level.closesAt),
    );
    const level = state.levels[levelIndex];
    const revealing = Boolean(level && now >= level.revealStartsAt && now < level.revealEndsAt);
    const step = level
      ? Math.min(
          level.sequence.length - 1,
          Math.max(0, Math.floor((now - level.revealStartsAt) / GLOCKEN_STEP_MS)),
        )
      : 0;
    const active = revealing && level ? level.sequence[step] : null;
    const cells = Array.from({ length: GLOCKEN_WINDOWS }, (_, index) => ({
      label: `Fenster ${index + 1}`,
      tone:
        phase === "result"
          ? level && level.sequence.includes(index)
            ? ("good" as const)
            : ("idle" as const)
          : revealing
            ? index === active
              ? ("active" as const)
              : ("idle" as const)
            : ("idle" as const),
    }));
    const rows = players.map((player) => {
      const progress = state.progress[player.id] ?? emptyProgress();
      const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
      return {
        playerId: player.id,
        name: player.name,
        status:
          phase === "result"
            ? row?.label ?? "–"
            : progress.out
              ? "Fehler"
              : `${progress.index} von ${level?.sequence.length ?? 0}`,
        tone: phase === "result"
          ? row?.valid
            ? ("good" as const)
            : ("bad" as const)
          : progress.out
            ? ("bad" as const)
            : ("waiting" as const),
      };
    });
    const view = cardTv(
      "karte-03-merkfolge-kilianskirche",
      phase,
      "Merkfolge an der Kilianskirche",
      phase === "result"
        ? "Vorbei. Die längste fehlerfreie Folge zählt."
        : revealing
          ? "Präge dir die Glockenfolge ein."
          : "Jetzt nachtippen.",
      level ? `Folge ${levelIndex + 1} · ${level.sequence.length} Schläge` : null,
      cells,
      GLOCKEN_WINDOWS,
      rows,
    );
    if (phase === "result" && evaluation) view.solution = evaluation.solution;
    return view;
  },
  phone(state, playerId, _players, now, phase) {
    const progress = state.progress[playerId] ?? emptyProgress();
    const level = state.levels[progress.level];
    const revealing = Boolean(level && now < level.revealEndsAt);
    return cardPhone(
      "karte-03-merkfolge-kilianskirche",
      phase,
      "Merkfolge an der Kilianskirche",
      revealing ? "Schau auf die Glockenfenster am TV." : "Tippe die Folge nach.",
      "sequence",
      {
        columns: GLOCKEN_WINDOWS,
        options: Array.from({ length: GLOCKEN_WINDOWS }, (_, index) => ({
          id: String(index),
          label: String(index + 1),
        })),
        sequenceLength: level?.sequence.length ?? 0,
        progress: progress.index,
        availableAt: level?.revealEndsAt,
        disabled: phase !== "task" || revealing || progress.out,
        status: progress.out
          ? "Ein Fehler – deine Folge ist vorbei."
          : revealing
            ? "Noch nicht tippen."
            : `${progress.index} von ${level?.sequence.length ?? 0} · längste Folge ${progress.best}`,
        submitted: progress.out,
      },
    );
  },
};

export default merkfolgeKilianskirche;
