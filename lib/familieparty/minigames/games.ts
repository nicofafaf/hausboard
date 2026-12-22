/**
 * Die FamilieParty-Minispiele: Bestandsmodule, fünf Flaggschiffe und die
 * sechs Heilbronn-Spiele. Jedes Modul kennt nur seinen eigenen Zustand und
 * liefert getrennte TV-/Handy-Sichten. Punkte vergibt der Rahmen.
 */
import type {
  FamilyMinigameContext,
  FamilyMinigameEvaluation,
  FamilyMinigameId,
  FamilyMinigameInput,
  FamilyMinigameModule,
  FamilyMinigameOption,
  FamilyMinigamePhase,
  FamilyMinigamePhoneTask,
  FamilyMinigamePlayer,
  FamilyMinigameRow,
  FamilyMinigameTvCell,
  FamilyMinigameTvView,
} from "./types";
import { scoreRows } from "./scoring";
import { FLAGSHIP_MODULES } from "./flagship";
import { BIBLIOTHEK_MODULES } from "./bibliothek";
import { HEILBRONN_MODULES } from "./minigame-heilbronn";
import schleuseHorkheim from "./schleuse-horkheim";
import { RACE_MODULES } from "./race";
import hafenBlitz from "./minigame-01-hafen-blitz";
import zahlenjagdCampus from "./minigame-02-zahlenjagd-campus";
import merkfolgeKilianskirche from "./minigame-03-merkfolge-kilianskirche";
import neckarturmWieWeit from "./minigame-04-neckarturm-wie-weit";
import altstadtWoWarDas from "./minigame-05-altstadt-wo-war-das";
import rathausSortieren from "./minigame-06-rathaus-sortieren";
import stadtgalerieFarbcode from "./minigame-07-stadtgalerie-farbcode";
import neckarstegPegel from "./minigame-08-neckarsteg-pegel";
import deutschhofWasPasstNicht from "./minigame-09-deutschhof-was-passt-nicht";
import wartbergHoehenblick from "./minigame-10-wartberg-hoehenblick";
import theresienwieseLueckenlauf from "./minigame-11-theresienwiese-lueckenlauf";
import schleuseTorpuzzle from "./minigame-12-schleuse-torpuzzle";
import neckarstegDoppelpass from "./minigame-13-neckarsteg-doppelpass";
import nsuMuseumZwillingsblick from "./minigame-14-nsu-museum-zwillingsblick";
import stadtgalerieTeamTresor from "./minigame-15-stadtgalerie-team-tresor";
import hafenLotsen from "./minigame-16-hafen-lotsen";
import marktplatzMarktstand from "./minigame-17-marktplatz-marktstand";
import kilianskircheGlockenfolge from "./minigame-18-kilianskirche-glockenfolge";
import audiForumTaktstrasse from "./minigame-19-audi-forum-taktstrasse";
import experimentaForschungsteam from "./minigame-20-experimenta-forschungsteam";
import deutschhofBildergeschichte from "./minigame-21-deutschhof-bildergeschichte";
import boeckingenKurierfahrt from "./minigame-22-boeckingen-kurierfahrt";
import marktplatzDuellTipp from "./minigame-23-marktplatz-duell-tipp";
import schleuseZweikampf from "./minigame-24-schleuse-zweikampf";
import deutschhofReizbild from "./minigame-25-deutschhof-reizbild";
import neckarturmTurmduell from "./minigame-26-neckarturm-turmduell";
import altstadtBrezelduell from "./minigame-27-altstadt-brezelduell";
import bukowskiNachtduell from "./minigame-28-bukowski-nachtduell";
import neckarstegPegelduell from "./minigame-29-neckarsteg-pegelduell";
import wartbergGipfelduell from "./minigame-30-wartberg-gipfelduell";

function clone<T>(value: T): T {
  return structuredClone(value);
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy;
}

function uniqueNumbers(count: number, min: number, max: number, random: () => number): number[] {
  const pool: number[] = [];
  for (let value = min; value <= max; value += 1) pool.push(value);
  return shuffle(pool, random).slice(0, count);
}

function playerName(players: FamilyMinigamePlayer[], id: string): string {
  return players.find((player) => player.id === id)?.name ?? "Jemand";
}

function baseTv(
  gameId: FamilyMinigameId,
  phase: FamilyMinigamePhase,
  headline: string,
  instruction: string,
  detail: string | null,
  cells: FamilyMinigameTvCell[],
  columns: number,
  players: FamilyMinigameTvView["players"],
): FamilyMinigameTvView {
  return {
    gameId,
    phase,
    kicker: "FamilieParty · Minispiel",
    headline,
    instruction,
    detail,
    cells,
    columns,
    players,
    footer: null,
    solution: null,
  };
}

function basePhone(
  gameId: FamilyMinigameId,
  phase: FamilyMinigamePhase,
  title: string,
  instruction: string,
  mode: FamilyMinigamePhoneTask["mode"],
  options: Partial<FamilyMinigamePhoneTask> = {},
): FamilyMinigamePhoneTask {
  return {
    gameId,
    phase,
    title,
    instruction,
    detail: null,
    mode,
    disabled: phase !== "task",
    submitted: false,
    status: phase === "countdown" ? "Gleich geht es los." : "",
    ...options,
  };
}

/* --------------------------------------------------------------------------
 * 1. Blitzreaktion
 * ------------------------------------------------------------------------ */

interface ReactionState {
  goAt: number;
  taps: { playerId: string; at: number; ms: number }[];
  earlyIds: string[];
}

