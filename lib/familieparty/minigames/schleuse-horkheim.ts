/**
 * „Schleusen-Wärter“ an der Schleuse Horkheim – das Flaggschiff-Minispiel.
 *
 * Vier Kammern, eine Marke. Jede Person hält den Schieber am Handy; der Server
 * rechnet den Pegel aus Serverzeit und eigener Strömung. Wer am Ende am
 * nächsten an der Marke steht, gewinnt. Die Marke ist öffentlich (am TV und am
 * Handy sichtbar), die Strömungskurve bleibt am Server. Das Handy bekommt
 * seinen eigenen Pegel und seine eigene Strömung, nie fremde Eingaben.
 */
import { scoreFlagship } from "./flagship";
import type {
  FamilyMinigameContext,
  FamilyMinigameEvaluation,
  FamilyMinigameInput,
  FamilyMinigameModule,
  FamilyMinigamePhase,
  FamilyMinigamePlayer,
  FamilyMinigameSluiceChamber,
  FamilyMinigameSluicePhone,
  FamilyMinigameSluiceView,
} from "./types";

/** Marke in Zentimetern über dem Schleusenboden. */
export const SCHLEUSE_MARK_CM = 64;
/** Oberkante der Skala; darüber läuft die Kammer über. */
export const SCHLEUSE_SCALE_CM = 110;
/** Volle Runde inklusive Auswertung im Rahmen (45 s Aufgabe). */
export const SCHLEUSE_DURATION_MS = 45_000;
/** Grundströmung; die Welle schwankt langsam um diesen Wert. */
const BASE_RATE = 19;
const RATE_SWING = 0.3;
const SURGE_PERIOD_MS = 1_700;
const SETTLE_STEP_MS = 60;

interface SluicePlayer {
  fill: number;
  holding: boolean;
  at: number;
  phase: number;
  holds: number;
  spillAt: number | null;
  releasedAt: number | null;
}

interface SluiceState {
  mode: "ffa" | "team" | "duel";
  teams: Record<string, string>;
  teamDefinitions: import("./types").FamilyMinigameTeam[];
  playAt: number;
  endsAt: number;
  mark: number;
  players: Record<string, SluicePlayer>;
}

/** Strömung in cm/s zu einem Serverzeitpunkt. */
export function schleuseRateAt(at: number, playAt: number, phase: number): number {
  const elapsed = Math.max(0, at - playAt);
  const wave = Math.sin((elapsed / SURGE_PERIOD_MS) * Math.PI * 2 + phase);
  // Ab Sekunde 30 wird die Strömung etwas stärker: die letzten Meter brauchen Gefühl.
  const swell = elapsed > 30_000 ? 1.12 : 1;
  return BASE_RATE * (1 + RATE_SWING * wave) * swell;
}

/** Pegel nach einer Haltphase; gleiche Rechnung wie auf dem Handy. */
export function schleuseFillAfter(
  fill: number,
  from: number,
  to: number,
  playAt: number,
  phase: number,
): number {
  let next = fill;
  let cursor = from;
  while (cursor < to) {
    const step = Math.min(SETTLE_STEP_MS, to - cursor);
    next = Math.min(SCHLEUSE_SCALE_CM, next + (schleuseRateAt(cursor + step / 2, playAt, phase) * step) / 1000);
    cursor += step;
  }
  return next;
}

function settle(player: SluicePlayer, to: number, state: SluiceState): SluicePlayer {
  if (to <= player.at) return player;
  if (!player.holding) return { ...player, at: to };
  const fill = schleuseFillAfter(player.fill, player.at, to, state.playAt, player.phase);
  const spilled = fill >= SCHLEUSE_SCALE_CM;
  return {
    ...player,
    fill,
    at: to,
    holding: spilled ? false : player.holding,
    spillAt: spilled ? (player.spillAt ?? to) : player.spillAt,
  };
}

function settledPlayers(state: SluiceState, to: number): Record<string, SluicePlayer> {
  return Object.fromEntries(
    Object.entries(state.players).map(([id, player]) => [id, settle(player, to, state)]),
  );
}

function deviationOf(fill: number, mark: number): number {
  return Math.round(Math.abs(fill - mark) * 10) / 10;
}

function chamberStatus(fill: number, mark: number, holding: boolean, spilled: boolean): string {
  const diff = Math.round(Math.abs(fill - mark));
  if (spilled) return "übergelaufen · Kammer voll";
  if (holding) return "Wasser läuft";
  if (fill === 0) return "Schieber zu";
  if (diff <= 2) return "an der Marke";
  return fill < mark ? `${diff} cm unter der Marke` : `${diff} cm über der Marke`;
}

