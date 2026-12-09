/**
 * Karte 14 · NSU-Museum: Zwillingsblick (Neckarsulm, 12 s, Muster C).
 *
 * Asymmetrische Information: Eine Person sieht das Motiv, die andere die
 * Auswahl aus sechs Motiven. Gesprochen wird im Raum. Damit niemand
 * ausgeschlossen ist, der nicht sprechen kann, stehen Motiv und Auswahl
 * zusätzlich am gemeinsamen TV.
 *
 * Ohne zweites Handy macht dieselbe Person beides; die Karte hängt nie.
 * Gewertet werden die in der Zeit richtig getroffenen Paare.
 */
import type {
  FamilyMinigameEvaluation,
  FamilyMinigameModule,
  FamilyMinigameRow,
} from "./types";
import {
  cardPhone,
  cardTv,
  copy,
  scoreCard,
  shuffle,
  teamRoleOf,
  teamSetup,
  type TeamSetup,
} from "./karten-common";

export const ZWILLING_MOTIVE = [
  "Brezel",
  "Kilianskirche",
  "Neckarturm",
  "Zweirad",
  "Schleusentor",
  "Weinberg",
  "Rathausuhr",
  "Hafenkran",
] as const;

export const ZWILLING_SLOT_MS = 3_000;
export const ZWILLING_OPTIONEN = 6;

interface ZwillingsPuzzle {
  motiv: string;
  options: string[];
  answer: number;
}

interface ZwillingState extends TeamSetup {
  playAt: number;
  endsAt: number;
  puzzles: ZwillingsPuzzle[];
  /** Je Person und Muster der gewählte Index; nur der Treffer zählt. */
  answers: Record<string, { slot: number; option: number; at: number }[]>;
}

function buildPuzzle(random: () => number, index: number): ZwillingsPuzzle {
  // Feste Schrittweite über die Motivliste: kein Zufallswert blockiert das Feld.
  const start = Math.floor(random() * ZWILLING_MOTIVE.length) % ZWILLING_MOTIVE.length;
  const motiv = ZWILLING_MOTIVE[(start + index) % ZWILLING_MOTIVE.length];
  // Sechs verschiedene Motive, das gesuchte ist immer dabei und steht nicht fest vorn.
  const andere = ZWILLING_MOTIVE.filter((eintrag) => eintrag !== motiv);
  const options = shuffle([motiv, ...shuffle(andere, random).slice(0, ZWILLING_OPTIONEN - 1)], random);
  return { motiv, options, answer: options.indexOf(motiv) };
}

export function zwillingSlot(state: { playAt: number; puzzles: ZwillingsPuzzle[] }, now: number): number {
  const slot = Math.floor((now - state.playAt) / ZWILLING_SLOT_MS);
  return Math.min(state.puzzles.length - 1, Math.max(0, slot));
}