const blitzreaktion: FamilyMinigameModule<ReactionState> = {
  id: "blitzreaktion",
  title: "Blitzreaktion",
  description: "Warten, grün sehen, zuerst tippen. Zu früh heißt: raus.",
  durationMs: 12_000,
  start(context) {
    const goAt = Math.min(context.endsAt - 800, context.playAt + 900 + Math.floor(context.random() * 3_800));
    return { goAt, taps: [], earlyIds: [] };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "tap") return state;
    if (at < state.goAt) {
      if (state.earlyIds.includes(playerId)) return state;
      return { ...clone(state), earlyIds: [...state.earlyIds, playerId] };
    }
    if (state.taps.some((tap) => tap.playerId === playerId)) return state;
    return {
      ...clone(state),
      taps: [...state.taps, { playerId, at, ms: Math.max(0, at - state.goAt) }],
    };
  },
  evaluate(state, players) {
    const rows = players.map((player) => {
      const early = state.earlyIds.includes(player.id);
      const tap = state.taps.find((entry) => entry.playerId === player.id);
      if (early) return { playerId: player.id, name: player.name, score: -1, label: "zu früh getippt", valid: false };
      if (!tap) return { playerId: player.id, name: player.name, score: 0, label: "nicht getippt", valid: false };
      return {
        playerId: player.id,
        name: player.name,
        score: 1_000_000 - tap.ms,
        label: `${tap.ms} ms`,
        valid: true,
      };
    });
    const evaluation = scoreRows(rows, players);
    const winner = evaluation.rows.find((row) => row.valid);
    evaluation.solution = winner ? `${winner.name} war zuerst` : "Niemand hat getippt";
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const armed = now >= state.goAt;
    const cells: FamilyMinigameTvCell[] = [
      { label: "Warten", tone: armed ? "idle" : "active" },
      { label: "JETZT", tone: armed ? "active" : "hidden" },
    ];
    const rows = players.map((player) => {
      const early = state.earlyIds.includes(player.id);
      const tap = state.taps.find((entry) => entry.playerId === player.id);
      return {
        playerId: player.id,
        name: player.name,
        status: early ? "Zu früh" : tap ? `${tap.ms} ms` : armed ? "bereit" : "wartet",
        tone: early ? ("bad" as const) : tap ? ("good" as const) : ("idle" as const),
      };
    });
    const view = baseTv(
      "blitzreaktion",
      phase,
      "Blitzreaktion",
      phase === "result" ? "Die Zeit entscheidet." : armed ? "Grün! Jetzt tippen." : "Noch nicht tippen.",
      "Zu früh getippt zählt als Fehlstart.",
      phase === "countdown" ? [{ label: "Bereit" }] : cells,
      2,
      rows,
    );
    if (phase === "result" && evaluation) {
      view.players = evaluation.rows.map((row) => ({
        playerId: row.playerId,
        name: row.name,
        status: row.label,
        tone: row.valid ? "good" : "bad",
      }));
      view.solution = evaluation.solution;
    }
    return view;
  },
  phone(state, playerId, _players, now, phase) {
    const early = state.earlyIds.includes(playerId);
    const tap = state.taps.find((entry) => entry.playerId === playerId);
    const armed = now >= state.goAt;
    return basePhone("blitzreaktion", phase, "Blitzreaktion", phase === "result" ? "Vorbei." : "Warte auf Grün.", "tap", {
      disabled: phase !== "task" || early || Boolean(tap),
      submitted: early || Boolean(tap),
      status: early
        ? "Zu früh getippt – disqualifiziert."
        : tap
          ? `Gespeichert: ${tap.ms} ms.`
          : armed
            ? "JETZT!"
            : "Noch nicht tippen.",
    });
  },
};

/* --------------------------------------------------------------------------
 * 2. Zahlenjagd
 * ------------------------------------------------------------------------ */

interface NumberHuntState {
  numbers: number[];
  target: number;
  clue: string;
  playAt: number;
  answers: { playerId: string; value: number; at: number }[];
}

const zahlenjagd: FamilyMinigameModule<NumberHuntState> = {
  id: "zahlenjagd",
  title: "Zahlenjagd",
  description: "Am TV stehen Zahlen, am Handy wird die gesuchte Zahl eingetippt.",
  durationMs: 14_000,
  start(context) {
    const numbers = uniqueNumbers(12, 10, 99, context.random);
    const target = Math.max(...numbers);
    return {
      numbers,
      target,
      clue: "Die gesuchte Zahl ist die größte Zahl im Feld.",
      playAt: context.playAt,
      answers: [],
    };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "number") return state;
    const value = Number(input.value);
    if (!Number.isInteger(value)) return state;
    if (state.answers.some((answer) => answer.playerId === playerId)) return state;
    return { ...clone(state), answers: [...state.answers, { playerId, value, at }] };
  },
  evaluate(state, players) {
    const rows = players.map((player) => {
      const answer = state.answers.find((entry) => entry.playerId === player.id);
      const correct = answer?.value === state.target;
      return {
        playerId: player.id,
        name: player.name,
        score: correct ? 1_000_000 - Math.max(0, answer.at - state.playAt) : 0,
        label: !answer ? "keine Antwort" : correct ? `${answer.value} · richtig` : `${answer.value} · falsch`,
        valid: Boolean(correct),
      };
    });
    const evaluation = scoreRows(rows, players);
    evaluation.solution = `Gesucht war ${state.target}.`;
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const cells = state.numbers.map((number) => ({
      label: String(number),
      tone: phase === "result" && number === state.target ? ("good" as const) : ("idle" as const),
    }));
    return baseTv(
      "zahlenjagd",
      phase,
      "Zahlenjagd",
      phase === "result" ? "Aufgelöst." : "Finde die gesuchte Zahl.",
      state.clue,
      cells,
      4,
      players.map((player) => {
        const answer = state.answers.find((entry) => entry.playerId === player.id);
        const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
        return {
          playerId: player.id,
          name: player.name,
          status: phase === "result" ? row?.label ?? "–" : answer ? "hat getippt" : "sucht",
          tone: phase === "result" ? (row?.valid ? "good" : "bad") : answer ? "done" : "waiting",
        };
      }),
    );
  },
  phone(_state, playerId, _players, _now, phase) {
    // Bewusst ohne Zielzahl: das Handy bekommt nur den Auftrag und ein Zahlenfeld.
    return basePhone("zahlenjagd", phase, "Zahlenjagd", "Tippe die gesuchte Zahl ein.", "number", {
      min: 10,
      max: 99,
      detail: "Die größte Zahl im Feld am TV.",
      disabled: phase !== "task",
      status: phase === "countdown" ? "Schau auf die Zahlen am TV." : "Deine Zahl.",
      submitted: false,
    });
  },
};

