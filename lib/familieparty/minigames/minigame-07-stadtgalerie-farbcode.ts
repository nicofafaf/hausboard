/**
 * Karte 07 · Stadtgalerie: Farbcode (Bildung, 10 s, Muster B).
 *
 * Eine Reihe aus drei Farben und Formen läuft über sechs Plätze, an einer
 * Stelle klafft eine Lücke. Gewählt wird die Form, die dort weiterläuft.
 * Ab dem dritten Muster ist die Reihe verschoben: Sie beginnt nicht mehr bei
 * der ersten Form, der Rhythmus bleibt derselbe.
 *
 * Gewertet wird die Zahl der richtig gefüllten Lücken, bei Gleichstand die
 * längste Serie. Am Handy stehen drei große Knöpfe, am TV die ganze Reihe.
 */
import type {
  FamilyMinigameEvaluation,
  FamilyMinigameModule,
  FamilyMinigameRow,
} from "./types";
import { scoreRows } from "./scoring";
import { cardPhone, cardTv, copy, shuffle } from "./karten-common";

export const GALERIE_SERIES = 6;
export const GALERIE_PUZZLES = 5;
export const GALERIE_SLOT_MS = 3_500;

/** Vier Formen, aus denen die Reihe ihren Rhythmus zieht. */
export const GALERIE_SYMBOLS = [
  "Kreis rot",
  "Dreieck blau",
  "Quadrat gelb",
  "Raute grün",
] as const;

export interface GaleriePuzzle {
  /** Drei Formen in fester Folge; die vierte bleibt außen vor. */
  cycle: number[];
  /** Ab dem dritten Muster beginnt die Reihe eine Stelle später. */
  offset: number;
  gap: number;
  options: number[];
}

function buildPuzzle(random: () => number, index: number): GaleriePuzzle {
  // Ohne Zurückweisen: Ein fester Zufallswert darf keine Schleife blockieren.
  const start = Math.floor(random() * GALERIE_SYMBOLS.length) % GALERIE_SYMBOLS.length;
  const cycle = [
    start,
    (start + 1) % GALERIE_SYMBOLS.length,
    (start + 2) % GALERIE_SYMBOLS.length,
  ];
  const offset = index < 2 ? 0 : 1;
  const gap = Math.floor(random() * GALERIE_SERIES) % GALERIE_SERIES;
  const answer = cycle[(gap + offset) % cycle.length];
  const others = cycle.filter((symbol) => symbol !== answer).slice(0, 2);
  return { cycle, offset, gap, options: shuffle([answer, ...others], random) };
}

export function symbolAt(puzzle: GaleriePuzzle, index: number): number {
  return puzzle.cycle[(index + puzzle.offset) % puzzle.cycle.length];
}

export function galerieAnswer(puzzle: GaleriePuzzle): number {
  return symbolAt(puzzle, puzzle.gap);
}

interface GalerieAnswer {
  slot: number;
  option: number;
}

interface GalerieState {
  playAt: number;
  endsAt: number;
  puzzles: GaleriePuzzle[];
  answers: Record<string, GalerieAnswer[]>;
}

/** Muster, das gerade dran ist; nach dem letzten bleibt das letzte stehen. */
export function galerieSlot(state: { playAt: number; puzzles: GaleriePuzzle[] }, now: number): number {
  const slot = Math.floor((now - state.playAt) / GALERIE_SLOT_MS);
  return Math.min(state.puzzles.length - 1, Math.max(0, slot));
}

