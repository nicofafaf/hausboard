/**
 * Karte 09 · Deutschhof: Was passt nicht? (Bildung, 8 s, Muster A).
 *
 * Sechs Motive, fünf gehören zusammen, eines nicht. Gesucht ist das falsche
 * Motiv. Ein Fehltipp kostet 200 ms Sperre, ein Treffer beendet das Muster.
 * Zwei Muster in acht Sekunden, je eines für alle gleichzeitig.
 *
 * Die Motive sind echte Orte und Dinge aus Heilbronn und dem Umland; es gibt
 * keine Platzhalterbilder, sondern benannte Motive als Text.
 */
import type {
  FamilyMinigameEvaluation,
  FamilyMinigameModule,
  FamilyMinigameRow,
} from "./types";
import { scoreRows } from "./scoring";
import { cardPhone, cardTv, copy } from "./karten-common";

export const DEUTSCHHOF_SLOT_MS = 4_000;
export const DEUTSCHHOF_SPERRE_MS = 200;

interface MotivSet {
  category: string;
  items: string[];
  odd: string;
}

/** Jedes Set: fünf Motive einer Gruppe und ein Motiv, das nicht dazugehört. */
export const DEUTSCHHOF_SETS: MotivSet[] = [
  {
    category: "Flüsse",
    items: ["Neckar", "Kocher", "Jagst", "Sulm", "Enz"],
    odd: "Kilianskirche",
  },
  {
    category: "Museen",
    items: [
      "Zweirad- und NSU-Museum",
      "experimenta",
      "Kunsthalle Vogelmann",
      "Stadtarchiv",
      "Museum im Deutschhof",
    ],
    odd: "Neckarsteg",
  },
  {
    category: "Bauwerke in Heilbronn",
    items: ["Kilianskirche", "Rathaus", "Bollwerksturm", "Wartbergturm", "Käthchenhaus"],
    odd: "Brezel",
  },
  {
    category: "Stadtteile",
    items: ["Böckingen", "Sontheim", "Neckargartach", "Klingenberg", "Biberach"],
    odd: "Lauffen",
  },
];

interface MotivPuzzle {
  category: string;
  /** Sechs Motive in fester Folge. */
  labels: string[];
  wrong: number;
}

interface DeutschhofState {
  playAt: number;
  endsAt: number;
  puzzles: MotivPuzzle[];
  /** Nur der Treffer zählt; Fehltipps stehen nur als Sperre im Weg. */
  hits: Record<string, number[]>;
  lockedUntil: Record<string, number>;
}

function buildPuzzle(random: () => number, index: number): MotivPuzzle {
  const set = DEUTSCHHOF_SETS[index % DEUTSCHHOF_SETS.length];
  // Feste Verschiebung statt Zufall: kein Zurückweisen, keine Endlosschleife.
  const shift = Math.floor(random() * set.items.length) % set.items.length;
  const labels = set.items.map((_, position) => set.items[(position + shift) % set.items.length]);
  const wrong = Math.floor(random() * (labels.length + 1)) % (labels.length + 1);
  labels.splice(wrong, 0, set.odd);
  return { category: set.category, labels, wrong };
}

export function deutschhofSlot(state: { playAt: number; puzzles: MotivPuzzle[] }, now: number): number {
  const slot = Math.floor((now - state.playAt) / DEUTSCHHOF_SLOT_MS);
  return Math.min(state.puzzles.length - 1, Math.max(0, slot));
}