/* --------------------------------------------------------------------------
 * 3. Merkfolge
 * ------------------------------------------------------------------------ */

interface SequenceState {
  sequence: number[];
  revealEndsAt: number;
  progress: Record<string, { index: number; best: number; failed: boolean; finishedAt: number | null }>;
}

const CELLS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

const merkfolge: FamilyMinigameModule<SequenceState> = {
  id: "merkfolge",
  title: "Merkfolge",
  description: "Felder leuchten am TV. Tippe dieselbe Folge am Handy nach.",
  durationMs: 16_000,
  start(context) {
    const sequence: number[] = [];
    for (let index = 0; index < 5; index += 1) sequence.push(Math.floor(context.random() * 9));
    return {
      sequence,
      revealEndsAt: context.playAt + 3_200,
      progress: Object.fromEntries(
        context.players.map((player) => [player.id, { index: 0, best: 0, failed: false, finishedAt: null }]),
      ),
    };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "cell") return state;
    if (at < state.revealEndsAt) throw new Error("Erst die Folge ansehen.");
    const value = Number(input.value);
    if (!Number.isInteger(value) || value < 0 || value > 8) return state;
    const current = state.progress[playerId];
    if (!current || current.failed || current.finishedAt !== null) return state;
    const next = clone(state);
    const progress = next.progress[playerId];
    if (value === next.sequence[progress.index]) {
      progress.index += 1;
      progress.best = Math.max(progress.best, progress.index);
      if (progress.index >= next.sequence.length) progress.finishedAt = at;
    } else {
      progress.failed = true;
    }
    return next;
  },
  evaluate(state, players, now) {
    const rows = players.map((player) => {
      const progress = state.progress[player.id] ?? { index: 0, best: 0, failed: false, finishedAt: null };
      const complete = progress.best >= state.sequence.length;
      return {
        playerId: player.id,
        name: player.name,
        score: complete ? 1_000_000 - Math.max(0, (progress.finishedAt ?? now) - state.revealEndsAt) : progress.best * 1_000,
        label: complete ? "ganze Folge" : `${progress.best} von ${state.sequence.length}`,
        valid: progress.best > 0,
      };
    });
    const evaluation = scoreRows(rows, players);
    evaluation.solution = state.sequence.map((cell) => CELLS[cell]).join(" · ");
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const revealed = now < state.revealEndsAt;
    const step = Math.min(state.sequence.length - 1, Math.max(0, Math.floor((now - (state.revealEndsAt - 3_200)) / 560)));
    const active = revealed ? state.sequence[step] : null;
    const cells = CELLS.map((label, index) => ({
      label,
      tone:
        phase === "result"
          ? state.sequence.includes(index)
            ? ("good" as const)
            : ("idle" as const)
          : revealed
            ? index === active
              ? ("active" as const)
              : ("hidden" as const)
            : ("hidden" as const),
    }));
    return baseTv(
      "merkfolge",
      phase,
      "Merkfolge",
      phase === "result" ? "Die Folge war:" : revealed ? "Präge dir die Felder ein." : "Jetzt nachtippen.",
      phase === "result"
        ? state.sequence.map((cell) => CELLS[cell]).join(" · ")
        : revealed
          ? `${state.sequence.length} Felder`
          : "Nur die eigene Reihenfolge ist am Handy sichtbar.",
      cells,
      3,
      players.map((player) => {
        const progress = state.progress[player.id];
        const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
        return {
          playerId: player.id,
          name: player.name,
          status: phase === "result" ? row?.label ?? "–" : progress?.failed ? "Fehler" : `${progress?.best ?? 0} von ${state.sequence.length}`,
          tone: phase === "result" ? (row?.valid ? "good" : "bad") : progress?.failed ? "bad" : "waiting",
        };
      }),
    );
  },
  phone(state, playerId, _players, now, phase) {
    const progress = state.progress[playerId] ?? { index: 0, best: 0, failed: false, finishedAt: null };
    const reveal = now < state.revealEndsAt;
    return basePhone("merkfolge", phase, "Merkfolge", reveal ? "Schau auf die Felder am TV." : "Tippe die Folge nach.", "sequence", {
      sequenceLength: state.sequence.length,
      progress: progress.best,
      availableAt: state.revealEndsAt,
      disabled: phase !== "task" || reveal || progress.failed || progress.finishedAt !== null,
      submitted: progress.finishedAt !== null,
      status: progress.failed
        ? "Falsche Reihenfolge – vorbei."
        : progress.finishedAt !== null
          ? "Geschafft. Warte auf die Auswertung."
          : reveal
            ? "Noch nicht tippen."
            : `Feld ${progress.index + 1} von ${state.sequence.length}`,
    });
  },
};

/* --------------------------------------------------------------------------
 * 4. Schieber
 * ------------------------------------------------------------------------ */