interface SluiceTvDraft {
  phase: FamilyMinigamePhase;
  mark: number;
  playAt: number;
  endsAt: number;
  players: Record<string, SluicePlayer>;
  order: FamilyMinigamePlayer[];
  evaluation: FamilyMinigameEvaluation | null;
  now: number;
}

function buildSluiceView(draft: SluiceTvDraft): FamilyMinigameSluiceView {
  const deadline = Math.min(draft.now, draft.endsAt);
  const players = settledPlayers(
    {
      mode: "ffa",
      teams: {},
      teamDefinitions: [],
      playAt: draft.playAt,
      endsAt: draft.endsAt,
      mark: draft.mark,
      players: draft.players,
    },
    deadline,
  );
  const winnerIds = new Set(draft.evaluation?.winnerIds ?? []);
  const ranking = draft.evaluation?.ranking ?? [];
  const awards = draft.evaluation?.awards ?? {};
  const chambers: FamilyMinigameSluiceChamber[] = draft.order.map((player) => {
    const entry = players[player.id];
    const fill = Math.round(entry.fill * 10) / 10;
    const deviation = deviationOf(fill, draft.mark);
    const spilled = entry.spillAt !== null;
    const rank = ranking.length > 0 ? ranking.indexOf(player.id) + 1 : null;
    const tone: FamilyMinigameSluiceChamber["tone"] = spilled
      ? "spilled"
      : draft.phase === "result"
        ? winnerIds.has(player.id)
          ? "win"
          : "calm"
        : entry.holding
          ? "flowing"
          : fill === 0
            ? "idle"
            : deviation <= 2
              ? "close"
              : "calm";
    return {
      playerId: player.id,
      name: player.name,
      fill,
      fillPercent: Math.min(100, Math.round((fill / SCHLEUSE_SCALE_CM) * 1000) / 10),
      markPercent: Math.min(100, Math.round((draft.mark / SCHLEUSE_SCALE_CM) * 1000) / 10),
      holding: entry.holding,
      rate: Math.round(schleuseRateAt(deadline, draft.playAt, entry.phase) * 10) / 10,
      at: entry.at,
      deviation,
      spilled,
      status: chamberStatus(fill, draft.mark, entry.holding, spilled),
      tone,
      rank: draft.phase === "result" ? rank : null,
      award: draft.phase === "result" ? (awards[player.id] ?? 2) : null,
      winner: draft.phase === "result" ? winnerIds.has(player.id) : false,
    };
  });
  const closest = [...chambers].sort((a, b) => a.deviation - b.deviation || a.name.localeCompare(b.name, "de"))[0];
  return {
    mark: draft.mark,
    scale: SCHLEUSE_SCALE_CM,
    secondsLeftMs: Math.max(0, draft.endsAt - draft.now),
    phase: draft.phase,
    at: deadline,
    endsAt: draft.endsAt,
    chambers,
    leaderId: draft.phase === "result" ? (closest?.playerId ?? null) : (chambers.find((entry) => entry.tone === "flowing")?.playerId ?? null),
    solution: draft.evaluation?.solution ?? null,
  };
}

