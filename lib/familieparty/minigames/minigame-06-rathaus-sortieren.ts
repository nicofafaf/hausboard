/**
 * Karte 06 · Rathaus: Sortieren (Heilbronn Mitte, 15 s, Muster A).
 *
 * Vier bis sechs Werte kommen in die richtige Reihenfolge. Am Handy schiebt
 * man die Karten mit den Pfeilen und bestätigt mit „Fertig“. Gewertet werden
 * die richtigen Nachbarschaftspaare; „Fertig“ innerhalb der Zeit gibt ein
 * Paar Bonus.
 *
 * Alle Zahlen stammen aus vorhandenen Daten des Projekts; jede Aufgabe nennt
 * ihre Quelle in einem Satz und zeigt sie am TV.
 */
import type {
  FamilyMinigameEvaluation,
  FamilyMinigameModule,
  FamilyMinigameRow,
} from "./types";
import { scoreRows } from "./scoring";
import { cardPhone, cardTv, copy, pickOne, shuffle } from "./karten-common";

export interface RathausWert {
  label: string;
  value: number;
  unit: string;
}

export interface RathausSatz {
  criterion: string;
  direction: "asc" | "desc";
  source: string;
  values: RathausWert[];
}

/**
 * Quellen: `catalog.ts` (Spieldauer D der Karten), `FAMILIEPARTY-PLAN.md`
 * (Item-Preise und Rundenzahlen) und `board-graph.ts` (Feldnummern).
 */
export const RATHAUS_SETS: RathausSatz[] = [
  {
    criterion: "kürzeste Spieldauer zuerst",
    direction: "asc",
    source: "Quelle: Kartenkatalog, Spieldauer D in Sekunden.",
    values: [
      { label: "Rathaus: Sortieren", value: 15, unit: "s" },
      { label: "Hafen-Blitz", value: 8, unit: "s" },
      { label: "Merkfolge an der Kilianskirche", value: 13, unit: "s" },
      { label: "Zahlenjagd am Campus", value: 10, unit: "s" },
    ],
  },
  {
    criterion: "günstigstes Item zuerst",
    direction: "asc",
    source: "Quelle: FamilieParty-Plan, Preise der Shop-Items in Talern.",
    values: [
      { label: "Diebeshandschuh", value: 10, unit: "Taler" },
      { label: "Fahrkarte", value: 5, unit: "Taler" },
      { label: "Tausch", value: 15, unit: "Taler" },
    ],
  },
  {
    criterion: "frühestes Feld zuerst",
    direction: "asc",
    source: "Quelle: Brettgraph, Feldnummern der genannten Felder.",
    values: [
      { label: "Finale an der Schleuse", value: 19, unit: "" },
      { label: "Start", value: 0, unit: "" },
      { label: "Gabelung Bukowski", value: 15, unit: "" },
      { label: "Gabelung Stadtpark", value: 4, unit: "" },
      { label: "Nachtfeld Laube", value: 7, unit: "" },
    ],
  },
  {
    criterion: "kürzeste Partie zuerst",
    direction: "asc",
    source: "Quelle: FamilieParty-Plan, wählbare Rundenzahlen.",
    values: [
      { label: "Marathon", value: 30, unit: "Runden" },
      { label: "Standard", value: 10, unit: "Runden" },
      { label: "Kurz", value: 15, unit: "Runden" },
      { label: "Lang", value: 20, unit: "Runden" },
    ],
  },
  {
    criterion: "längste Spieldauer zuerst",
    direction: "desc",
    source: "Quelle: Kartenkatalog, Spieldauer D in Sekunden.",
    values: [
      { label: "Altstadt: Wo war das?", value: 12, unit: "s" },
      { label: "Neckarturm: Wie weit?", value: 10, unit: "s" },
      { label: "Rathaus: Sortieren", value: 15, unit: "s" },
      { label: "Hafen-Blitz", value: 8, unit: "s" },
    ],
  },
];

interface RathausState {
  playAt: number;
  satz: RathausSatz;
  hands: Record<string, number[]>;
  submitted: Record<string, number | null>;
}

function targetOrder(satz: RathausSatz): number[] {
  const order = satz.values.map((_, index) => index);
  order.sort((a, b) => {
    const diff = satz.values[a].value - satz.values[b].value;
    const tied = satz.values[a].label.localeCompare(satz.values[b].label, "de");
    return satz.direction === "desc" ? -diff || tied : diff || tied;
  });
  return order;
}

/** Zählt die Karten, die an der richtigen Stelle einer richtigen Nachbarschaft stehen. */
export function correctNeighbours(hand: number[], satz: RathausSatz): number {
  const target = targetOrder(satz);
  let pairs = 0;
  for (let index = 0; index < hand.length - 1; index += 1) {
    const first = target.indexOf(hand[index]);
    const second = target.indexOf(hand[index + 1]);
    if (first >= 0 && second === first + 1) pairs += 1;
  }
  return pairs;
}