const stadtgalerieFarbcode: FamilyMinigameModule<GalerieState> = {
  id: "karte-07-stadtgalerie-farbcode",
  title: "Stadtgalerie: Farbcode",
  description: "Eine Formenreihe mit einer Lücke: Wähle die Form, die dort weiterläuft.",
  durationMs: 10_000,
  start(context) {
    const puzzles: GaleriePuzzle[] = [];
    for (let index = 0; index < GALERIE_PUZZLES; index += 1) {
      puzzles.push(buildPuzzle(context.random, index));
    }
    return {
      playAt: context.playAt,
      endsAt: context.endsAt,
      puzzles,
      answers: Object.fromEntries(context.players.map((player) => [player.id, []])),
    };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "choice") return state;
    if (at < state.playAt || at > state.endsAt) return state;
    const option = Number(input.value);
    if (!Number.isInteger(option)) return state;
    const slot = galerieSlot(state, at);
    const puzzle = state.puzzles[slot];
    if (option < 0 || option >= puzzle.options.length) return state;
    const mine = state.answers[playerId];
    if (!mine || mine.some((entry) => entry.slot === slot)) return state;
    return {
      ...copy(state),
      answers: { ...state.answers, [playerId]: [...mine, { slot, option }] },
    };
  },
  evaluate(state, players) {
    const rows: FamilyMinigameRow[] = players.map((player) => {
      const mine = [...(state.answers[player.id] ?? [])].sort((a, b) => a.slot - b.slot);
      let correct = 0;
      let streak = 0;
      let best = 0;
      for (const entry of mine) {
        const puzzle = state.puzzles[entry.slot];
        const right = puzzle.options[entry.option] === galerieAnswer(puzzle);
        if (right) {
          correct += 1;
          streak += 1;
          best = Math.max(best, streak);
        } else {
          streak = 0;
        }
      }
      return {
        playerId: player.id,
        name: player.name,
        // Treffer zählen, die längste Serie entscheidet den Gleichstand.
        score: correct * 1_000 + best,
        label: mine.length === 0 ? "keine Lücke" : `${correct} Lücken richtig · Serie ${best}`,
        valid: mine.length > 0,
      };
    });
    const evaluation: FamilyMinigameEvaluation = scoreRows(rows, players);
    evaluation.coreValues = Object.fromEntries(
      rows.map((row) => {
        const correct = Math.floor(row.score / 1_000);
        return [
          row.playerId,
          {
            value: correct,
            display: row.valid ? `${correct} Lücken richtig` : "keine Lücke",
            unit: "Lücken",
            better: "higher" as const,
            recordEligible: row.valid,
          },
        ];
      }),
    );
    evaluation.solution = state.puzzles
      .map((puzzle, index) => `Lücke ${index + 1}: ${GALERIE_SYMBOLS[galerieAnswer(puzzle)]}`)
      .join(" · ");
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const slot = galerieSlot(state, now);
    const puzzle = state.puzzles[slot];
    const cells = Array.from({ length: GALERIE_SERIES }, (_, index) => {
      if (index === puzzle.gap) {
        return phase === "result"
          ? { label: GALERIE_SYMBOLS[galerieAnswer(puzzle)], tone: "good" as const }
          : { label: "?", tone: "active" as const };
      }
      return { label: GALERIE_SYMBOLS[symbolAt(puzzle, index)], tone: "idle" as const };
    });
    return cardTv(
      "karte-07-stadtgalerie-farbcode",
      phase,
      "Stadtgalerie: Farbcode",
      phase === "result" ? "Aufgelöst." : "Welche Form gehört in die Lücke?",
      `Muster ${slot + 1} von ${state.puzzles.length}${puzzle.offset > 0 ? " · Reihe verschoben" : ""}`,
      cells,
      GALERIE_SERIES,
      players.map((player) => {
        const mine = (state.answers[player.id] ?? []).find((entry) => entry.slot === slot);
        const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
        return {
          playerId: player.id,
          name: player.name,
          status:
            phase === "result"
              ? row?.label ?? "–"
              : mine
                ? `${GALERIE_SYMBOLS[puzzle.options[mine.option]]} gewählt`
                : "überlegt",
          tone: phase === "result"
            ? row?.valid
              ? ("good" as const)
              : ("bad" as const)
            : mine
              ? ("done" as const)
              : ("waiting" as const),
        };
      }),
    );
  },
  phone(state, playerId, _players, now, phase) {
    const slot = galerieSlot(state, now);
    const puzzle = state.puzzles[slot];
    const mine = (state.answers[playerId] ?? []).find((entry) => entry.slot === slot);
    const vorbei = now > state.endsAt;
    return cardPhone(
      "karte-07-stadtgalerie-farbcode",
      phase,
      "Stadtgalerie: Farbcode",
      "Welche Form gehört in die Lücke?",
      "choice",
      {
        options: puzzle.options.map((symbol, index) => ({
          id: String(index),
          label: GALERIE_SYMBOLS[symbol],
        })),
        detail: `Muster ${slot + 1} von ${state.puzzles.length} · Reihe am TV`,
        submitted: Boolean(mine),
        disabled: phase !== "task" || Boolean(mine) || vorbei,
        status: mine
          ? `Gewählt: ${GALERIE_SYMBOLS[puzzle.options[mine.option]]}.`
          : vorbei
            ? "Zeit ist um."
            : "Ein Tipp je Muster.",
      },
    );
  },
};

export default stadtgalerieFarbcode;