interface SliderState {
  target: number;
  values: Record<string, number | null>;
}

const schieber: FamilyMinigameModule<SliderState> = {
  id: "schieber",
  title: "Schieber",
  description: "Jede Person sieht nur die eigene Hälfte. Gemeinsam den Zielwert treffen.",
  durationMs: 18_000,
  start(context) {
    const count = Math.max(2, context.players.length);
    return {
      target: 8 + Math.floor(context.random() * (count * 6 + 1)),
      values: Object.fromEntries(context.players.map((player) => [player.id, null])),
    };
  },
  input(state, playerId, input) {
    if (input.kind !== "slider") return state;
    const value = Number(input.value);
    if (!Number.isInteger(value) || value < 0 || value > 10) return state;
    if (!(playerId in state.values) || state.values[playerId] !== null) return state;
    return { ...clone(state), values: { ...state.values, [playerId]: value } };
  },
  evaluate(state, players) {
    const values = players.map((player) => state.values[player.id]).filter((value): value is number => value !== null);
    const total = values.reduce((sum, value) => sum + value, 0);
    const exact = values.length === players.length && total === state.target;
    const share = state.target / Math.max(1, players.length);
    const rows = players.map((player) => {
      const value = state.values[player.id];
      const valid = value !== null;
      const score = exact ? 1_000_000 : valid ? -Math.abs(value - share) : 0;
      return {
        playerId: player.id,
        name: player.name,
        score,
        label: valid ? `${value} gesetzt` : "nicht gesetzt",
        valid,
      };
    });
    const evaluation = scoreRows(rows, players);
    evaluation.solution = exact ? `Ziel ${state.target} genau getroffen.` : `Ziel ${state.target}, gemeinsam ${total}.`;
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const total = players.reduce((sum, player) => sum + (state.values[player.id] ?? 0), 0);
    return baseTv(
      "schieber",
      phase,
      "Schieber",
      phase === "result" ? "Gemeinsam gezogen." : "Stellt eure Hälften auf das gemeinsame Ziel.",
      `Ziel ${state.target} · aktuell ${total}`,
      [
        { label: "Ziel", tone: "active" },
        { label: String(state.target), tone: "active" },
      ],
      2,
      players.map((player) => {
        const value = state.values[player.id];
        const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
        return {
          playerId: player.id,
          name: player.name,
          status: phase === "result" ? row?.label ?? "–" : value === null ? "noch offen" : `${value}`,
          value: value === null ? "?" : String(value),
          tone: phase === "result" ? (row?.valid ? "good" : "bad") : value === null ? "waiting" : "done",
        };
      }),
    );
  },
  phone(state, playerId, _players, _now, phase) {
    const value = state.values[playerId];
    return basePhone("schieber", phase, "Schieber", "Nur deine Hälfte. Am TV siehst du alle.", "slider", {
      min: 0,
      max: 10,
      step: 1,
      detail: `Gemeinsames Ziel: ${state.target}`,
      disabled: phase !== "task" || value !== null,
      submitted: value !== null,
      status: value !== null ? `Deine Hälfte: ${value}.` : "Stelle deinen Wert ein.",
    });
  },
};

/* --------------------------------------------------------------------------
 * 5. Schätzen
 * ------------------------------------------------------------------------ */

const ESTIMATES = [
  { question: "Wie lang ist der Neckarsteg in Metern?", answer: 120, unit: "Meter", visual: "▮▮▮▮▮▮▮▮" },
  { question: "Wie schwer ist ein voller Wasserkasten in Kilogramm?", answer: 19, unit: "kg", visual: "▰▰▰▰▰" },
  { question: "Wie hoch ist die Schleuse Horkheim in Metern?", answer: 6, unit: "Meter", visual: "▮▮▮" },
  { question: "Wie breit ist die Neckarbrücke in Metern?", answer: 24, unit: "Meter", visual: "▮▮▮▮▮" },
  { question: "Wie lang ist ein Audi A3 in Zentimetern?", answer: 434, unit: "cm", visual: "▮▮▮▮▮▮▮" },
  { question: "Wie viele Minuten braucht man zu Fuß vom Bahnhof zur experimenta?", answer: 18, unit: "Minuten", visual: "▮▮▮▮" },
] as const;

interface EstimateState {
  question: (typeof ESTIMATES)[number];
  guesses: Record<string, number | null>;
}

const schaetzen: FamilyMinigameModule<EstimateState> = {
  id: "schaetzen",
  title: "Schätzen",
  description: "Eine Strecke oder ein Gewicht am TV – die nächste Zahl gewinnt.",
  durationMs: 18_000,
  start(context) {
    const question = ESTIMATES[Math.floor(context.random() * ESTIMATES.length)];
    return { question, guesses: Object.fromEntries(context.players.map((player) => [player.id, null])) };
  },
  input(state, playerId, input) {
    if (input.kind !== "estimate") return state;
    const value = Number(input.value);
    if (!Number.isFinite(value)) return state;
    if (!(playerId in state.guesses) || state.guesses[playerId] !== null) return state;
    return { ...clone(state), guesses: { ...state.guesses, [playerId]: Math.max(0, Math.round(value * 100) / 100) } };
  },
  evaluate(state, players) {
    const rows = players.map((player) => {
      const guess = state.guesses[player.id];
      const valid = guess !== null;
      return {
        playerId: player.id,
        name: player.name,
        score: valid ? -Math.abs(guess - state.question.answer) : 0,
        label: valid ? `${guess} ${state.question.unit}` : "keine Schätzung",
        valid,
      };
    });
    const evaluation = scoreRows(rows, players);
    evaluation.solution = `${state.question.answer} ${state.question.unit}`;
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    return baseTv(
      "schaetzen",
      phase,
      "Schätzen",
      phase === "result" ? `Auflösung: ${state.question.answer} ${state.question.unit}` : state.question.question,
      state.question.visual,
      phase === "result"
        ? [{ label: String(state.question.answer), tone: "good" }]
        : [{ label: "?" }, { label: "?" }, { label: "?" }],
      3,
      players.map((player) => {
        const guess = state.guesses[player.id];
        const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
        return {
          playerId: player.id,
          name: player.name,
          status: phase === "result" ? row?.label ?? "–" : guess === null ? "schätzt noch" : `${guess} ${state.question.unit}`,
          value: guess === null ? "?" : String(guess),
          tone: phase === "result" ? (row?.valid ? "good" : "bad") : guess === null ? "waiting" : "done",
        };
      }),
    );
  },
  phone(state, playerId, _players, _now, phase) {
    const guess = state.guesses[playerId];
    return basePhone("schaetzen", phase, "Schätzen", "Nenne deine Zahl.", "estimate", {
      detail: `${state.question.unit} · ${state.question.question}`,
      min: 0,
      max: 10_000,
      step: 0.1,
      disabled: phase !== "task" || guess !== null,
      submitted: guess !== null,
      status: guess !== null ? `Dein Tipp: ${guess} ${state.question.unit}.` : "Die nächste Schätzung gewinnt.",
    });
  },
};