const rathausSortieren: FamilyMinigameModule<RathausState> = {
  id: "karte-06-rathaus-sortieren",
  title: "Rathaus: Sortieren",
  description: "Bringe vier bis sechs Werte in die richtige Reihenfolge und bestätige mit Fertig.",
  durationMs: 15_000,
  start(context) {
    const satz = pickOne(RATHAUS_SETS, context.random);
    const order = satz.values.map((_, index) => index);
    return {
      playAt: context.playAt,
      satz,
      hands: Object.fromEntries(
        context.players.map((player) => [player.id, shuffle(order, context.random)]),
      ),
      submitted: Object.fromEntries(context.players.map((player) => [player.id, null])),
    };
  },
  input(state, playerId, input, at) {
    const hand = state.hands[playerId];
    if (!hand) return state;
    if (input.kind === "submit") {
      if (state.submitted[playerId] !== null) return state;
      return { ...copy(state), submitted: { ...state.submitted, [playerId]: at } };
    }
    if (input.kind !== "move") return state;
    if (state.submitted[playerId] !== null) return state;
    const index = Number(input.index);
    const direction = input.direction;
    if (!Number.isInteger(index) || (direction !== "up" && direction !== "down")) return state;
    const swap = direction === "up" ? index - 1 : index + 1;
    if (swap < 0 || swap >= hand.length) return state;
    const next = copy(state);
    [next.hands[playerId][index], next.hands[playerId][swap]] = [
      next.hands[playerId][swap],
      next.hands[playerId][index],
    ];
    return next;
  },
  evaluate(state, players) {
    const rows: FamilyMinigameRow[] = players.map((player) => {
      const hand = state.hands[player.id] ?? [];
      const pairs = correctNeighbours(hand, state.satz);
      const submitted = state.submitted[player.id];
      const bonus = submitted !== null ? 1 : 0;
      const total = satzMaxPairs(state.satz);
      return {
        playerId: player.id,
        name: player.name,
        score: pairs + bonus,
        label: `${pairs} von ${total} Paaren${bonus ? " · Fertig-Bonus" : ""}`,
        valid: submitted !== null,
      };
    });
    const evaluation: FamilyMinigameEvaluation = scoreRows(rows, players);
    evaluation.coreValues = Object.fromEntries(
      rows.map((row) => [
        row.playerId,
        {
          value: row.score,
          display: `${row.score} ${row.score === 1 ? "Paar" : "Paare"}`,
          unit: row.score === 1 ? "Paar" : "Paare",
          better: "higher" as const,
        },
      ]),
    );
    evaluation.solution = targetOrder(state.satz)
      .map((index) => `${state.satz.values[index].label} ${state.satz.values[index].value}${state.satz.values[index].unit}`)
      .join(" · ");
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const cells =
      phase === "result"
        ? targetOrder(state.satz).map((index) => ({
            label: `${state.satz.values[index].label} · ${state.satz.values[index].value}${state.satz.values[index].unit}`,
            tone: "good" as const,
          }))
        : state.satz.values.map(() => ({ label: "?", tone: "idle" as const }));
    const rows = players.map((player) => {
      const submitted = state.submitted[player.id] !== null;
      const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
      return {
        playerId: player.id,
        name: player.name,
        status: phase === "result" ? row?.label ?? "–" : submitted ? "fertig" : "sortiert",
        tone: phase === "result"
          ? row?.valid
            ? ("good" as const)
            : ("bad" as const)
          : submitted
            ? ("done" as const)
            : ("waiting" as const),
      };
    });
    const view = cardTv(
      "karte-06-rathaus-sortieren",
      phase,
      "Rathaus: Sortieren",
      phase === "result" ? "Die richtige Reihe:" : state.satz.criterion,
      state.satz.source,
      cells,
      1,
      rows,
    );
    if (phase === "result" && evaluation) view.solution = evaluation.solution;
    return view;
  },
  phone(state, playerId, _players, _now, phase) {
    const hand = state.hands[playerId] ?? [];
    const submitted = state.submitted[playerId] !== null;
    return cardPhone(
      "karte-06-rathaus-sortieren",
      phase,
      "Rathaus: Sortieren",
      state.satz.criterion,
      "sort",
      {
        cards: hand.map((index) => {
          const wert = state.satz.values[index];
          return {
            id: String(index),
            label: `${wert.label} · ${wert.value}${wert.unit ? ` ${wert.unit}` : ""}`,
          };
        }),
        submitted,
        disabled: phase !== "task" || submitted,
        status: submitted ? "Abgegeben. Warte auf die anderen." : "Mit ↑ und ↓ schieben, dann Fertig.",
        detail: state.satz.source,
      },
    );
  },
};

export function satzMaxPairs(satz: RathausSatz): number {
  return Math.max(0, satz.values.length - 1);
}

export default rathausSortieren;
