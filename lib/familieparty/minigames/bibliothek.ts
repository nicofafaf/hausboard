/**
 * Runde BD: fünf weitere Spiele für die Bibliothek.
 *
 * Jedes Spiel hat eine eigene Mechanik. Die Module kennen nur ihren eigenen
 * Zustand; TV und Handy bekommen getrennte Sichten, das Handy sieht nie die
 * Lösung anderer Personen.
 */
import type {
  FamilyMinigameContext,
  FamilyMinigameEvaluation,
  FamilyMinigameId,
  FamilyMinigameInput,
  FamilyMinigameModule,
  FamilyMinigamePhase,
  FamilyMinigamePhoneTask,
  FamilyMinigameRow,
  FamilyMinigamePlayer,
  FamilyMinigameTeam,
  FamilyMinigameTvCell,
  FamilyMinigameTvView,
} from "./types";
import { scoreFlagship } from "./flagship";

interface BaseState {
  mode: "ffa" | "duel" | "team";
  teams: Record<string, string>;
  teamDefinitions: FamilyMinigameTeam[];
  playAt: number;
}

function modeLabel(mode: BaseState["mode"]): string {
  return mode === "team" ? "2 gegen 2" : mode === "duel" ? "Duell" : "Jeder gegen jeden";
}

function baseTv(
  gameId: FamilyMinigameId,
  phase: FamilyMinigamePhase,
  mode: BaseState["mode"],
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
    kicker: `FamilieParty · ${modeLabel(mode)}`,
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

function startBase(context: FamilyMinigameContext): BaseState {
  return {
    mode: context.mode,
    teams: context.teams,
    teamDefinitions: context.teamDefinitions,
    playAt: context.playAt,
  };
}

function scoreOf(
  rows: FamilyMinigameRow[],
  players: FamilyMinigamePlayer[],
  state: BaseState,
): FamilyMinigameEvaluation {
  return scoreFlagship(rows, players, state.mode, state.teams);
}

/* --------------------------------------------------------------------------
 * 1. Spurfolge – merken und in der richtigen Reihenfolge wiederholen
 * ------------------------------------------------------------------------ */

interface SpurState extends BaseState {
  order: number[];
  players: Record<string, { index: number; done: boolean }>;
}

const SPUR_FELDER = 4;
const SPUR_SCHRITTE = 6;

const spurfolge: FamilyMinigameModule<SpurState> = {
  id: "spurfolge",
  title: "Spurfolge",
  description: "Merke dir sechs Felder in der Reihenfolge und tippe sie am Handy nach.",
  durationMs: 25_000,
  start(context) {
    return {
      ...startBase(context),
      order: Array.from({ length: SPUR_SCHRITTE }, () => 1 + Math.floor(context.random() * SPUR_FELDER)),
      players: Object.fromEntries(context.players.map((player) => [player.id, { index: 0, done: false }])),
    };
  },
  input(state, playerId, input) {
    const progress = state.players[playerId];
    if (!progress || progress.done || input.kind !== "cell") return state;
    const feld = Number(input.value);
    const next = structuredClone(state);
    const eigen = next.players[playerId];
    if (Number.isFinite(feld) && feld === state.order[progress.index]) {
      eigen.index += 1;
      eigen.done = eigen.index >= state.order.length;
    } else {
      eigen.done = true;
    }
    return next;
  },
  evaluate(state, players) {
    const rows = players.map((player) => {
      const progress = state.players[player.id] ?? { index: 0, done: false };
      return {
        playerId: player.id,
        name: player.name,
        score: progress.index * 1_000,
        label: `${progress.index} von ${SPUR_SCHRITTE} richtig`,
        valid: progress.index > 0,
      };
    });
    const evaluation = scoreOf(rows, players, state);
    evaluation.solution = "Sechs Schritte in der gezeigten Reihenfolge; ein falsches Feld beendet die Spur.";
    return evaluation;
  },
  tv(state, players, now, phase) {
    const cells: FamilyMinigameTvCell[] = state.order.map((feld, index) => ({
      label: String(feld),
      tone: index < 4 && now >= state.playAt + index * 900 ? "active" : "idle",
    }));
    return baseTv(
      "spurfolge",
      phase,
      state.mode,
      "Spurfolge",
      phase === "result" ? "Die Spur ist durch." : "Vier Felder, sechs Schritte. Tippe die Spur am Handy nach.",
      "Die Spur leuchtet von links nach rechts",
      cells,
      6,
      players.map((player) => {
        const progress = state.players[player.id];
        return {
          playerId: player.id,
          name: player.name,
          status: progress?.done ? "fertig" : `${progress?.index ?? 0} / ${SPUR_SCHRITTE}`,
          tone: progress?.done ? "done" : "waiting",
        };
      }),
    );
  },
  phone(state, playerId, _players, _now, phase) {
    const progress = state.players[playerId] ?? { index: 0, done: false };
    return basePhone("spurfolge", phase, "Spurfolge", "Merken, dann in derselben Reihenfolge tippen.", "sequence", {
      detail: `Schritt ${Math.min(progress.index + 1, SPUR_SCHRITTE)} von ${SPUR_SCHRITTE}`,
      options: Array.from({ length: SPUR_FELDER }, (_, index) => ({
        id: String(index + 1),
        label: String(index + 1),
      })),
      columns: 2,
      sequenceLength: SPUR_SCHRITTE,
      progress: progress.index,
      disabled: phase !== "task" || progress.done,
      submitted: progress.done,
      status: progress.done
        ? `Fertig: ${progress.index} von ${SPUR_SCHRITTE} richtig.`
        : `${progress.index} von ${SPUR_SCHRITTE} richtig.`,
    });
  },
};

/* --------------------------------------------------------------------------
 * 2. Gleichklang – mehrere Personen tippen im selben Augenblick
 * ------------------------------------------------------------------------ */

interface GleichState extends BaseState {
  taps: { playerId: string; round: number; at: number }[];
}

const GLEICH_RUNDEN = 5;
const GLEICH_ABSTAND = 3_500;
const GLEICH_VORLAUF = 1_500;
const GLEICH_FENSTER = 450;

function gleichRunde(state: GleichState, at: number): number {
  const roh = Math.floor((at - state.playAt - GLEICH_VORLAUF) / GLEICH_ABSTAND);
  return Math.max(0, Math.min(GLEICH_RUNDEN - 1, roh));
}

function gleichImFenster(state: GleichState, at: number): number | null {
  for (let round = 0; round < GLEICH_RUNDEN; round += 1) {
    const mitte = state.playAt + GLEICH_VORLAUF + round * GLEICH_ABSTAND;
    if (Math.abs(at - mitte) <= GLEICH_FENSTER) return round;
  }
  return null;
}

function gleichGemeinsam(state: GleichState, playerId: string): number {
  let gemeinsam = 0;
  for (let round = 0; round < GLEICH_RUNDEN; round += 1) {
    const tipper = new Set(state.taps.filter((tap) => tap.round === round).map((tap) => tap.playerId));
    if (tipper.size >= 2 && tipper.has(playerId)) gemeinsam += 1;
  }
  return gemeinsam;
}

const gleichklang: FamilyMinigameModule<GleichState> = {
  id: "gleichklang",
  title: "Gleichklang",
  description: "Tippt in fünf Runden gleichzeitig, im selben kurzen Fenster.",
  durationMs: 22_000,
  start(context) {
    return { ...startBase(context), taps: [] };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "tap") return state;
    const round = gleichImFenster(state, at);
    if (round === null) return state;
    if (state.taps.some((tap) => tap.playerId === playerId && tap.round === round)) return state;
    return { ...state, taps: [...state.taps, { playerId, round, at }] };
  },
  evaluate(state, players) {
    const rows = players.map((player) => {
      const gemeinsam = gleichGemeinsam(state, player.id);
      return {
        playerId: player.id,
        name: player.name,
        score: gemeinsam * 1_000,
        label: `${gemeinsam} von ${GLEICH_RUNDEN} gemeinsam`,
        valid: gemeinsam > 0,
      };
    });
    const evaluation = scoreOf(rows, players, state);
    evaluation.solution = "Eine Runde zählt nur, wenn mindestens zwei Personen im Fenster tippen.";
    return evaluation;
  },
  tv(state, players, now, phase) {
    const aktuell = gleichRunde(state, now);
    const cells: FamilyMinigameTvCell[] = Array.from({ length: GLEICH_RUNDEN }, (_, index) => ({
      label: `Runde ${index + 1}`,
      tone: index === aktuell && phase !== "result" ? "active" : "idle",
    }));
    return baseTv(
      "gleichklang",
      phase,
      state.mode,
      "Gleichklang",
      phase === "result" ? "Die fünf Runden sind durch." : "Alle tippen zugleich. Einzeln zählt die Runde nicht.",
      `Fenster ${GLEICH_FENSTER * 2} ms · alle 3,5 s`,
      cells,
      5,
      players.map((player) => {
        const gemeinsam = gleichGemeinsam(state, player.id);
        return {
          playerId: player.id,
          name: player.name,
          status: `${gemeinsam} / ${GLEICH_RUNDEN} gemeinsam`,
          tone: gemeinsam > 0 ? "good" : "waiting",
        };
      }),
    );
  },
  phone(state, playerId, _players, _now, phase) {
    return basePhone("gleichklang", phase, "Gleichklang", "Alle tippen im selben Augenblick.", "tap", {
      tapLabel: "GEMEINSAM",
      hand: "Daumen auf die Fläche, sobald die Runde beginnt.",
      detail: `${gleichGemeinsam(state, playerId)} von ${GLEICH_RUNDEN} gemeinsam`,
      disabled: phase !== "task",
      status: "Tippt zusammen, nicht nacheinander.",
    });
  },
};