/* --------------------------------------------------------------------------
 * 6. Sortieren
 * ------------------------------------------------------------------------ */

interface SortCard {
  id: string;
  label: string;
  value: number;
  unit: string;
}

const SORT_SETS: { criterion: string; cards: SortCard[] }[] = [
  {
    criterion: "nach Größe, klein zuerst",
    cards: [
      { id: "maus", label: "Maus", value: 8, unit: "cm" },
      { id: "brezel", label: "Brezel", value: 15, unit: "cm" },
      { id: "fahrrad", label: "Fahrrad", value: 180, unit: "cm" },
      { id: "bruecke", label: "Neckarsteg", value: 120, unit: "m" },
    ],
  },
  {
    criterion: "nach Jahr, alt zuerst",
    cards: [
      { id: "stadtkirche", label: "Stadtkirche", value: 1490, unit: "" },
      { id: "museum", label: "NSU-Museum", value: 1956, unit: "" },
      { id: "experimenta", label: "experimenta", value: 2009, unit: "" },
      { id: "campus", label: "Bildungscampus", value: 2018, unit: "" },
    ],
  },
  {
    criterion: "nach Preis, günstig zuerst",
    cards: [
      { id: "fahrkarte", label: "Fahrkarte", value: 5, unit: "Taler" },
      { id: "armband", label: "Bukowski-Armband", value: 7, unit: "Taler" },
      { id: "brezel", label: "Brezel", value: 12, unit: "Taler" },
      { id: "marke", label: "Schleusen-Marke", value: 15, unit: "Taler" },
    ],
  },
];

interface SortState {
  criterion: string;
  cards: SortCard[];
  playAt: number;
  hands: Record<string, SortCard[]>;
  submitted: Record<string, number | null>;
}

function sortCards(cards: SortCard[]): SortCard[] {
  return [...cards].sort((a, b) => a.value - b.value || a.label.localeCompare(b.label, "de"));
}

function correctPairs(cards: SortCard[]): number {
  const target = sortCards(cards);
  return cards.reduce((count, card, index) => (card.id === target[index]?.id ? count + 1 : count), 0);
}

const sortieren: FamilyMinigameModule<SortState> = {
  id: "sortieren",
  title: "Sortieren",
  description: "Bring deine eigenen Karten in die richtige Reihenfolge.",
  durationMs: 25_000,
  start(context) {
    const set = SORT_SETS[Math.floor(context.random() * SORT_SETS.length)];
    return {
      criterion: set.criterion,
      cards: set.cards,
      playAt: context.playAt,
      hands: Object.fromEntries(context.players.map((player) => [player.id, shuffle(set.cards, context.random)])),
      submitted: Object.fromEntries(context.players.map((player) => [player.id, null])),
    };
  },
  input(state, playerId, input, at) {
    const hand = state.hands[playerId];
    if (!hand) return state;
    if (input.kind === "submit") {
      if (state.submitted[playerId] !== null) return state;
      return { ...clone(state), submitted: { ...state.submitted, [playerId]: at } };
    }
    if (input.kind !== "move") return state;
    if (state.submitted[playerId] !== null) return state;
    const index = Number(input.index);
    const direction = input.direction;
    if (!Number.isInteger(index) || (direction !== "up" && direction !== "down")) return state;
    const swap = direction === "up" ? index - 1 : index + 1;
    if (swap < 0 || swap >= hand.length) return state;
    const next = clone(state);
    [next.hands[playerId][index], next.hands[playerId][swap]] = [
      next.hands[playerId][swap],
      next.hands[playerId][index],
    ];
    return next;
  },
  evaluate(state, players) {
    const rows = players.map((player) => {
      const hand = state.hands[player.id] ?? [];
      const pairs = correctPairs(hand);
      const submitted = state.submitted[player.id];
      return {
        playerId: player.id,
        name: player.name,
        score: pairs * 100_000 + (submitted !== null ? 100_000 - Math.min(99_000, Math.max(0, submitted - state.playAt)) : 0),
        label: `${pairs} von ${hand.length} Karten richtig`,
        valid: submitted !== null,
      };
    });
    const evaluation = scoreRows(rows, players);
    evaluation.solution = sortCards(state.cards)
      .map((card) => card.label)
      .join(" · ");
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    return baseTv(
      "sortieren",
      phase,
      "Sortieren",
      phase === "result" ? `Richtige Reihe: ${evaluation?.solution ?? ""}` : state.criterion,
      "Jede Person hat eigene Karten. Am TV siehst du nur den Fortschritt.",
      phase === "result"
        ? sortCards(state.cards).map((card) => ({ label: card.label, tone: "good" as const }))
        : [{ label: "?" }, { label: "?" }, { label: "?" }, { label: "?" }],
      4,
      players.map((player) => {
        const submitted = state.submitted[player.id] !== null;
        const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
        const hand = state.hands[player.id] ?? [];
        return {
          playerId: player.id,
          name: player.name,
          status: phase === "result" ? row?.label ?? "–" : submitted ? "abgegeben" : "sortiert",
          // Am gemeinsamen TV ist jede eigene Reihe sichtbar.
          value: hand.map((card) => card.label).join(" · "),
          tone: phase === "result" ? (row?.valid ? "good" : "bad") : submitted ? "done" : "waiting",
        };
      }),
    );
  },
  phone(state, playerId, _players, _now, phase) {
    const hand = state.hands[playerId] ?? [];
    const submitted = state.submitted[playerId] !== null;
    return basePhone("sortieren", phase, "Sortieren", state.criterion, "sort", {
      cards: hand.map((card) => ({ id: card.id, label: `${card.label} · ${card.value}${card.unit ? ` ${card.unit}` : ""}` })),
      disabled: phase !== "task" || submitted,
      submitted,
      status: submitted ? "Abgegeben. Warte auf die anderen." : "Mit ↑ und ↓ verschieben, dann abgeben.",
    });
  },
};

