/**
 * Karte 02 · Zahlenjagd am Campus (Bildung, 10 s, Muster A).
 *
 * Ein 5×4-Feld mit Zahlen, darüber die gesuchte Zahl oder die Rechnung, die
 * hinführt. Nach der Runde wird es schwerer: erst Suchen, dann Differenzen,
 * dann Produkte. Ein Fehltipp sperrt 200 ms, kostet aber keinen Punkt.
 */
import type {
  FamilyMinigameEvaluation,
  FamilyMinigameModule,
  FamilyMinigamePlayer,
  FamilyMinigameRow,
} from "./types";
import { scoreRows } from "./scoring";
import { cardPhone, cardTv, copy } from "./karten-common";

export const CAMPUS_COLUMNS = 5;
export const CAMPUS_ROWS = 4;
export const CAMPUS_TASK_MS = 2_000;
export const CAMPUS_LOCK_MS = 200;

type CampusStage = "suchen" | "differenz" | "produkt";

interface CampusTask {
  stage: CampusStage;
  question: string;
  answer: number;
}

interface CampusState {
  playAt: number;
  columns: number;
  cells: number[];
  tasks: CampusTask[];
  hits: Record<string, number>;
  solved: Record<string, number[]>;
  lockUntil: Record<string, number>;
}

function stageFor(round: number, index: number): CampusStage {
  const level = Math.max(1, round) + (index >= 3 ? 1 : 0);
  if (level <= 2) return "suchen";
  if (level <= 4) return "differenz";
  return "produkt";
}

/** Baut sechs Aufgaben und ein Feld, in dem jede Antwort wirklich liegt. */
export function buildCampusTasks(round: number, random: () => number): CampusTask[] {
  const tasks: CampusTask[] = [];
  for (let index = 0; index < 6; index += 1) {
    const stage = stageFor(round, index);
    if (stage === "suchen") {
      const answer = 12 + Math.floor(random() * 77);
      tasks.push({ stage, question: `Suche die Zahl ${answer}.`, answer });
    } else if (stage === "differenz") {
      const answer = 14 + Math.floor(random() * 61);
      const part = 11 + Math.floor(random() * 28);
      tasks.push({ stage, question: `Wie viel ist ${answer + part} − ${part}?`, answer });
    } else {
      const a = 2 + Math.floor(random() * 8);
      const b = 2 + Math.floor(random() * 8);
      tasks.push({ stage, question: `Wie viel ist ${a} × ${b}?`, answer: a * b });
    }
  }
  return tasks;
}

export function buildCampusCells(tasks: CampusTask[], random: () => number): number[] {
  const cells: number[] = [];
  const used = new Set<number>();
  for (const task of tasks) {
    if (used.has(task.answer)) continue;
    used.add(task.answer);
    cells.push(task.answer);
  }
  // Auffüllen ohne Endlosschleife: Ein fester Zufallswert darf das Feld nicht
  // blockieren, deshalb läuft der Startwert in Siebenerschritten durch 12–99.
  const start = 12 + Math.floor(random() * 88);
  for (let offset = 0; cells.length < CAMPUS_COLUMNS * CAMPUS_ROWS && offset < 100; offset += 1) {
    const value = 12 + ((start - 12 + offset * 7) % 88);
    if (used.has(value)) continue;
    used.add(value);
    cells.push(value);
  }
  return cells.sort((first, second) => first - second);
}