/* --------------------------------------------------------------------------
 * 3. Halteband – halten, bis der Zeiger im Band steht, dann loslassen
 * ------------------------------------------------------------------------ */

interface HalteState extends BaseState {
  players: Record<string, { holding: boolean; at: number; pos: number; bandMs: number }>;
}

function bandMitte(at: number, playAt: number): number {
  return 50 + 35 * Math.sin((at - playAt) / 2_200);
}

/** Zeiger und Bandzeit bis `now` fortschreiben, ohne den Zustand zu ändern. */
function halteFortschritt(
  eintrag: { holding: boolean; at: number; pos: number; bandMs: number },
  now: number,
  playAt: number,
): { pos: number; bandMs: number } {
  let pos = eintrag.pos;
  let bandMs = eintrag.bandMs;
  let at = Math.max(eintrag.at, playAt);
  const ende = Math.max(at, now);
  const schritt = 100;
  while (at < ende) {
    const dt = Math.min(schritt, ende - at);
    pos = Math.max(0, Math.min(100, pos + (eintrag.holding ? 40 : -25) * (dt / 1_000)));
    if (eintrag.holding && Math.abs(pos - bandMitte(at, playAt)) <= 12) bandMs += dt;
    at += dt;
  }
  return { pos, bandMs };
}

