/**
 * Karte 04 · Neckarturm: Wie weit? (Heilbronn Mitte, 10 s, Muster D).
 *
 * Zwei Marker stehen auf einer Karte mit Maßstab; geschätzt wird die Strecke
 * in Metern. Am Handy ein Schieberegler von 0 bis 2000 Metern und ein großer
 * Bestätigen-Knopf. Kleinste Abweichung gewinnt, aufgelöst wird mit beiden
 * Zahlen nebeneinander.
 */
import type {
  FamilyMinigameEvaluation,
  FamilyMinigameModule,
  FamilyMinigamePlayer,
  FamilyMinigameRow,
} from "./types";
import { scoreRows } from "./scoring";
import { cardPhone, cardTv, copy, pickOne } from "./karten-common";

export const TURM_MAX_METERS = 2_000;
export const TURM_COLUMNS = 4;
const TURM_SCALES = [50, 100, 200, 250] as const;

interface TurmState {
  playAt: number;
  metersPerField: number;
  fields: number;
  targetMeters: number;
  guesses: Record<string, number | null>;
}

/** Ganze Felder in halben Schritten: 1,5 bis 9,0. */
export function turmFields(random: () => number): number {
  return (3 + Math.floor(random() * 13)) / 2;
}

const neckarturmWieWeit: FamilyMinigameModule<TurmState> = {
  id: "karte-04-neckarturm-wie-weit",
  title: "Neckarturm: Wie weit?",
  description: "Zwei Marker auf der Karte: Schätze die Strecke in Metern.",
  durationMs: 10_000,
  start(context) {
    const metersPerField = pickOne(TURM_SCALES, context.random);
    const fields = turmFields(context.random);
    return {
      playAt: context.playAt,
      metersPerField,
      fields,
      targetMeters: Math.round(fields * metersPerField),
      guesses: Object.fromEntries(context.players.map((player) => [player.id, null])),
    };
  },
  input(state, playerId, input) {
    if (input.kind !== "estimate") return state;
    const value = Number(input.value);
    if (!Number.isFinite(value)) return state;
    if (!(playerId in state.guesses) || state.guesses[playerId] !== null) return state;
    return {
      ...copy(state),
      guesses: {
        ...state.guesses,
        [playerId]: Math.max(0, Math.min(TURM_MAX_METERS, Math.round(value))),
      },
    };
  },
  evaluate(state, players) {
    const rows: FamilyMinigameRow[] = players.map((player) => {
      const guess = state.guesses[player.id];
      const valid = guess !== null;
      const deviation = valid ? Math.abs(guess - state.targetMeters) : 0;
      return {
        playerId: player.id,
        name: player.name,
        // Kleinste Abweichung gewinnt; das negative Vorzeichen dreht die Rangfolge.
        score: valid ? 0 - deviation : 0,
        label: valid
          ? `geschätzt ${guess} m · ${deviation} m daneben`
          : "keine Schätzung",
        valid,
      };
    });
    const evaluation: FamilyMinigameEvaluation = scoreRows(rows, players);
    evaluation.coreValues = Object.fromEntries(
      rows.map((row) => {
        const guess = state.guesses[row.playerId];
        return [
          row.playerId,
          {
            value: guess === null ? 0 : Math.abs(guess - state.targetMeters),
            display: guess === null ? "keine Schätzung" : `${Math.abs(guess - state.targetMeters)} m daneben`,
            unit: "m",
            better: "lower" as const,
            recordEligible: guess !== null,
          },
        ];
      }),
    );
    evaluation.solution = `Echte Strecke: ${state.targetMeters} m`;
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    // Die Marker sitzen am Anfang und Ende der Strecke; die Felder dazwischen
    // sind der Maßstab. Wie viele Felder es sind, steht bewusst nirgends.
    const span = Math.ceil(state.fields);
    const cells = Array.from({ length: (span + 1) * TURM_COLUMNS }, (_, index) => {
      if (index === 0) return { label: "A", tone: "active" as const };
      if (index === span) return { label: "B", tone: "active" as const };
      return { label: "·", tone: "idle" as const };
    });
    const rows = players.map((player) => {
      const guess = state.guesses[player.id];
      const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
      return {
        playerId: player.id,
        name: player.name,
        status:
          phase === "result"
            ? row?.label ?? "–"
            : guess === null
              ? "schätzt noch"
              : `${guess} m geschätzt`,
        value: guess === null ? "?" : `${guess} m`,
        tone: phase === "result"
          ? row?.valid
            ? ("good" as const)
            : ("bad" as const)
          : guess === null
            ? ("waiting" as const)
            : ("done" as const),
      };
    });
    const view = cardTv(
      "karte-04-neckarturm-wie-weit",
      phase,
      "Neckarturm: Wie weit?",
      phase === "result"
        ? `Echte Strecke: ${state.targetMeters} m`
        : "Wie weit ist es von A nach B?",
      `Maßstab: ein Feld = ${state.metersPerField} m`,
      cells,
      TURM_COLUMNS,
      rows,
    );
    if (phase === "result") {
      view.solution = players
        .map((player) => {
          const guess = state.guesses[player.id];
          return guess === null
            ? `${player.name}: keine Schätzung`
            : `${player.name}: ${guess} m statt ${state.targetMeters} m`;
        })
        .join(" · ");
    }
    return view;
  },
  phone(state, playerId, _players, _now, phase) {
    const guess = state.guesses[playerId] ?? null;
    return cardPhone(
      "karte-04-neckarturm-wie-weit",
      phase,
      "Neckarturm: Wie weit?",
      "Wie viele Meter liegen zwischen A und B?",
      "range",
      {
        min: 0,
        max: TURM_MAX_METERS,
        step: 10,
        confirmLabel: "Strecke schätzen",
        detail: `Maßstab: ein Feld = ${state.metersPerField} m`,
        submitted: guess !== null,
        disabled: phase !== "task" || guess !== null,
        status: guess === null ? "Schieber stellen, dann bestätigen." : `Deine Schätzung: ${guess} m.`,
      },
    );
  },
};

export default neckarturmWieWeit;