/* --------------------------------------------------------------------------
 * 7. Duell-Tipp
 * ------------------------------------------------------------------------ */

const DUELS = [
  { question: "Welche Stadt liegt am Neckar?", options: ["Neckarsulm", "Stuttgart", "München", "Hamburg"], correct: 0 },
  { question: "Welches Tier ist das schnellste Landtier?", options: ["Gepard", "Löwe", "Pferd", "Hase"], correct: 0 },
  { question: "Wie viele Minuten hat eine Stunde?", options: ["60", "30", "90", "100"], correct: 0 },
  { question: "Welche Farbe entsteht aus Blau und Gelb?", options: ["Grün", "Orange", "Lila", "Braun"], correct: 0 },
] as const;

interface DuelTapState {
  question: (typeof DUELS)[number];
  playAt: number;
  pairs: string[][];
  answers: { playerId: string; value: number; at: number }[];
}

const duelltipp: FamilyMinigameModule<DuelTapState> = {
  id: "duelltipp",
  title: "Duell-Tipp",
  description: "Zwei oder mehr Personen, ein Reiz: der schnellste richtige Tipp gewinnt.",
  durationMs: 12_000,
  start(context) {
    const question = DUELS[Math.floor(context.random() * DUELS.length)];
    const ids = context.players.map((player) => player.id);
    const pairs: string[][] = [];
    if (ids.length <= 3) pairs.push(ids);
    else for (let index = 0; index < ids.length; index += 2) pairs.push(ids.slice(index, index + 2));
    return { question, playAt: context.playAt, pairs, answers: [] };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "choice") return state;
    const value = Number(input.value);
    if (!Number.isInteger(value) || value < 0 || value >= state.question.options.length) return state;
    if (state.answers.some((answer) => answer.playerId === playerId)) return state;
    return { ...clone(state), answers: [...state.answers, { playerId, value, at }] };
  },
  evaluate(state, players) {
    const times = new Map<string, { at: number; correct: boolean; value: number }>();
    for (const answer of state.answers) {
      times.set(answer.playerId, {
        at: answer.at,
        correct: answer.value === state.question.correct,
        value: answer.value,
      });
    }
    const rows: FamilyMinigameRow[] = players.map((player) => {
      const answer = times.get(player.id);
      return {
        playerId: player.id,
        name: player.name,
        score: answer?.correct ? 1_000_000 - Math.max(0, answer.at - state.playAt) : 0,
        label: !answer ? "keine Antwort" : answer.correct ? "richtig" : "falsch",
        valid: Boolean(answer?.correct),
      };
    });
    // Der schnellste richtige Tipp einer Paarung bekommt den Paarsieg.
    const pairWinners = new Set<string>();
    for (const pair of state.pairs) {
      const correct = pair
        .map((id) => ({ id, answer: times.get(id) }))
        .filter((entry) => entry.answer?.correct)
        .sort((a, b) => (a.answer!.at ?? 0) - (b.answer!.at ?? 0));
      if (correct[0]) pairWinners.add(correct[0].id);
    }
    for (const row of rows) {
      if (row.valid && !pairWinners.has(row.playerId)) row.score -= 500_000;
    }
    const evaluation = scoreRows(rows, players);
    evaluation.solution = `Richtig: ${state.question.options[state.question.correct]}`;
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    return baseTv(
      "duelltipp",
      phase,
      "Duell-Tipp",
      phase === "result" ? evaluation?.solution ?? "Aufgelöst." : state.question.question,
      "Gleicher Reiz, gleiche Zeit. Der schnellste richtige Tipp gewinnt.",
      state.question.options.map((option, index) => ({
        label: option,
        tone: phase === "result" && index === state.question.correct ? ("good" as const) : ("idle" as const),
      })),
      2,
      players.map((player) => {
        const answer = state.answers.find((entry) => entry.playerId === player.id);
        const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
        return {
          playerId: player.id,
          name: player.name,
          status: phase === "result" ? row?.label ?? "–" : answer ? "hat getippt" : "wartet",
          tone: phase === "result" ? (row?.valid ? "good" : "bad") : answer ? "done" : "waiting",
        };
      }),
    );
  },
  phone(state, playerId, _players, _now, phase) {
    const answered = state.answers.some((entry) => entry.playerId === playerId);
    return basePhone("duelltipp", phase, "Duell-Tipp", state.question.question, "choice", {
      options: state.question.options.map((option, index) => ({ id: String(index), label: option })),
      disabled: phase !== "task" || answered,
      submitted: answered,
      status: answered ? "Tipp gespeichert. Warte auf die anderen." : "Ein Tipp, dann ist Ruhe.",
    });
  },
};