const halteband: FamilyMinigameModule<HalteState> = {
  id: "halteband",
  title: "Halteband",
  description: "Halte den Knopf gedrückt, während der Zeiger im wandernden Band bleibt.",
  durationMs: 24_000,
  start(context) {
    return {
      ...startBase(context),
      players: Object.fromEntries(
        context.players.map((player) => [player.id, { holding: false, at: context.playAt, pos: 20, bandMs: 0 }]),
      ),
    };
  },
  input(state, playerId, input, at) {
    const eintrag = state.players[playerId];
    if (!eintrag) return state;
    if (input.kind !== "hold" && input.kind !== "release") return state;
    const next = structuredClone(state);
    const eigen = next.players[playerId];
    const fort = halteFortschritt(eigen, at, state.playAt);
    eigen.pos = fort.pos;
    eigen.bandMs = fort.bandMs;
    eigen.at = at;
    eigen.holding = input.kind === "hold";
    return next;
  },
  evaluate(state, players, now) {
    const rows = players.map((player) => {
      const eintrag = state.players[player.id] ?? { holding: false, at: state.playAt, pos: 20, bandMs: 0 };
      const fort = halteFortschritt(eintrag, now, state.playAt);
      return {
        playerId: player.id,
        name: player.name,
        score: Math.round(fort.bandMs),
        label: `${(fort.bandMs / 1_000).toFixed(1)} s im Band`,
        valid: fort.bandMs > 0,
      };
    });
    const evaluation = scoreOf(rows, players, state);
    evaluation.solution = "Nur Zeit im Band zählt. Das Band wandert, der Zeiger steigt beim Halten.";
    return evaluation;
  },
  tv(state, players, now, phase) {
    const cells: FamilyMinigameTvCell[] = [3, 6, 9, 12, 15, 18, 21, 24].map((sekunde) => ({
      label: `${sekunde} s`,
      tone: now >= state.playAt + sekunde * 1_000 ? "active" : "idle",
    }));
    void phase;
    return baseTv(
      "halteband",
      phase,
      state.mode,
      "Halteband",
      "Halten lässt den Zeiger steigen. Im Band zählt jede Sekunde.",
      "Band wandert alle 2,2 s hin und zurück",
      cells,
      8,
      players.map((player) => {
        const eintrag = state.players[player.id];
        const fort = halteFortschritt(eintrag ?? { holding: false, at: state.playAt, pos: 20, bandMs: 0 }, now, state.playAt);
        return {
          playerId: player.id,
          name: player.name,
          status: `${(fort.bandMs / 1_000).toFixed(1)} s im Band`,
          value: `${Math.round(fort.pos)}`,
          tone: eintrag?.holding ? "done" : "waiting",
        };
      }),
    );
  },
  phone(state, playerId, _players, now, phase) {
    const eintrag = state.players[playerId];
    const fort = halteFortschritt(eintrag ?? { holding: false, at: state.playAt, pos: 20, bandMs: 0 }, now, state.playAt);
    return basePhone("halteband", phase, "Halteband", "Halten, im Band loslassen, wieder halten.", "tap", {
      controls: ["hold", "release"],
      hand: "Halten, bis der Zeiger im Band steht, dann loslassen.",
      tapLabel: "HALTEN",
      detail: `${(fort.bandMs / 1_000).toFixed(1)} s im Band · Zeiger ${Math.round(fort.pos)}`,
      disabled: phase !== "task",
      status: eintrag?.holding ? "Der Zeiger steigt. Beobachte das Band." : "Noch nicht halten.",
    });
  },
};

