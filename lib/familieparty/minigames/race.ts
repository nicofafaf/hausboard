import rawCards from "./race-cards.json";
import type {
  FamilyMinigameEvaluation,
  FamilyMinigameId,
  FamilyMinigameInput,
  FamilyMinigameModule,
  FamilyMinigamePhoneTask,
  FamilyMinigamePlayer,
  FamilyMinigameRacePattern,
  FamilyMinigameRacePhone,
  FamilyMinigameRaceTv,
  FamilyMinigameRow,
  FamilyMinigameTvView,
} from "./types";
import { scoreRows } from "./scoring";

export type RacePattern = FamilyMinigameRacePattern;

export interface RaceCard {
  card: number;
  id:
    | "hafenlauf"
    | "hafenlauf-nord"
    | "hafenlauf-sued"
    | "hafenlauf-west"
    | "hafenlauf-ost"
    | "hafenlauf-nacht"
    | "hafenlauf-regen"
    | "hafenlauf-binnen";
  name: string;
  description: string;
  pattern: RacePattern;
  length: number;
  checkpoints: number;
  theme: string;
  instruction: string;
  holdMs?: number;
  beatMs?: number;
}

type RaceCardId = RaceCard["id"];

export const RACE_CARDS = (rawCards as { cards: RaceCard[] }).cards;

interface RaceNote {
  at: number;
  text: string;
  kind: "checkpoint" | "finish" | "miss";
}

interface RaceHold {
  startedAt: number;
}

export interface RaceState {
  cardNumber: number;
  cardId: RaceCardId;
  playAt: number;
  steps: Record<string, number>;
  checkpoints: Record<string, number>;
  finishedAt: Record<string, number | null>;
  finishOrder: Record<string, number>;
  order: number;
  firstFinishAt: number | null;
  holds: Record<string, RaceHold | null>;
  /** Gemeinsame Richtungsfolge; jeder sieht an seiner Stelle nur den nächsten Pfeil. */
  directions: ("left" | "right")[];
  last: Record<string, RaceNote | null>;
}

const CHECKPOINT_COLORS = 4;
const HOLD_TOLERANCE_MS = 190;
const RHYTHM_TOLERANCE_MS = 230;

function clone<T>(value: T): T {
  return structuredClone(value);
}

function lanesForPlayers(players: FamilyMinigamePlayer[]): Record<string, number> {
  return Object.fromEntries(players.map((player, index) => [player.id, index % CHECKPOINT_COLORS]));
}

function sideOf(input: FamilyMinigameInput): "left" | "right" | null {
  return input.value === "left" || input.value === "right" ? input.value : null;
}

function seconds(ms: number): string {
  return (Math.round(ms / 100) / 10).toFixed(1).replace(".", ",");
}

function percent(step: number, length: number): number {
  return Math.max(0, Math.min(100, Math.round((step / Math.max(1, length)) * 100)));
}

function expectedSide(state: RaceState, card: RaceCard, playerId: string): "left" | "right" {
  const step = state.steps[playerId] ?? 0;
  if (card.pattern === "alternate") return step % 2 === 0 ? "left" : "right";
  return state.directions[Math.min(step, state.directions.length - 1)] ?? "left";
}

function nextInput(state: RaceState, card: RaceCard, playerId: string): "left" | "right" | "hold" | "release" | "tap" {
  if (card.pattern === "hold") return state.holds[playerId] ? "release" : "hold";
  if (card.pattern === "rhythm") return "tap";
  return expectedSide(state, card, playerId);
}

function finish(state: RaceState, playerId: string, at: number): void {
  state.finishedAt[playerId] = at;
  if (state.firstFinishAt === null || at < state.firstFinishAt) state.firstFinishAt = at;
  let sharedOrder: number | null = null;
  for (const [otherId, otherAt] of Object.entries(state.finishedAt)) {
    if (otherId !== playerId && otherAt === at && state.finishOrder[otherId] > 0) {
      sharedOrder = state.finishOrder[otherId];
    }
  }
  if (sharedOrder === null) {
    state.order += 1;
    state.finishOrder[playerId] = state.order;
  } else {
    state.finishOrder[playerId] = sharedOrder;
  }
  state.last[playerId] = { at, text: "Ziel erreicht", kind: "finish" };
}