const schleuseHorkheim: FamilyMinigameModule<SluiceState> = {
  id: "schleuse-horkheim",
  title: "Schleusen-Wärter",
  description: "Halte den Schieber, bis der Pegel an der Marke steht – dann loslassen.",
  durationMs: SCHLEUSE_DURATION_MS,
  start(context: FamilyMinigameContext) {
    const players: Record<string, SluicePlayer> = {};
    for (const player of context.players) {
      players[player.id] = {
        fill: 0,
        holding: false,
        at: context.playAt,
        phase: context.random() * Math.PI * 2,
        holds: 0,
        spillAt: null,
        releasedAt: null,
      };
    }
    return {
      mode: context.mode,
      teams: context.teams,
      teamDefinitions: context.teamDefinitions,
      playAt: context.playAt,
      endsAt: context.endsAt,
      mark: SCHLEUSE_MARK_CM,
      players,
    };
  },
  input(state, playerId, input: FamilyMinigameInput, at) {
    const current = state.players[playerId];
    if (!current || (input.kind !== "hold" && input.kind !== "release")) return state;
    const settled = settle(current, at, state);
    if (input.kind === "hold") {
      if (settled.spillAt !== null || settled.fill >= SCHLEUSE_SCALE_CM) return state;
      return {
        ...state,
        players: {
          ...state.players,
          [playerId]: { ...settled, holding: true, holds: settled.holds + 1 },
        },
      };
    }
    return {
      ...state,
      players: {
        ...state.players,
        [playerId]: { ...settled, holding: false, releasedAt: at },
      },
    };
  },
  evaluate(state, players, now) {
    const deadline = Math.min(now, state.endsAt);
    const settled = settledPlayers(state, deadline);
    const rows = players.map((player) => {
      const entry = settled[player.id];
      const deviation = deviationOf(entry.fill, state.mark);
      return {
        playerId: player.id,
        name: player.name,
        // Kleiner ist besser, darum negativ: scoreFlagship sortiert absteigend.
        score: 1_000 - deviation,
        label: `${Math.round(entry.fill * 10) / 10} cm · ${deviation} cm daneben`,
        valid: entry.holds > 0 || entry.fill > 0,
      };
    });
    const evaluation = scoreFlagship(rows, players, state.mode, state.teams);
    const winner = evaluation.rows.find((row) => evaluation.winnerIds.includes(row.playerId));
    const best = rows.find((row) => row.playerId === winner?.playerId);
    evaluation.solution = evaluation.tiedTop
      ? `Gleichstand an der Marke: ${evaluation.rows
          .filter((row) => evaluation.winnerIds.includes(row.playerId))
          .map((row) => row.name)
          .join(" & ")} liegen gleich nah an ${state.mark} cm.`
      : best
        ? `${winner?.name ?? "Niemand"} trifft die Marke bei ${state.mark} cm am nächsten: ${deviationOf(settled[best.playerId].fill, state.mark)} cm daneben.`
        : `Marke ${state.mark} cm. Niemand hat den Schieber gehalten.`;
    evaluation.coreValues = Object.fromEntries(
      players.map((player) => {
        const entry = settled[player.id];
        const deviation = deviationOf(entry.fill, state.mark);
        return [
          player.id,
          {
            value: deviation,
            display: `${deviation} cm`,
            unit: "cm",
            better: "lower" as const,
            recordEligible: entry.spillAt === null && (entry.holds > 0 || entry.fill > 0),
          },
        ];
      }),
    );
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const sluice = buildSluiceView({
      phase,
      mark: state.mark,
      playAt: state.playAt,
      endsAt: state.endsAt,
      players: state.players,
      order: players,
      evaluation,
      now,
    });
    const inTask = phase === "task";
    return {
      gameId: "schleuse-horkheim",
      phase,
      kicker: "Schleuse Horkheim · Vier Kammern, eine Marke",
      headline: "Schleusen-Wärter",
      instruction:
        phase === "result"
          ? "Die Tore sind offen."
          : inTask
            ? "Halten füllt. Loslassen stoppt. Bleib an der Marke."
            : "Gleich öffnet ihr die Schieber.",
      detail: `Marke ${state.mark} cm · 45 Sekunden · wer am nächsten steht, gewinnt.`,
      cells: [],
      columns: 4,
      players: [],
      footer: phase === "result" ? "Der Letzte bekommt Trostpunkte." : "Jede Kammer gehört einer Person.",
      solution: evaluation?.solution ?? null,
      sluice,
    };
  },
  phone(state, playerId, _players, now, phase) {
    const raw = state.players[playerId];
    if (!raw) throw new Error("Du bist nicht in dieser Schleuse.");
    const entry = settle(raw, Math.min(now, state.endsAt), state);
    const deviation = deviationOf(entry.fill, state.mark);
    const sluice: FamilyMinigameSluicePhone = {
      fill: Math.round(entry.fill * 10) / 10,
      fillPercent: Math.min(100, Math.round((entry.fill / SCHLEUSE_SCALE_CM) * 1000) / 10),
      mark: state.mark,
      markPercent: Math.min(100, Math.round((state.mark / SCHLEUSE_SCALE_CM) * 1000) / 10),
      scale: SCHLEUSE_SCALE_CM,
      rate: Math.round(schleuseRateAt(Math.min(now, state.endsAt), state.playAt, entry.phase) * 10) / 10,
      holding: entry.holding,
      at: entry.at,
      endsAt: state.endsAt,
      deviation,
      near: deviation <= 2,
      spilled: entry.spillAt !== null,
    };
    return {
      gameId: "schleuse-horkheim",
      phase,
      title: "Schleusen-Wärter",
      instruction: "Halte den Daumen, bis der Pegel an der Marke steht.",
      detail: `Marke ${state.mark} cm`,
      mode: "tap",
      controls: ["hold"],
      hand: "Ein Daumen, ein Knopf.",
      disabled: phase !== "task" || entry.spillAt !== null,
      submitted: entry.spillAt !== null,
      status:
        phase === "countdown"
          ? "Gleich geht es los."
          : entry.spillAt !== null
            ? "Deine Kammer ist übergelaufen. Warte auf die anderen."
            : entry.holding
              ? "Wasser läuft. Loslassen bei der Marke."
              : entry.fill > 0
                ? `${Math.round(entry.fill * 10) / 10} cm · ${deviation} cm daneben`
                : "Schieber zu. Drücke und halte.",
      sluice,
    };
  },
};

export default schleuseHorkheim;