/* --------------------------------------------------------------------------
 * 4. Signalwechsel – auf das wechselnde Signal reagieren
 * ------------------------------------------------------------------------ */

interface SignalState extends BaseState {
  signale: number[];
  players: Record<string, { treffer: number; gesperrtBis: number }>;
}

const SIGNAL_TAKT = 900;
const SIGNAL_ANZAHL = 26;
const SIGNAL_NAMEN = ["Kreis", "Kreuz", "Strich"] as const;

function signalIndex(state: SignalState, at: number): number {
  return Math.max(0, Math.min(SIGNAL_ANZAHL - 1, Math.floor((at - state.playAt) / SIGNAL_TAKT)));
}

const signalwechsel: FamilyMinigameModule<SignalState> = {
  id: "signalwechsel",
  title: "Signalwechsel",
  description: "Tippe am Handy das Zeichen, das gerade am TV leuchtet.",
  durationMs: 24_000,
  start(context) {
    return {
      ...startBase(context),
      signale: Array.from({ length: SIGNAL_ANZAHL }, () => Math.floor(context.random() * SIGNAL_NAMEN.length)),
      players: Object.fromEntries(context.players.map((player) => [player.id, { treffer: 0, gesperrtBis: 0 }])),
    };
  },
  input(state, playerId, input, at) {
    const eintrag = state.players[playerId];
    if (!eintrag || input.kind !== "choice") return state;
    if (at < eintrag.gesperrtBis) return state;
    const gewaehlt = Number(input.value);
    if (!Number.isFinite(gewaehlt)) return state;
    const next = structuredClone(state);
    const eigen = next.players[playerId];
    const richtig = state.signale[signalIndex(state, at)] === gewaehlt;
    eigen.treffer = richtig ? eigen.treffer + 1 : Math.max(0, eigen.treffer - 1);
    eigen.gesperrtBis = at + 400;
    return next;
  },
  evaluate(state, players) {
    const rows = players.map((player) => {
      const treffer = state.players[player.id]?.treffer ?? 0;
      return {
        playerId: player.id,
        name: player.name,
        score: treffer * 1_000,
        label: `${treffer} Treffer`,
        valid: treffer > 0,
      };
    });
    const evaluation = scoreOf(rows, players, state);
    evaluation.solution = "Jedes richtige Zeichen zählt einen Treffer, jedes falsche kostet einen.";
    return evaluation;
  },
  tv(state, players, now, phase) {
    const aktuell = signalIndex(state, now);
    const cells: FamilyMinigameTvCell[] = state.signale.map((signal, index) => ({
      label: SIGNAL_NAMEN[signal],
      tone: index === aktuell && phase !== "result" ? "active" : "idle",
    }));
    return baseTv(
      "signalwechsel",
      phase,
      state.mode,
      "Signalwechsel",
      phase === "result" ? "Die Signale sind durch." : "Das Zeichen wechselt alle 0,9 s. Tippe das passende am Handy.",
      `Zeichen: ${SIGNAL_NAMEN.join(" · ")}`,
      cells,
      13,
      players.map((player) => {
        const treffer = state.players[player.id]?.treffer ?? 0;
        return {
          playerId: player.id,
          name: player.name,
          status: `${treffer} Treffer`,
          tone: treffer > 0 ? "good" : "waiting",
        };
      }),
    );
  },
  phone(state, playerId, _players, now, phase) {
    const eintrag = state.players[playerId];
    void now;
    return basePhone("signalwechsel", phase, "Signalwechsel", "Tippe das Zeichen, das am TV leuchtet.", "choice", {
      options: SIGNAL_NAMEN.map((name, index) => ({ id: String(index), label: name })),
      columns: 3,
      detail: `${eintrag?.treffer ?? 0} Treffer`,
      disabled: phase !== "task",
      status: "Sieh auf den TV, dann tippe hier.",
    });
  },
};