const nsuMuseumZwillingsblick: FamilyMinigameModule<ZwillingState> = {
  id: "karte-14-nsu-museum-zwillingsblick",
  title: "NSU-Museum: Zwillingsblick",
  description: "Einer sieht das Motiv, der andere die Auswahl: Nur gemeinsam geht es.",
  durationMs: 12_000,
  start(context) {
    const puzzles: ZwillingsPuzzle[] = [];
    for (let index = 0; index < 4; index += 1) puzzles.push(buildPuzzle(context.random, index));
    return {
      ...teamSetup(context),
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
    const slot = zwillingSlot(state, at);
    const puzzle = state.puzzles[slot];
    if (option < 0 || option >= puzzle.options.length) return state;
    const mine = state.answers[playerId];
    if (!mine || mine.some((entry) => entry.slot === slot)) return state;
    return {
      ...copy(state),
      answers: { ...state.answers, [playerId]: [...mine, { slot, option, at }] },
    };
  },
  evaluate(state, players) {
    const correctFor = (playerIds: string[]): number => {
      let count = 0;
      for (let slot = 0; slot < state.puzzles.length; slot += 1) {
        const puzzle = state.puzzles[slot];
        const antwort = playerIds
          .flatMap((id) => (state.answers[id] ?? []).filter((entry) => entry.slot === slot))
          .sort((a, b) => a.at - b.at)[0];
        if (antwort && puzzle.options[antwort.option] === puzzle.motiv) count += 1;
      }
      return count;
    };
    const rows: FamilyMinigameRow[] = players.map((player) => {
      const members = teamRoleOf(state.teams, player.id).members;
      const treffer = correctFor(members);
      return {
        playerId: player.id,
        name: player.name,
        score: treffer,
        label: `${treffer} von ${state.puzzles.length} Paaren`,
        valid: treffer > 0,
      };
    });
    const evaluation: FamilyMinigameEvaluation = scoreCard(rows, players, state.mode, state.teams);
    evaluation.coreValues = Object.fromEntries(
      rows.map((row) => {
        const members = teamRoleOf(state.teams, row.playerId).members;
        const treffer = correctFor(members);
        return [
          row.playerId,
          {
            value: treffer,
            display: row.valid ? `${treffer} Paare` : "kein Paar",
            unit: "Paare",
            better: "higher" as const,
            recordEligible: row.valid,
          },
        ];
      }),
    );
    evaluation.solution = state.puzzles
      .map((puzzle, index) => `Paar ${index + 1}: ${puzzle.motiv}`)
      .join(" · ");
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const slot = zwillingSlot(state, now);
    const puzzle = state.puzzles[slot];
    const cells = puzzle.options.map((option, index) => ({
      label: option,
      tone: phase === "result" && index === puzzle.answer ? ("good" as const) : ("idle" as const),
    }));
    return cardTv(
      "karte-14-nsu-museum-zwillingsblick",
      phase,
      "NSU-Museum: Zwillingsblick",
      phase === "result" ? "Aufgelöst." : `Motiv: ${puzzle.motiv}`,
      `Paar ${slot + 1} von ${state.puzzles.length} · Motiv und Auswahl stehen absichtlich auch hier`,
      cells,
      3,
      players.map((player) => {
        const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
        const { role } = teamRoleOf(state.teams, player.id);
        return {
          playerId: player.id,
          name: player.name,
          status:
            phase === "result"
              ? row?.label ?? "–"
              : role === "a"
                ? "sieht das Motiv"
                : role === "b"
                  ? "wählt aus"
                  : "sieht beides",
          tone: phase === "result"
            ? row?.valid
              ? ("good" as const)
              : ("bad" as const)
            : ("waiting" as const),
        };
      }),
    );
  },
  phone(state, playerId, _players, now, phase) {
    const slot = zwillingSlot(state, now);
    const puzzle = state.puzzles[slot];
    const { role } = teamRoleOf(state.teams, playerId);
    const antwort = (state.answers[playerId] ?? []).find((entry) => entry.slot === slot);
    const zeigtMotiv = role === "a";
    return cardPhone("karte-14-nsu-museum-zwillingsblick", phase, "NSU-Museum: Zwillingsblick", zeigtMotiv ? "Sag deinem Partner, was du siehst." : "Wähle das Motiv, das dein Partner nennt.", zeigtMotiv ? "tap" : "choice", {
      options: zeigtMotiv
        ? undefined
        : puzzle.options.map((option, index) => ({ id: String(index), label: option })),
      // Sechs große Flächen in zwei Spalten: auch bei 320 px ohne Scrollen tippbar.
      layout: zeigtMotiv ? undefined : "zones",
      columns: 2,
      detail: zeigtMotiv ? `Dein Motiv: ${puzzle.motiv}` : `Motiv unbekannt · Paar ${slot + 1} von ${state.puzzles.length}`,
      hand: zeigtMotiv ? "Nicht tippen: nur beschreiben." : undefined,
      submitted: Boolean(antwort),
      disabled: phase !== "task" || Boolean(antwort) || zeigtMotiv || now > state.endsAt,
      status: zeigtMotiv
        ? "Dein Handy zeigt das Motiv, das andere die Auswahl."
        : antwort
          ? "Gewählt. Warte auf das nächste Paar."
          : "Sechs Motive, eines passt.",
    });
  },
};

export default nsuMuseumZwillingsblick;