/* --------------------------------------------------------------------------
 * 8. Gedächtnis-Wette
 * ------------------------------------------------------------------------ */

const MEMORY_POOL = ["Haus", "Schlüssel", "Rad", "Anker", "Brücke", "Würfel", "Brezel", "Lampe", "Zug"] as const;

interface MemoryState {
  sequence: number[];
  pool: string[];
  revealEndsAt: number;
  bets: Record<string, number | null>;
  picks: Record<string, string[]>;
}

const gedaechtniswette: FamilyMinigameModule<MemoryState> = {
  id: "gedaechtniswette",
  title: "Gedächtnis-Wette",
  description: "Kurze Sequenz merken, auf die eigene Trefferzahl wetten, dann erkennen.",
  durationMs: 20_000,
  start(context) {
    const indices = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8], context.random).slice(0, 5);
    return {
      sequence: indices,
      pool: [...MEMORY_POOL],
      revealEndsAt: context.playAt + 3_000,
      bets: Object.fromEntries(context.players.map((player) => [player.id, null])),
      picks: Object.fromEntries(context.players.map((player) => [player.id, []])),
    };
  },
  input(state, playerId, input, at) {
    if (!(playerId in state.bets)) return state;
    if (at < state.revealEndsAt) throw new Error("Erst die Sequenz ansehen.");
    if (input.kind === "bet") {
      if (state.bets[playerId] !== null) return state;
      const value = Number(input.value);
      if (!Number.isInteger(value) || value < 1 || value > 5) return state;
      return { ...clone(state), bets: { ...state.bets, [playerId]: value } };
    }
    if (input.kind !== "pick") return state;
    if (state.bets[playerId] === null) throw new Error("Erst wetten, dann erkennen.");
    const value = String(input.value ?? "");
    if (!MEMORY_POOL.includes(value as (typeof MEMORY_POOL)[number])) return state;
    const current = state.picks[playerId] ?? [];
    if (current.includes(value) || current.length >= 5) return state;
    return { ...clone(state), picks: { ...state.picks, [playerId]: [...current, value] } };
  },
  evaluate(state, players) {
    const rows = players.map((player) => {
      const picks = state.picks[player.id] ?? [];
      const bet = state.bets[player.id];
      const correct = picks.filter((symbol) => state.sequence.includes(MEMORY_POOL.indexOf(symbol as (typeof MEMORY_POOL)[number]))).length;
      const valid = bet !== null && picks.length > 0;
      return {
        playerId: player.id,
        name: player.name,
        score: correct * 1_000 + (correct === bet ? 100 : 0),
        label: `${correct} erkannt · Wette ${bet ?? "–"}`,
        valid,
      };
    });
    const evaluation = scoreRows(rows, players);
    evaluation.solution = state.sequence.map((index) => MEMORY_POOL[index]).join(" · ");
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const reveal = now < state.revealEndsAt;
    const cells = MEMORY_POOL.map((symbol, index) => ({
      label: symbol,
      tone: phase === "result" && state.sequence.includes(index) ? ("good" as const) : reveal ? ("idle" as const) : ("hidden" as const),
    }));
    return baseTv(
      "gedaechtniswette",
      phase,
      "Gedächtnis-Wette",
      phase === "result" ? `Sequenz: ${evaluation?.solution ?? ""}` : reveal ? "Präge dir die fünf Symbole ein." : "Wie viele erkennst du wieder?",
      reveal ? "Gleich verschwindet die Sequenz." : "Am Handy zuerst wetten, dann auswählen.",
      cells,
      3,
      players.map((player) => {
        const bet = state.bets[player.id];
        const picks = state.picks[player.id] ?? [];
        const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
        return {
          playerId: player.id,
          name: player.name,
          status: phase === "result" ? row?.label ?? "–" : bet === null ? "schaut zu" : `${picks.length} gewählt · Wette ${bet}`,
          tone: phase === "result" ? (row?.valid ? "good" : "bad") : bet === null ? "waiting" : "done",
        };
      }),
    );
  },
  phone(state, playerId, _players, now, phase) {
    const bet = state.bets[playerId];
    const picks = state.picks[playerId] ?? [];
    const reveal = now < state.revealEndsAt;
    if (bet === null) {
      return basePhone("gedaechtniswette", phase, "Gedächtnis-Wette", reveal ? "Schau auf die Sequenz am TV." : "Wie viele Symbole erkennst du wieder?", "memory", {
        memoryStep: "bet",
        options: Array.from({ length: 5 }, (_, index) => ({ id: String(index + 1), label: String(index + 1) })),
        min: 1,
        max: 5,
        availableAt: state.revealEndsAt,
        disabled: phase !== "task" || reveal,
        status: reveal ? "Noch nicht wetten." : "Wette auf deine eigene Trefferzahl.",
      });
    }
    return basePhone("gedaechtniswette", phase, "Gedächtnis-Wette", "Wähle die Symbole, die du gesehen hast.", "memory", {
      memoryStep: "pick",
      options: state.pool.map((symbol) => ({ id: symbol, label: symbol })),
      bet,
      progress: picks.length,
      max: 5,
      disabled: phase !== "task" || picks.length >= 5,
      submitted: picks.length >= 5,
      status: `${picks.length} von 5 gewählt · Wette ${bet}`,
    });
  },
};

