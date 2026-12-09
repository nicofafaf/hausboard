/**
 * Karte 01 · Hafen-Blitz (Neckar, 8 s, Muster A).
 *
 * Vier Kräne zeigen nacheinander ein Signal: grün heißt tippen, rot heißt
 * stehen lassen. Der Server baut die Signalfolge beim Start aus dem Seed und
 * wertet jeden Tipp gegen die Serverzeit aus; der Client schickt nur den Kran.
 */
import type {
  FamilyMinigameEvaluation,
  FamilyMinigameModule,
  FamilyMinigamePlayer,
  FamilyMinigameRow,
} from "./types";
import { scoreRows } from "./scoring";
import { cardPhone, cardTv, copy } from "./karten-common";

export const HAFEN_CRANES = 4;
/** Grün steht lange genug, dass niemand schneller als 300 ms reagieren muss. */
export const HAFEN_GREEN_MS = 700;
export const HAFEN_RED_MS = 550;
const HAFEN_GAP_MS = 900;
const HAFEN_FIRST_MS = 500;
const HAFEN_LAST_MS = 150;

interface HafenSignal {
  at: number;
  until: number;
  crane: number;
  green: boolean;
}

interface HafenTap {
  playerId: string;
  at: number;
  crane: number;
  outcome: "treffer" | "fehltipp";
}

interface HafenState {
  playAt: number;
  signals: HafenSignal[];
  taps: HafenTap[];
  hits: Record<string, number>;
  misses: Record<string, number>;
}

function craneName(crane: number): string {
  return `Kran ${crane + 1}`;
}

/** Das Signal, das zum Zeitpunkt `at` an diesem Kran steht. */
export function activeHafenSignal(state: HafenState, crane: number, at: number): HafenSignal | null {
  return (
    state.signals.find((signal) => signal.crane === crane && signal.at <= at && at < signal.until) ??
    null
  );
}

const hafenBlitz: FamilyMinigameModule<HafenState> = {
  id: "karte-01-hafen-blitz",
  title: "Hafen-Blitz",
  description: "Vier Kräne, ein Takt: Bei Grün tippen, bei Rot stehen lassen.",
  durationMs: 8_000,
  start(context) {
    const signals: HafenSignal[] = [];
    let at = context.playAt + HAFEN_FIRST_MS;
    while (at + HAFEN_GREEN_MS < context.endsAt - HAFEN_LAST_MS && signals.length < 9) {
      const crane = Math.floor(context.random() * HAFEN_CRANES);
      // Rund ein Drittel der Signale ist rot; Rot ist nie zweimal hintereinander.
      const previous = signals[signals.length - 1];
      const green = previous && !previous.green ? true : context.random() > 0.34;
      const until = at + (green ? HAFEN_GREEN_MS : HAFEN_RED_MS);
      signals.push({ at, until, crane, green });
      at = until + HAFEN_GAP_MS;
    }
    return {
      playAt: context.playAt,
      signals,
      taps: [],
      hits: Object.fromEntries(context.players.map((player) => [player.id, 0])),
      misses: Object.fromEntries(context.players.map((player) => [player.id, 0])),
    };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "choice") return state;
    const crane = Number(input.value);
    if (!Number.isInteger(crane) || crane < 0 || crane >= HAFEN_CRANES) return state;
    const signal = activeHafenSignal(state, crane, at);
    const correct = Boolean(signal?.green);
    if (correct) {
      // Ein grünes Signal zählt pro Person genau einmal.
      const already = state.taps.some(
        (tap) => tap.playerId === playerId && tap.outcome === "treffer" && tap.at >= signal!.at && tap.at < signal!.until,
      );
      if (already) return state;
    }
    const next = copy(state);
    next.taps.push({ playerId, at, crane, outcome: correct ? "treffer" : "fehltipp" });
    if (correct) next.hits[playerId] = (next.hits[playerId] ?? 0) + 1;
    else next.misses[playerId] = (next.misses[playerId] ?? 0) + 1;
    return next;
  },
  evaluate(state, players) {
    const rows: FamilyMinigameRow[] = players.map((player) => {
      const hits = state.hits[player.id] ?? 0;
      const misses = state.misses[player.id] ?? 0;
      // Ein Fehltipp kostet einen Treffer, aber nie unter null.
      const score = Math.max(0, hits - misses);
      return {
        playerId: player.id,
        name: player.name,
        score,
        label: `${hits} Treffer · ${misses} Fehltipps`,
        valid: hits > 0,
      };
    });
    const evaluation: FamilyMinigameEvaluation = scoreRows(rows, players);
    evaluation.coreValues = Object.fromEntries(
      rows.map((row) => [
        row.playerId,
        {
          value: row.score,
          display: `${row.score} Treffer`,
          unit: "Treffer",
          better: "higher" as const,
        },
      ]),
    );
    const best = evaluation.rows.find((row) => row.valid);
    evaluation.solution = best
      ? `${best.name} hält ${best.score} Treffer`
      : "Kein Treffer. Bei Grün tippen, bei Rot stehen lassen.";
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const cells = Array.from({ length: HAFEN_CRANES }, (_, crane) => {
      if (now < state.playAt) return { label: craneName(crane), tone: "idle" as const };
      const signal = activeHafenSignal(state, crane, now);
      return {
        label: signal ? `${craneName(crane)} · ${signal.green ? "grün" : "rot"}` : craneName(crane),
        tone: signal ? (signal.green ? ("good" as const) : ("bad" as const)) : ("idle" as const),
      };
    });
    const rows = players.map((player) => {
      const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
      return {
        playerId: player.id,
        name: player.name,
        status:
          phase === "result"
            ? row?.label ?? "–"
            : `${state.hits[player.id] ?? 0} Treffer · ${state.misses[player.id] ?? 0} Fehltipps`,
        tone: phase === "result" ? (row?.valid ? ("good" as const) : ("bad" as const)) : ("idle" as const),
      };
    });
    const view = cardTv(
      "karte-01-hafen-blitz",
      phase,
      "Hafen-Blitz",
      phase === "result"
        ? "Vorbei. Die Treffer entscheiden."
        : "Grün: tippen. Rot: stehen lassen.",
      "Das Tempo-Band oben läuft mit; bei Rot kostet ein Tipp einen Treffer.",
      cells,
      2,
      rows,
    );
    if (phase === "result" && evaluation) view.solution = evaluation.solution;
    return view;
  },
  phone(state, playerId, _players, now, phase) {
    const active = state.signals.some((signal) => signal.at <= now && now < signal.until);
    return cardPhone(
      "karte-01-hafen-blitz",
      phase,
      "Hafen-Blitz",
      "Tippe den Kran mit grünem Licht.",
      "choice",
      {
        layout: "zones",
        columns: 2,
        options: Array.from({ length: HAFEN_CRANES }, (_, crane) => ({
          id: String(crane),
          label: craneName(crane),
        })),
        disabled: phase !== "task",
        status:
          phase === "result"
            ? "Vorbei."
            : `${state.hits[playerId] ?? 0} Treffer · ${state.misses[playerId] ?? 0} Fehltipps`,
        detail: active ? "Jetzt läuft ein Signal." : "Warte auf das nächste Signal.",
      },
    );
  },
};

export default hafenBlitz;
