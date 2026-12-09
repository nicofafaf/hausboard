/**
 * Karte 10 · Wartberg: Höhenblick (Böckingen & draußen, 10 s, Muster D).
 *
 * Eine Skyline mit Maßstab; geschätzt wird die Höhe eines benannten Bauwerks
 * in Metern. Am Handy ein Schieberegler von 0 bis 400 m, am TV die Silhouette
 * mit Zentimeter-… nein: mit Meterteilung.
 *
 * Die Höhen sind belegt, nicht erfunden:
 * - Kiliansturm 62 m – Stadt Heilbronn, Tourismus: „Der 62 Meter hohe
 *   Kiliansturm kann besichtigt werden.“ (Wikipedia nennt knapp 64 m.)
 * - Wartbergturm ca. 22,5 m – Wikipedia, Liste der Baudenkmäler in Heilbronn:
 *   „der, ausgehend vom umliegenden Gelände gemessene, ca. 22,5 Meter hohe Turm“.
 * - Neckarturm rund 45 m – goruma, Heilbronn: „12 Etagen bei einer Höhe von
 *   rund 45 m“.
 */
import type {
  FamilyMinigameEvaluation,
  FamilyMinigameModule,
  FamilyMinigameRow,
} from "./types";
import { scoreRows } from "./scoring";
import { cardPhone, cardTv, copy, pickOne } from "./karten-common";

export const HOEHEN_MAX_M = 400;

export interface Bauwerk {
  name: string;
  meters: number;
  quelle: string;
}

export const BAUWERKE: Bauwerk[] = [
  { name: "Kiliansturm", meters: 62, quelle: "Stadt Heilbronn, Tourismus (62 m)" },
  { name: "Wartbergturm", meters: 22.5, quelle: "Wikipedia, Baudenkmäler Heilbronn (ca. 22,5 m)" },
  { name: "Neckarturm", meters: 45, quelle: "goruma, Heilbronn (rund 45 m)" },
];

interface HoehenState {
  playAt: number;
  bauwerk: Bauwerk;
  guesses: Record<string, number | null>;
}

const wartbergHoehenblick: FamilyMinigameModule<HoehenState> = {
  id: "karte-10-wartberg-hoehenblick",
  title: "Wartberg: Höhenblick",
  description: "Eine Skyline mit Maßstab: Schätze die Höhe des genannten Bauwerks.",
  durationMs: 10_000,
  start(context) {
    return {
      playAt: context.playAt,
      bauwerk: pickOne(BAUWERKE, context.random),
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
        // Eine Höhe darf halbe Meter treffen (Wartbergturm: 22,5 m).
        [playerId]: Math.max(0, Math.min(HOEHEN_MAX_M, value)),
      },
    };
  },
  evaluate(state, players) {
    const rows: FamilyMinigameRow[] = players.map((player) => {
      const guess = state.guesses[player.id];
      const valid = guess !== null;
      const abweichung = valid ? Math.abs(guess - state.bauwerk.meters) : 0;
      return {
        playerId: player.id,
        name: player.name,
        score: valid ? 0 - abweichung : 0,
        label: valid
          ? `${guess} m · ${abweichung} m daneben`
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
            value: guess === null ? 0 : Math.abs(guess - state.bauwerk.meters),
            display:
              guess === null
                ? "keine Schätzung"
                : `${Math.abs(guess - state.bauwerk.meters)} m daneben`,
            unit: "m",
            better: "lower" as const,
            recordEligible: guess !== null,
          },
        ];
      }),
    );
    evaluation.solution = `${state.bauwerk.name}: ${state.bauwerk.meters} m`;
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const felder = 10;
    const proFeld = HOEHEN_MAX_M / felder;
    const cells = Array.from({ length: felder }, (_, index) => ({
      label: `${Math.round((index + 1) * proFeld)} m`,
      tone: "idle" as const,
    }));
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
      "karte-10-wartberg-hoehenblick",
      phase,
      "Wartberg: Höhenblick",
      phase === "result"
        ? `${state.bauwerk.name}: ${state.bauwerk.meters} m`
        : `Wie hoch ist der ${state.bauwerk.name}?`,
      "Ein Feld = 40 m",
      cells,
      felder,
      rows,
    );
    if (phase === "result") {
      view.solution = players
        .map((player) => {
          const guess = state.guesses[player.id];
          return guess === null
            ? `${player.name}: keine Schätzung`
            : `${player.name}: ${guess} m statt ${state.bauwerk.meters} m`;
        })
        .join(" · ");
      view.footer = `Höhe: ${state.bauwerk.quelle}`;
    }
    return view;
  },
  phone(state, playerId, _players, _now, phase) {
    const guess = state.guesses[playerId] ?? null;
    return cardPhone(
      "karte-10-wartberg-hoehenblick",
      phase,
      "Wartberg: Höhenblick",
      `Wie hoch ist der ${state.bauwerk.name}?`,
      "range",
      {
        min: 0,
        max: HOEHEN_MAX_M,
        step: 5,
        unit: "m",
        confirmLabel: "Höhe schätzen",
        detail: "Schätzung am Maßstab am TV.",
        submitted: guess !== null,
        disabled: phase !== "task" || guess !== null,
        status: guess === null ? "Schieber stellen, dann bestätigen." : `Deine Schätzung: ${guess} m.`,
      },
    );
  },
};

export default wartbergHoehenblick;