const BASE_MINIGAME_MODULES = {
  blitzreaktion,
  zahlenjagd,
  merkfolge,
  schieber,
  schaetzen,
  sortieren,
  duelltipp,
  gedaechtniswette,
  ...FLAGSHIP_MODULES,
  ...BIBLIOTHEK_MODULES,
  ...RACE_MODULES,
  ...HEILBRONN_MODULES,
} as const;

/** Weitere Karten derselben Spielidee: keine neuen Module, nur neue Kartenflächen. */
function card<T extends { title: string; description: string }>(base: T, title: string, description: string) {
  return { ...base, title, description };
}

/** Etappe 1: die ersten sechs Katalogkarten, je eine eigene Datei. */
export const KARTEN_MODULES = {
  "karte-01-hafen-blitz": hafenBlitz,
  "karte-02-zahlenjagd-campus": zahlenjagdCampus,
  "karte-03-merkfolge-kilianskirche": merkfolgeKilianskirche,
  "karte-04-neckarturm-wie-weit": neckarturmWieWeit,
  "karte-05-altstadt-wo-war-das": altstadtWoWarDas,
  "karte-06-rathaus-sortieren": rathausSortieren,
  "karte-07-stadtgalerie-farbcode": stadtgalerieFarbcode,
  "karte-08-neckarsteg-pegel": neckarstegPegel,
  "karte-09-deutschhof-was-passt-nicht": deutschhofWasPasstNicht,
  "karte-10-wartberg-hoehenblick": wartbergHoehenblick,
  "karte-11-theresienwiese-lueckenlauf": theresienwieseLueckenlauf,
  "karte-12-schleuse-torpuzzle": schleuseTorpuzzle,
  "karte-13-neckarsteg-doppelpass": neckarstegDoppelpass,
  "karte-14-nsu-museum-zwillingsblick": nsuMuseumZwillingsblick,
  "karte-15-stadtgalerie-team-tresor": stadtgalerieTeamTresor,
  "karte-16-hafen-lotsen": hafenLotsen,
  "karte-17-marktplatz-marktstand": marktplatzMarktstand,
  "karte-18-kilianskirche-glockenfolge": kilianskircheGlockenfolge,
  "karte-19-audi-forum-taktstrasse": audiForumTaktstrasse,
  "karte-20-experimenta-forschungsteam": experimentaForschungsteam,
  "karte-21-deutschhof-bildergeschichte": deutschhofBildergeschichte,
  "karte-22-boeckingen-kurierfahrt": boeckingenKurierfahrt,
  "karte-23-marktplatz-duell-tipp": marktplatzDuellTipp,
  "karte-24-schleuse-zweikampf": schleuseZweikampf,
  "karte-25-deutschhof-reizbild": deutschhofReizbild,
  "karte-26-neckarturm-turmduell": neckarturmTurmduell,
  "karte-27-altstadt-brezelduell": altstadtBrezelduell,
  "karte-28-bukowski-nachtduell": bukowskiNachtduell,
  "karte-29-neckarsteg-pegelduell": neckarstegPegelduell,
  "karte-30-wartberg-gipfelduell": wartbergGipfelduell,
} as const;

export const FAMILY_MINIGAME_MODULES = {
  ...BASE_MINIGAME_MODULES,
  ...KARTEN_MODULES,
  "schleuse-horkheim": schleuseHorkheim,
  "blitzreaktion-hoch": card(BASE_MINIGAME_MODULES.blitzreaktion, "Blitzreaktion hoch", "Reagiere oben am Bildschirm, bevor das Licht kippt."),
  "blitzreaktion-tief": card(BASE_MINIGAME_MODULES.blitzreaktion, "Blitzreaktion tief", "Die Trefferzone liegt unten."),
  "blitzreaktion-nacht": card(BASE_MINIGAME_MODULES.blitzreaktion, "Blitzreaktion Nacht", "Dunkle Bühne, heller Blitz."),
  "blitzreaktion-regen": card(BASE_MINIGAME_MODULES.blitzreaktion, "Blitzreaktion Regen", "Der Regen verdeckt den ersten Moment."),
  "blitzreaktion-wind": card(BASE_MINIGAME_MODULES.blitzreaktion, "Blitzreaktion Wind", "Der Wind verschiebt die Anzeige."),
  "blitzreaktion-eng": card(BASE_MINIGAME_MODULES.blitzreaktion, "Blitzreaktion eng", "Kurze Abstände, wenig Luft."),
  "blindstopp-fein": card(BASE_MINIGAME_MODULES.blindstopp, "Blind-Stopp fein", "Fünf Sekunden, ganz fein dosiert."),
  "blindstopp-grob": card(BASE_MINIGAME_MODULES.blindstopp, "Blind-Stopp grob", "Fünf Sekunden ohne jede Anzeige."),
  "schaetzen-nah": card(BASE_MINIGAME_MODULES.schaetzen, "Schätzen nah dran", "Eine Schätzung, ein enger Korridor."),
  "gedaechtniswette-kurz": card(BASE_MINIGAME_MODULES.gedaechtniswette, "Gedächtnis-Wette kurz", "Weniger Symbole, gleiche Wette."),
} as const;

export const FAMILY_MINIGAME_CATALOG: {
  id: FamilyMinigameId;
  title: string;
  description: string;
  durationMs: number;
}[] = (Object.keys(FAMILY_MINIGAME_MODULES) as FamilyMinigameId[]).map((id) => {
  const module = FAMILY_MINIGAME_MODULES[id];
  return { id, title: module.title, description: module.description, durationMs: module.durationMs };
});

export type FamilyMinigameOptionList = FamilyMinigameOption[];