function advance(state: RaceState, card: RaceCard, playerId: string, at: number): void {
  const nextStep = Math.min(card.length, (state.steps[playerId] ?? 0) + 1);
  state.steps[playerId] = nextStep;
  const segment = Math.max(1, Math.floor(card.length / card.checkpoints));
  const checkpoint = Math.min(card.checkpoints, Math.floor(nextStep / segment));
  if (checkpoint > (state.checkpoints[playerId] ?? 0)) {
    state.checkpoints[playerId] = checkpoint;
    state.last[playerId] = {
      at,
      text: `Checkpoint ${checkpoint} von ${card.checkpoints}`,
      kind: "checkpoint",
    };
  }
  if (nextStep >= card.length) finish(state, playerId, at);
}

function miss(state: RaceState, playerId: string, at: number, text: string): void {
  state.last[playerId] = { at, text, kind: "miss" };
}

function createRaceModule(card: RaceCard): FamilyMinigameModule<RaceState> {
  const segment = Math.max(1, Math.floor(card.length / card.checkpoints));
  return {
    id: card.id as FamilyMinigameId,
    title: card.name,
    description: card.description,
    durationMs: 45_000,
    start(context) {
      return {
        cardNumber: card.card,
        cardId: card.id,
        playAt: context.playAt,
        steps: Object.fromEntries(context.players.map((player) => [player.id, 0])),
        checkpoints: Object.fromEntries(context.players.map((player) => [player.id, 0])),
        finishedAt: Object.fromEntries(context.players.map((player) => [player.id, null])),
        finishOrder: Object.fromEntries(context.players.map((player) => [player.id, 0])),
        order: 0,
        firstFinishAt: null,
        holds: Object.fromEntries(context.players.map((player) => [player.id, null])),
        directions: Array.from({ length: card.length }, () => (context.random() < 0.5 ? "left" : "right")),
        last: Object.fromEntries(context.players.map((player) => [player.id, null])),
      };
    },
    input(state, playerId, input, at) {
      if (!(playerId in state.steps) || state.finishedAt[playerId] !== null) return state;

      if (card.pattern === "hold") {
        if (input.kind !== "hold" && input.kind !== "release") return state;
        const next = clone(state);
        if (input.kind === "hold") {
          if (!next.holds[playerId]) next.holds[playerId] = { startedAt: at };
          return next;
        }
        const hold = next.holds[playerId];
        if (!hold) return state;
        const held = at - hold.startedAt;
        const target = card.holdMs ?? 900;
        next.holds[playerId] = null;
        if (Math.abs(held - target) <= HOLD_TOLERANCE_MS) {
          advance(next, card, playerId, at);
        } else {
          miss(next, playerId, at, held < target ? "Zu früh losgelassen – nochmal." : "Zu spät losgelassen – nochmal.");
        }
        return next;
      }

      if (input.kind !== "tap") return state;

      if (card.pattern === "rhythm") {
        const expected = state.playAt + ((state.steps[playerId] ?? 0) + 1) * (card.beatMs ?? 600);
        if (Math.abs(at - expected) > RHYTHM_TOLERANCE_MS) {
          const next = clone(state);
          miss(next, playerId, at, at < expected ? "Zu früh im Takt – nochmal." : "Takt verpasst – nochmal.");
          return next;
        }
        const next = clone(state);
        advance(next, card, playerId, at);
        return next;
      }

      const expected = expectedSide(state, card, playerId);
      const side = sideOf(input) ?? expected;
      if (side !== expected) {
        const next = clone(state);
        miss(next, playerId, at, `Falsche Seite – ${expected === "left" ? "links" : "rechts"} war dran.`);
        return next;
      }
      const next = clone(state);
      advance(next, card, playerId, at);
      return next;
    },
    endsAt(state) {
      return state.firstFinishAt === null ? null : state.firstFinishAt + 5_000;
    },
    evaluate(state, players): FamilyMinigameEvaluation {
      const rows: FamilyMinigameRow[] = players.map((player) => {
        const finishedAt = state.finishedAt[player.id];
        const step = state.steps[player.id] ?? 0;
        const checkpoint = state.checkpoints[player.id] ?? 0;
        const raceMs = finishedAt !== null ? Math.max(0, finishedAt - state.playAt) : null;
        const score =
          raceMs !== null
            ? 2_000_000 - state.finishOrder[player.id] * 1_000 - Math.min(99_000, raceMs)
            : 1_000_000 + step * 1_000 + checkpoint * 100;
        return {
          playerId: player.id,
          name: player.name,
          score,
          label:
            raceMs !== null
              ? `Ziel in ${seconds(raceMs)} s`
              : `${step} von ${card.length} · ${checkpoint} von ${card.checkpoints} Checkpoints`,
          valid: true,
        };
      });
      const evaluation = scoreRows(rows, players);
      const winners = players
        .filter((player) => state.finishedAt[player.id] !== null)
        .filter((player) => {
          const order = state.finishOrder[player.id];
          const firstOrder = Math.min(
            ...players
              .filter((entry) => state.finishedAt[entry.id] !== null)
              .map((entry) => state.finishOrder[entry.id]),
          );
          return order === firstOrder;
        })
        .map((player) => player.id);
      evaluation.winnerIds = winners;
      evaluation.tiedTop = winners.length > 1;
      evaluation.solution =
        winners.length > 0
          ? `${players.find((player) => player.id === winners[0])?.name ?? "Jemand"} war zuerst im Ziel${
              state.finishedAt[winners[0]] !== null
                ? ` (${seconds(Math.max(0, (state.finishedAt[winners[0]] ?? 0) - state.playAt))} s)`
                : ""
            }.`
          : "Niemand hat das Ziel erreicht.";
      evaluation.coreValues = Object.fromEntries(
        players.map((player) => {
          const finishedAt = state.finishedAt[player.id];
          const step = state.steps[player.id] ?? 0;
          const checkpoint = state.checkpoints[player.id] ?? 0;
          const raceMs = finishedAt !== null ? Math.max(0, finishedAt - state.playAt) : null;
          return [
            player.id,
            raceMs !== null
              ? {
                  value: Math.round(raceMs / 100) / 10,
                  display: `Ziel in ${seconds(raceMs)} s`,
                  unit: "s",
                  better: "lower" as const,
                  recordEligible: true,
                }
              : {
                  value: 999_999,
                  display: `${step} von ${card.length} · ${checkpoint} von ${card.checkpoints} Checkpoints`,
                  unit: "s",
                  better: "lower" as const,
                  recordEligible: false,
                },
          ];
        }),
      );
      return evaluation;
    },
    tv(state, players, now, phase, evaluation): FamilyMinigameTvView {
      const laneRows = players.map((player, index) => {
        const step = state.steps[player.id] ?? 0;
        const finishedAt = state.finishedAt[player.id];
        const better = players.filter((entry) => {
          if (entry.id === player.id) return false;
          if (state.finishedAt[entry.id] !== null && finishedAt === null) return true;
          if (state.finishedAt[entry.id] !== null && finishedAt !== null) {
            return state.finishOrder[entry.id] < state.finishOrder[player.id];
          }
          return (state.steps[entry.id] ?? 0) > step;
        }).length;
        return {
          playerId: player.id,
          name: player.name,
          color: index % CHECKPOINT_COLORS,
          progress: percent(step, card.length),
          step,
          checkpoint: state.checkpoints[player.id] ?? 0,
          finished: finishedAt !== null,
          place: better + 1,
          next: nextInput(state, card, player.id),
          last: state.last[player.id]?.text ?? null,
          remaining:
            finishedAt !== null
              ? "Im Ziel"
              : `Noch ${Math.max(0, card.length - step)} Schritte · ${Math.max(0, card.checkpoints - (state.checkpoints[player.id] ?? 0))} ${
                  Math.max(0, card.checkpoints - (state.checkpoints[player.id] ?? 0)) === 1
                    ? "Checkpoint"
                    : "Checkpoints"
                }`,
        };
      });
      const lanes = [...laneRows].sort((a, b) => a.place - b.place || a.name.localeCompare(b.name, "de"));
      const note = players
        .map((player) => state.last[player.id])
        .filter((entry): entry is RaceNote => Boolean(entry))
        .sort((a, b) => b.at - a.at)[0];
      const announcement =
        phase === "result"
          ? (evaluation?.solution ?? "Rennen vorbei.")
          : note?.text
            ? `${players.find((player) => state.last[player.id] === note)?.name ?? "Jemand"}: ${note.text}`
            : `Karte ${String(card.card).padStart(2, "0")} · ${card.name}`;
      const race: FamilyMinigameRaceTv = {
        cardNumber: card.card,
        cardName: card.name,
        theme: card.theme,
        pattern: card.pattern,
        length: card.length,
        checkpoints: card.checkpoints,
        checkpointsAt: Array.from(
          { length: Math.max(0, card.checkpoints - 1) },
          (_, index) => Math.round(((index + 1) * segment * 100) / card.length),
        ),
        lanes,
        instruction: card.instruction,
        announcement,
        finishAt: state.firstFinishAt,
      };
      return {
        gameId: card.id as FamilyMinigameId,
        phase,
        kicker: "FamilieParty · Rennen",
        headline: card.name,
        instruction: card.instruction,
        detail: `Karte ${String(card.card).padStart(2, "0")} · Erste Person im Ziel beendet das Rennen.`,
        cells: [],
        columns: 4,
        players: lanes.map((lane) => ({
          playerId: lane.playerId,
          name: lane.name,
          status:
            phase === "result"
              ? (evaluation?.rows.find((row) => row.playerId === lane.playerId)?.label ?? lane.remaining)
              : `${lane.place}. · ${lane.checkpoint} von ${card.checkpoints}`,
          value: `${lane.progress}%`,
          tone: lane.finished ? "good" : lane.checkpoint > 0 ? "done" : "waiting",
        })),
        footer: now > 0 ? "Pfeiltasten links/rechts, Leertaste zum Tippen oder Halten." : null,
        solution: phase === "result" ? (evaluation?.solution ?? null) : null,
        race,
      };
    },
    phone(state, playerId, _players, _now, phase): FamilyMinigamePhoneTask {
      const step = state.steps[playerId] ?? 0;
      const finishedAt = state.finishedAt[playerId];
      const checkpoint = state.checkpoints[playerId] ?? 0;
      const finished = finishedAt !== null;
      const race: FamilyMinigameRacePhone = {
        cardNumber: card.card,
        cardName: card.name,
        pattern: card.pattern,
        progress: percent(step, card.length),
        step,
        length: card.length,
        checkpoint,
        checkpoints: card.checkpoints,
        next: nextInput(state, card, playerId),
        last: state.last[playerId]?.text ?? null,
        remaining: finished ? "Im Ziel" : `Noch ${Math.max(0, card.length - step)} Schritte`,
      };
      return {
        gameId: card.id as FamilyMinigameId,
        phase,
        title: card.name,
        instruction: card.instruction,
        detail: `Karte ${String(card.card).padStart(2, "0")} · ${card.checkpoints} Checkpoints`,
        mode: "race",
        hand:
          card.pattern === "alternate"
            ? "Zwei Flächen, Daumen im Wechsel."
            : card.pattern === "direction"
              ? "Zwei Flächen, folge dem Pfeil."
              : card.pattern === "hold"
                ? "Halten, dann im richtigen Moment loslassen."
                : "Eine Fläche, bleib im Takt.",
        race,
        disabled: phase !== "task" || finished,
        submitted: finished,
        status:
          phase === "countdown"
            ? "Gleich geht es los."
            : finished
              ? "Im Ziel. Warte auf die anderen."
              : (state.last[playerId]?.text ?? `Checkpoint ${checkpoint} von ${card.checkpoints}`),
      };
    },
  };
}

export const RACE_MODULES = Object.fromEntries(
  RACE_CARDS.map((card) => [card.id, createRaceModule(card)]),
) as Record<RaceCardId, FamilyMinigameModule<RaceState>>;

/**
 * Dieselben vier Eingabemuster am TV: Pfeile links/rechts, Leertaste für
 * Tippen/Halten. `up` ist nur beim Halten ein Loslassen.
 */
export function raceKeyInput(
  pattern: RacePattern,
  key: string,
  phase: "down" | "up" = "down",
): FamilyMinigameInput | null {
  const tapOrHold = key === " " || key === "Spacebar" || key === "Enter";
  if (pattern === "hold") {
    if (tapOrHold) return { kind: phase === "down" ? "hold" : "release" };
    return null;
  }
  if (pattern === "rhythm") {
    return phase === "down" && tapOrHold ? { kind: "tap" } : null;
  }
  if (key === "ArrowLeft") return { kind: "tap", value: "left" };
  if (key === "ArrowRight") return { kind: "tap", value: "right" };
  return null;
}