const zahlenjagdCampus: FamilyMinigameModule<CampusState> = {
  id: "karte-02-zahlenjagd-campus",
  title: "Zahlenjagd am Campus",
  description: "Finde im Zahlenfeld die Kachel zur gesuchten Zahl oder Rechnung.",
  durationMs: 10_000,
  start(context) {
    const tasks = buildCampusTasks(context.round, context.random);
    return {
      playAt: context.playAt,
      columns: CAMPUS_COLUMNS,
      cells: buildCampusCells(tasks, context.random),
      tasks,
      hits: Object.fromEntries(context.players.map((player) => [player.id, 0])),
      solved: Object.fromEntries(context.players.map((player) => [player.id, []])),
      lockUntil: Object.fromEntries(context.players.map((player) => [player.id, 0])),
    };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "cell") return state;
    if (at < (state.lockUntil[playerId] ?? 0)) return state;
    const index = Number(input.index ?? input.value);
    if (!Number.isInteger(index) || index < 0 || index >= state.cells.length) return state;
    const taskIndex = Math.min(
      state.tasks.length - 1,
      Math.max(0, Math.floor((at - state.playAt) / CAMPUS_TASK_MS)),
    );
    const task = state.tasks[taskIndex];
    if (!task) return state;
    if ((state.solved[playerId] ?? []).includes(taskIndex)) return state;
    if (state.cells[index] !== task.answer) {
      // Ein Fehltipp kostet keine Punkte, nur 200 ms Sperre.
      return { ...copy(state), lockUntil: { ...state.lockUntil, [playerId]: at + CAMPUS_LOCK_MS } };
    }
    const next = copy(state);
    next.hits[playerId] = (next.hits[playerId] ?? 0) + 1;
    next.solved[playerId] = [...(next.solved[playerId] ?? []), taskIndex];
    return next;
  },
  evaluate(state, players) {
    const rows: FamilyMinigameRow[] = players.map((player) => ({
      playerId: player.id,
      name: player.name,
      score: state.hits[player.id] ?? 0,
      label: `${state.hits[player.id] ?? 0} Treffer`,
      valid: (state.hits[player.id] ?? 0) > 0,
    }));
    const evaluation: FamilyMinigameEvaluation = scoreRows(rows, players);
    evaluation.coreValues = Object.fromEntries(
      rows.map((row) => [
        row.playerId,
        { value: row.score, display: `${row.score} Treffer`, unit: "Treffer", better: "higher" as const },
      ]),
    );
    // Gleiche Aufgaben (etwa bei festem Zufall) nicht sechsmal wiederholen.
    const seen = new Set<string>();
    evaluation.solution = state.tasks
      .filter((task) => {
        if (seen.has(task.question)) return false;
        seen.add(task.question);
        return true;
      })
      .map((task) => `${task.question} → ${task.answer}`)
      .join(" · ");
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const taskIndex = Math.min(
      state.tasks.length - 1,
      Math.max(0, Math.floor((now - state.playAt) / CAMPUS_TASK_MS)),
    );
    const task = state.tasks[taskIndex];
    const cells = state.cells.map((value) => ({
      label: String(value),
      tone:
        phase === "result" && task && value === task.answer ? ("good" as const) : ("idle" as const),
    }));
    const rows = players.map((player) => {
      const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
      return {
        playerId: player.id,
        name: player.name,
        status: phase === "result" ? row?.label ?? "–" : `${state.hits[player.id] ?? 0} Treffer`,
        tone: phase === "result" ? (row?.valid ? ("good" as const) : ("bad" as const)) : ("idle" as const),
      };
    });
    const view = cardTv(
      "karte-02-zahlenjagd-campus",
      phase,
      "Zahlenjagd am Campus",
      phase === "result"
        ? (task ? `Aufgabe: ${task.question}` : "Vorbei.")
        : task?.question ?? "Suche die Zahl.",
      task
        ? task.stage === "suchen"
          ? "Stufe 1 · Suchen"
          : task.stage === "differenz"
            ? "Stufe 2 · Differenz"
            : "Stufe 3 · Produkt"
        : null,
      cells,
      state.columns,
      rows,
    );
    if (phase === "result" && evaluation) view.solution = evaluation.solution;
    return view;
  },
  phone(state, playerId, _players, now, phase) {
    const taskIndex = Math.min(
      state.tasks.length - 1,
      Math.max(0, Math.floor((now - state.playAt) / CAMPUS_TASK_MS)),
    );
    const task = state.tasks[taskIndex];
    const locked = now < (state.lockUntil[playerId] ?? 0);
    return cardPhone(
      "karte-02-zahlenjagd-campus",
      phase,
      "Zahlenjagd am Campus",
      task?.question ?? "Suche die Zahl.",
      "grid",
      {
        columns: state.columns,
        options: state.cells.map((value, index) => ({ id: String(index), label: String(value) })),
        disabled: phase !== "task",
        status:
          phase === "result"
            ? "Vorbei."
            : locked
              ? "Kurz gesperrt – 200 ms."
              : `${state.hits[playerId] ?? 0} Treffer`,
        detail: "Falsche Kachel: 200 ms Sperre, kein Punktabzug.",
      },
    );
  },
};

export default zahlenjagdCampus;