/* --------------------------------------------------------------------------
 * 5. Saatkorb – Körner fangen, ohne Uhr
 * ------------------------------------------------------------------------ */

interface SaatState extends BaseState {
  gefangen: Record<string, number[]>;
}

const SAAT_ANZAHL = 20;
const SAAT_ABSTAND = 1_100;
const SAAT_FENSTER = 700;

function saatIndex(state: SaatState, at: number): number {
  return Math.max(0, Math.min(SAAT_ANZAHL - 1, Math.floor((at - state.playAt) / SAAT_ABSTAND)));
}

const saatkorb: FamilyMinigameModule<SaatState> = {
  id: "saatkorb",
  title: "Saatkorb",
  description: "Fange alle zwanzig Saatkörner, ohne dass eines durchfällt.",
  durationMs: 26_000,
  start(context) {
    return {
      ...startBase(context),
      gefangen: Object.fromEntries(context.players.map((player) => [player.id, []])),
    };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "tap") return state;
    if (!(playerId in state.gefangen)) return state;
    const index = Math.floor((at - state.playAt) / SAAT_ABSTAND);
    if (index < 0 || index >= SAAT_ANZAHL) return state;
    const offen = at - (state.playAt + index * SAAT_ABSTAND) <= SAAT_FENSTER;
    if (!offen || state.gefangen[playerId].includes(index)) return state;
    const next = structuredClone(state);
    next.gefangen[playerId] = [...next.gefangen[playerId], index];
    return next;
  },
  evaluate(state, players) {
    const rows = players.map((player) => {
      const anzahl = state.gefangen[player.id]?.length ?? 0;
      return {
        playerId: player.id,
        name: player.name,
        score: anzahl * 1_000,
        label: `${anzahl} von ${SAAT_ANZAHL} Körnern`,
        valid: anzahl > 0,
      };
    });
    const evaluation = scoreOf(rows, players, state);
    evaluation.solution = "Zwanzig Körner, keine Uhr: jedes Korn hat sein kurzes Fenster.";
    return evaluation;
  },
  tv(state, players, now, phase) {
    const aktuell = saatIndex(state, now);
    const cells: FamilyMinigameTvCell[] = Array.from({ length: SAAT_ANZAHL }, (_, index) => {
      const einer = players.some((player) => state.gefangen[player.id]?.includes(index));
      return {
        label: String(index + 1),
        tone: einer ? "good" : index === aktuell && phase !== "result" ? "active" : "idle",
      };
    });
    return baseTv(
      "saatkorb",
      phase,
      state.mode,
      "Saatkorb",
      phase === "result" ? "Der Korb ist zu." : "Jedes Korn fällt einmal. Tippe, sobald es im Korb ist.",
      "20 Körner · keine Uhr",
      cells,
      10,
      players.map((player) => {
        const anzahl = state.gefangen[player.id]?.length ?? 0;
        return {
          playerId: player.id,
          name: player.name,
          status: `${anzahl} / ${SAAT_ANZAHL}`,
          tone: anzahl > 0 ? "good" : "waiting",
        };
      }),
    );
  },
  phone(state, playerId, _players, now, phase) {
    const anzahl = state.gefangen[playerId]?.length ?? 0;
    const aktuell = saatIndex(state, now);
    return basePhone("saatkorb", phase, "Saatkorb", "Tippe, sobald ein Korn im Korb ist.", "tap", {
      tapLabel: "FANGEN",
      hand: "Ein Daumen, ein Korn.",
      detail: `${anzahl} gefangen · ${SAAT_ANZAHL - aktuell} offen`,
      disabled: phase !== "task",
      status: `${anzahl} von ${SAAT_ANZAHL} Körnern.`,
    });
  },
};

export const BIBLIOTHEK_MODULES = {
  spurfolge,
  gleichklang,
  halteband,
  signalwechsel,
  saatkorb,
} as const;