const deutschhofWasPasstNicht: FamilyMinigameModule<DeutschhofState> = {
  id: "karte-09-deutschhof-was-passt-nicht",
  title: "Deutschhof: Was passt nicht?",
  description: "Sechs Motive, fünf gehören zusammen: Tippe das falsche an.",
  durationMs: 8_000,
  start(context) {
    const puzzles: MotivPuzzle[] = [];
    for (let index = 0; index < 2; index += 1) puzzles.push(buildPuzzle(context.random, index));
    return {
      playAt: context.playAt,
      endsAt: context.endsAt,
      puzzles,
      hits: Object.fromEntries(context.players.map((player) => [player.id, []])),
      lockedUntil: Object.fromEntries(context.players.map((player) => [player.id, 0])),
    };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "cell") return state;
    if (at < state.playAt || at > state.endsAt) return state;
    if ((state.lockedUntil[playerId] ?? 0) > at) return state;
    const slot = deutschhofSlot(state, at);
    const puzzle = state.puzzles[slot];
    const index = Number(input.index ?? input.value);
    if (!Number.isInteger(index) || index < 0 || index >= puzzle.labels.length) return state;
    const mine = state.hits[playerId];
    if (!mine || mine.includes(slot)) return state;
    if (index !== puzzle.wrong) {
      // Fehltipp: 200 ms Sperre, das Muster läuft weiter.
      return {
        ...copy(state),
        lockedUntil: { ...state.lockedUntil, [playerId]: at + DEUTSCHHOF_SPERRE_MS },
      };
    }
    return {
      ...copy(state),
      hits: { ...state.hits, [playerId]: [...mine, slot] },
    };
  },
  evaluate(state, players) {
    const rows: FamilyMinigameRow[] = players.map((player) => {
      const hits = state.hits[player.id] ?? [];
      return {
        playerId: player.id,
        name: player.name,
        score: hits.length,
        label: `${hits.length} von ${state.puzzles.length} Motiven gefunden`,
        valid: hits.length > 0,
      };
    });
    const evaluation: FamilyMinigameEvaluation = scoreRows(rows, players);
    evaluation.coreValues = Object.fromEntries(
      rows.map((row) => [
        row.playerId,
        {
          value: (state.hits[row.playerId] ?? []).length,
          display: row.valid ? row.label : "kein Motiv gefunden",
          unit: "Treffer",
          better: "higher" as const,
          recordEligible: row.valid,
        },
      ]),
    );
    evaluation.solution = state.puzzles
      .map((puzzle, index) => `Muster ${index + 1}: ${puzzle.labels[puzzle.wrong]} passt nicht`)
      .join(" · ");
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const slot = deutschhofSlot(state, now);
    const puzzle = state.puzzles[slot];
    const cells = puzzle.labels.map((label, index) => ({
      label,
      tone:
        phase === "result" && index === puzzle.wrong
          ? ("good" as const)
          : ("idle" as const),
    }));
    return cardTv(
      "karte-09-deutschhof-was-passt-nicht",
      phase,
      "Deutschhof: Was passt nicht?",
      phase === "result" ? `Falsch war: ${puzzle.labels[puzzle.wrong]}` : "Fünf gehören zusammen, eines nicht.",
      `Muster ${slot + 1} von ${state.puzzles.length} · Thema: ${puzzle.category}`,
      cells,
      3,
      players.map((player) => {
        const hits = state.hits[player.id] ?? [];
        const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
        return {
          playerId: player.id,
          name: player.name,
          status:
            phase === "result"
              ? row?.label ?? "–"
              : hits.includes(slot)
                ? "gefunden"
                : "sucht",
          tone: phase === "result"
            ? row?.valid
              ? ("good" as const)
              : ("bad" as const)
            : hits.includes(slot)
              ? ("done" as const)
              : ("waiting" as const),
        };
      }),
    );
  },
  phone(state, playerId, _players, now, phase) {
    const slot = deutschhofSlot(state, now);
    const puzzle = state.puzzles[slot];
    const hits = state.hits[playerId] ?? [];
    const gefunden = hits.includes(slot);
    return cardPhone(
      "karte-09-deutschhof-was-passt-nicht",
      phase,
      "Deutschhof: Was passt nicht?",
      "Tippe das Motiv an, das nicht dazugehört.",
      "grid",
      {
        // Drei Spalten am Handy; lange Motivnamen brechen im Knopf um.
        columns: 3,
        options: puzzle.labels.map((label, index) => ({ id: String(index), label })),
        detail: `Muster ${slot + 1} von ${state.puzzles.length} · Fehltipp kostet 200 ms`,
        submitted: gefunden,
        disabled: phase !== "task" || gefunden || now > state.endsAt,
        status: gefunden ? "Gefunden. Warte auf das nächste Muster." : "Sechs Motive, ein Fehltipp.",
      },
    );
  },
};

export default deutschhofWasPasstNicht;
