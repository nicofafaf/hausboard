/**
 * Die fünf Flaggschiff-Minispiele aus der verbindlichen Spezifikation.
 *
 * Alle fünf laufen in jedem Modus: jeder gegen jeden, 2 gegen 2 (bei drei
 * Personen 2 gegen 1) und Duell. Die Module kennen nur ihren eigenen Zustand;
 * TV und Handy bekommen getrennte Sichten. Das Handy sieht nie die Lösung.
 */
import type {
  FamilyMinigameContext,
  FamilyMinigameCoreValue,
  FamilyMinigameEvaluation,
  FamilyMinigameId,
  FamilyMinigameInput,
  FamilyMinigameMode,
  FamilyMinigameModule,
  FamilyMinigamePhase,
  FamilyMinigamePhoneTask,
  FamilyMinigamePlayer,
  FamilyMinigameRow,
  FamilyMinigameTeam,
  FamilyMinigameTvCell,
  FamilyMinigameTvView,
} from "./types";
import { scoreRows } from "./scoring";

interface BaseState {
  mode: FamilyMinigameMode;
  teams: Record<string, string>;
  teamDefinitions: FamilyMinigameTeam[];
  playAt: number;
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

function modeLabel(mode: FamilyMinigameMode): string {
  return mode === "team" ? "2 gegen 2" : mode === "duel" ? "Duell" : "Jeder gegen jeden";
}

function baseTv(
  gameId: FamilyMinigameId,
  phase: FamilyMinigamePhase,
  mode: FamilyMinigameMode,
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

/**
 * Wertung: FFA 8/5/3/2; Duell 8/2; Team 5/2 pro Person, bei 2 gegen 1
 * 4/2 bzw. 7/2. Kein Platz bekommt weniger als 2 Punkte.
 */
export function scoreFlagship(
  rows: FamilyMinigameRow[],
  players: FamilyMinigamePlayer[],
  mode: FamilyMinigameMode,
  teams: Record<string, string>,
): FamilyMinigameEvaluation {
  if (mode === "ffa") {
    const evaluation = scoreRows(rows, players);
    // Auch ohne gültige Eingabe bleibt es beim Trostwert 2: kein Nullpunkt.
    for (const row of evaluation.rows) {
      if (!row.valid) evaluation.awards[row.playerId] = Math.max(2, evaluation.awards[row.playerId] ?? 0);
    }
    return evaluation;
  }
  if (mode === "duel") {
    const sorted = [...rows].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, "de"));
    const top = sorted[0]?.score;
    const winners = sorted.filter((row) => row.score === top).map((row) => row.playerId);
    const tied = winners.length > 1;
    const awards: Record<string, number> = {};
    for (const row of sorted) awards[row.playerId] = tied ? 5 : winners.includes(row.playerId) ? 8 : 2;
    return {
      rows: sorted,
      ranking: sorted.map((row) => row.playerId),
      awards,
      winnerIds: winners,
      tiedTop: tied,
      solution: "",
    };
  }

  const byTeam = new Map<string, FamilyMinigameRow[]>();
  for (const row of rows) {
    const team = teams[row.playerId] ?? row.playerId;
    byTeam.set(team, [...(byTeam.get(team) ?? []), row]);
  }
  const teamScores = [...byTeam.entries()].map(([id, members]) => ({
    id,
    members,
    score: members.reduce((sum, row) => sum + row.score, 0) / Math.max(1, members.length),
  }));
  teamScores.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  const top = teamScores[0]?.score;
  const winningTeams = teamScores.filter((team) => team.score === top).map((team) => team.id);
  const tied = winningTeams.length > 1;
  const awards: Record<string, number> = {};
  const teamById = new Map(teamScores.map((team) => [team.id, team]));
  const soloTeam = teamScores.find((team) => team.members.length === 1);
  const isTwoAgainstOne = teamScores.length === 2 && Boolean(soloTeam);
  for (const team of teamScores) {
    const won = winningTeams.includes(team.id);
    const size = team.members.length;
    const award = tied ? 4 : won ? (isTwoAgainstOne ? (size === 1 ? 7 : 4) : 5) : 2;
    for (const row of team.members) awards[row.playerId] = award;
  }
  const sortedRows = rows
    .slice()
    .sort((a, b) => {
      const teamA = teamById.get(teams[a.playerId] ?? a.playerId)?.score ?? 0;
      const teamB = teamById.get(teams[b.playerId] ?? b.playerId)?.score ?? 0;
      return teamB - teamA || b.score - a.score || a.name.localeCompare(b.name, "de");
    });
  return {
    rows: sortedRows,
    ranking: sortedRows.map((row) => row.playerId),
    awards,
    winnerIds: teamScores
      .filter((team) => winningTeams.includes(team.id))
      .flatMap((team) => team.members.map((row) => row.playerId)),
    tiedTop: tied,
    solution: "",
  };
}

function validRows(rows: FamilyMinigameRow[]): FamilyMinigameRow[] {
  return rows.filter((row) => row.valid);
}

function addCoreValues(
  evaluation: FamilyMinigameEvaluation,
  players: FamilyMinigamePlayer[],
  valueOf: (playerId: string) => { value: number; display: string },
  unit: string,
  better: "lower" | "higher",
): void {
  evaluation.coreValues = Object.fromEntries(
    players.map((player) => {
      const entry = valueOf(player.id);
      return [
        player.id,
        {
          value: entry.value,
          display: entry.display,
          unit,
          better,
        } satisfies FamilyMinigameCoreValue,
      ];
    }),
  );
}

/* --------------------------------------------------------------------------
 * 6. Schleusen-Wärter – Dosieren
 * ------------------------------------------------------------------------ */

const SLUICE_TARGETS = [56, 68, 79] as const;
const FILL_PER_SECOND = 23;

interface SluicePlayer {
  gate: number;
  fill: number;
  filling: boolean;
  updatedAt: number;
  results: { deviation: number; points: number }[];
  done: boolean;
}

interface SluiceState extends BaseState {
  targets: number[];
  players: Record<string, SluicePlayer>;
}

function sluiceSettle(player: SluicePlayer, at: number): SluicePlayer {
  const next = { ...player };
  if (next.filling && at > next.updatedAt) {
    next.fill = Math.min(110, next.fill + ((at - next.updatedAt) / 1000) * FILL_PER_SECOND);
  }
  next.updatedAt = at;
  return next;
}

function sluiceOpen(player: SluicePlayer, at: number): SluicePlayer {
  const settled = sluiceSettle(player, at);
  const next = { ...settled, filling: false };
  if (next.gate >= SLUICE_TARGETS.length) return { ...next, done: true };
  const target = SLUICE_TARGETS[next.gate];
  const deviation = Math.abs(next.fill - target);
  const points = deviation <= 5 ? 2 : deviation <= 12 ? 1 : 0;
  return {
    ...next,
    results: [...next.results, { deviation: Math.round(deviation), points }],
    gate: next.gate + 1,
    fill: 0,
    filling: false,
    done: next.gate + 1 >= SLUICE_TARGETS.length,
  };
}

const schleusenwaerter: FamilyMinigameModule<SluiceState> = {
  id: "schleusenwaerter",
  title: "Schleusen-Wärter",
  description: "Halte den Pegel auf der Marke, lass los und öffne das Tor.",
  durationMs: 45_000,
  start(context) {
    return {
      mode: context.mode,
      teams: context.teams,
      teamDefinitions: context.teamDefinitions,
      playAt: context.playAt,
      targets: [...SLUICE_TARGETS],
      players: Object.fromEntries(
        context.players.map((player) => [
          player.id,
          { gate: 0, fill: 0, filling: false, updatedAt: context.playAt, results: [], done: false },
        ]),
      ),
    };
  },
  input(state, playerId, input, at) {
    if (!["hold", "release", "open"].includes(input.kind)) return state;
    const player = state.players[playerId];
    if (!player || player.done) return state;
    const next = clone(state);
    const current = next.players[playerId];
    if (input.kind === "hold") {
      const settled = sluiceSettle(current, at);
      next.players[playerId] = { ...settled, filling: true };
      return next;
    }
    if (input.kind === "release") {
      const settled = sluiceSettle(current, at);
      next.players[playerId] = { ...settled, filling: false };
      return next;
    }
    next.players[playerId] = sluiceOpen(current, at);
    return next;
  },
  evaluate(state, players, now) {
    const rows = players.map((player) => {
      const current = sluiceSettle(state.players[player.id], now);
      const results = [...current.results];
      if (!current.done && current.gate < state.targets.length && current.fill > 0) {
        const deviation = Math.abs(current.fill - state.targets[current.gate]);
        results.push({
          deviation: Math.round(deviation),
          points: deviation <= 5 ? 2 : deviation <= 12 ? 1 : 0,
        });
      }
      const points = results.reduce((sum, entry) => sum + entry.points, 0);
      const deviation = results.reduce((sum, entry) => sum + entry.deviation, 0);
      return {
        playerId: player.id,
        name: player.name,
        score: points * 10_000 - deviation,
        label: `${points} von 6 · ${deviation} cm Abweichung`,
        valid: results.length > 0,
      };
    });
    const evaluation = scoreFlagship(rows, players, state.mode, state.teams);
    evaluation.solution = "Drei Schleusungen: 0–5 cm = 2, 6–12 cm = 1, darüber 0.";
    addCoreValues(
      evaluation,
      players,
      (playerId) => {
        const current = sluiceSettle(state.players[playerId], now);
        const results = [...current.results];
        if (!current.done && current.gate < state.targets.length && current.fill > 0) {
          const deviation = Math.abs(current.fill - state.targets[current.gate]);
          results.push({ deviation, points: deviation <= 5 ? 2 : deviation <= 12 ? 1 : 0 });
        }
        const deviation = Math.round(results.reduce((sum, entry) => sum + entry.deviation, 0));
        return { value: deviation, display: `${deviation} cm` };
      },
      "cm",
      "lower",
    );
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const cells = state.targets.map((target, index) => ({
      label: `${index + 1}. ${target}`,
      tone: phase === "result" ? ("good" as const) : ("active" as const),
    }));
    return baseTv(
      "schleusenwaerter",
      phase,
      state.mode,
      "Schleusen-Wärter",
      phase === "result" ? "Drei Tore, drei Chancen." : "Halten füllt. Loslassen stoppt. Tippen öffnet.",
      "0–5 cm = 2 Punkte · 6–12 cm = 1 Punkt",
      cells,
      3,
      players.map((player) => {
        const current = sluiceSettle(state.players[player.id], now);
        const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
        return {
          playerId: player.id,
          name: player.name,
          status:
            phase === "result"
              ? row?.label ?? "–"
              : current.done
                ? "alle drei Tore"
                : `Tor ${current.gate + 1} · ${Math.round(current.fill)} / ${state.targets[current.gate]}`,
          value: `${Math.round(current.fill)}`,
          tone: phase === "result" ? (row?.valid ? "good" : "bad") : current.filling ? "done" : "waiting",
        };
      }),
    );
  },
  phone(state, playerId, _players, now, phase) {
    const current = sluiceSettle(state.players[playerId], now);
    const target = state.targets[Math.min(current.gate, state.targets.length - 1)];
    return basePhone("schleusenwaerter", phase, "Schleusen-Wärter", "Halten, loslassen, Tor öffnen.", "tap", {
      detail: `Tor ${Math.min(current.gate + 1, 3)} · ${Math.round(current.fill)} / ${target}`,
      controls: ["hold", "release", "open"],
      hand: "Daumen auf HALTEN, dann LOSLASSEN, dann TOR.",
      disabled: phase !== "task" || current.done,
      submitted: current.done,
      status: current.done
        ? "Alle drei Schleusungen sind durch."
        : current.filling
          ? "Der Pegel steigt. Lass los, bevor er übers Ziel geht."
          : "Halte den Knopf und beobachte den Balken.",
    });
  },
};

/* --------------------------------------------------------------------------
 * 11. Glocken-Takt – Muster
 * ------------------------------------------------------------------------ */

interface RhythmProgress {
  index: number;
  perfect: number;
  good: number;
  miss: number;
  offsets: number[];
  done: boolean;
}

interface BellState extends BaseState {
  pattern: number[];
  times: number[];
  players: Record<string, RhythmProgress>;
}

function bellTimes(playAt: number): number[] {
  const times: number[] = [];
  let cursor = playAt + 1_000;
  for (let index = 0; index < 16; index += 1) {
    times.push(cursor);
    cursor += index >= 12 ? 1_050 : 1_400;
  }
  return times;
}

const glockentakt: FamilyMinigameModule<BellState> = {
  id: "glockentakt",
  title: "Glocken-Takt",
  description: "Sechzehn Glockenschläge im vorgegebenen Muster treffen.",
  durationMs: 30_000,
  start(context) {
    const pattern = Array.from({ length: 16 }, () => Math.floor(context.random() * 4));
    for (let index = 12; index < 16; index += 1) pattern[index] = 0;
    return {
      mode: context.mode,
      teams: context.teams,
      teamDefinitions: context.teamDefinitions,
      playAt: context.playAt,
      pattern,
      times: bellTimes(context.playAt),
      players: Object.fromEntries(
        context.players.map((player) => [
          player.id,
          { index: 0, perfect: 0, good: 0, miss: 0, offsets: [], done: false },
        ]),
      ),
    };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "tap") return state;
    const current = state.players[playerId];
    if (!current || current.done) return state;
    const next = clone(state);
    const progress = next.players[playerId];
    const expected = next.times[progress.index];
    if (!expected) return state;
    const offset = at - expected;
    if (Math.abs(offset) <= 150) progress.perfect += 1;
    else if (Math.abs(offset) <= 330) progress.good += 1;
    else progress.miss += 1;
    progress.offsets.push(offset);
    progress.index += 1;
    progress.done = progress.index >= next.times.length;
    return next;
  },
  evaluate(state, players) {
    const rows = players.map((player) => {
      const progress = state.players[player.id];
      const points = progress.perfect + progress.good * 0.5;
      const drift = progress.offsets.reduce((sum, offset) => sum + Math.abs(offset), 0);
      return {
        playerId: player.id,
        name: player.name,
        score: points * 10_000 - drift,
        label: `${progress.perfect} perfekt · ${progress.good} gut · ${progress.miss} daneben`,
        valid: progress.index > 0,
      };
    });
    const evaluation = scoreFlagship(rows, players, state.mode, state.teams);
    evaluation.solution = "Perfekt = 1, gut = 0,5, daneben = 0. Die letzten vier Schläge sind alle Glocken.";
    addCoreValues(
      evaluation,
      players,
      (playerId) => {
        const progress = state.players[playerId];
        const hits = progress.perfect + progress.good * 0.5;
        return { value: hits, display: `${hits} Treffer` };
      },
      "Treffer",
      "higher",
    );
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const progress = players.map((player) => state.players[player.id]);
    const active = progress.some((entry) => entry && !entry.done);
    const cells = state.pattern.map((bell, index) => ({
      label: String(bell + 1),
      tone: phase === "result" ? ("good" as const) : active && now >= state.times[index] - 200 ? ("active" as const) : ("idle" as const),
    }));
    return baseTv(
      "glockentakt",
      phase,
      state.mode,
      "Glocken-Takt",
      phase === "result" ? "Das Muster ist durch." : "Tippe die sechzehn Glocken im Takt.",
      "Vier Glocken · ein Muster · die letzten vier gemeinsam",
      cells,
      8,
      players.map((player) => {
        const entry = state.players[player.id];
        const row = evaluation?.rows.find((item) => item.playerId === player.id);
        return {
          playerId: player.id,
          name: player.name,
          status: phase === "result" ? row?.label ?? "–" : entry.done ? "fertig" : `${entry.index} / 16`,
          tone: phase === "result" ? (row?.valid ? "good" : "bad") : entry.done ? "done" : "waiting",
        };
      }),
    );
  },
  phone(state, playerId, _players, _now, phase) {
    const progress = state.players[playerId];
    return basePhone("glockentakt", phase, "Glocken-Takt", "Tippe im Takt. Kein Muster am Handy.", "tap", {
      hand: "Daumen tippt die Fläche im Takt.",
      progress: progress.index,
      sequenceLength: 16,
      disabled: phase !== "task" || progress.done,
      submitted: progress.done,
      status: progress.done ? "Sechzehn Schläge sind durch." : `${progress.index} von 16 · bleib im Takt.`,
    });
  },
};

/* --------------------------------------------------------------------------
 * 21. Bass-Takt – Tempodisziplin
 * ------------------------------------------------------------------------ */

interface BassProgress {
  index: number;
  offsets: number[];
  done: boolean;
}

interface BassState extends BaseState {
  times: number[];
  players: Record<string, BassProgress>;
}

function bassTimes(playAt: number): number[] {
  const times: number[] = [];
  let cursor = playAt + 1_000;
  for (let index = 0; index < 24; index += 1) {
    times.push(cursor);
    cursor += index >= 16 ? 1_150 : 1_400;
  }
  return times;
}

const basstakt: FamilyMinigameModule<BassState> = {
  id: "basstakt",
  title: "Bass-Takt",
  description: "Vierundzwanzig Schläge ruhig halten, auch gegen den Gegenrhythmus.",
  durationMs: 40_000,
  start(context) {
    return {
      mode: context.mode,
      teams: context.teams,
      teamDefinitions: context.teamDefinitions,
      playAt: context.playAt,
      times: bassTimes(context.playAt),
      players: Object.fromEntries(
        context.players.map((player) => [player.id, { index: 0, offsets: [], done: false }]),
      ),
    };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "tap") return state;
    const current = state.players[playerId];
    if (!current || current.done) return state;
    const expected = state.times[current.index];
    if (!expected) return state;
    const next = clone(state);
    const progress = next.players[playerId];
    progress.offsets.push(at - expected);
    progress.index += 1;
    progress.done = progress.index >= next.times.length;
    return next;
  },
  evaluate(state, players) {
    const rows = players.map((player) => {
      const progress = state.players[player.id];
      const total = progress.offsets.reduce((sum, offset) => sum + Math.abs(offset), 0);
      const drift =
        progress.offsets.length < 2
          ? 0
          : progress.offsets.slice(1).reduce((sum, offset, index) => sum + Math.abs(offset - progress.offsets[index]), 0) /
            (progress.offsets.length - 1);
      return {
        playerId: player.id,
        name: player.name,
        score: progress.index * 10_000 - total - drift * 20,
        label: `${progress.index} Schläge · ${Math.round(total / Math.max(1, progress.index))} ms Abweichung`,
        valid: progress.index > 0,
      };
    });
    const evaluation = scoreFlagship(rows, players, state.mode, state.teams);
    evaluation.solution = "Nicht schneller werden: Tempodrift zählt stärker als ein einzelner Fehler.";
    addCoreValues(
      evaluation,
      players,
      (playerId) => {
        const progress = state.players[playerId];
        return { value: progress.index, display: `${progress.index} Treffer` };
      },
      "Treffer",
      "higher",
    );
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const cells = state.times.map((time, index) => ({
      label: index < 16 ? "•" : "×",
      tone: phase === "result" ? ("good" as const) : now >= time - 160 ? ("active" as const) : ("idle" as const),
    }));
    return baseTv(
      "basstakt",
      phase,
      state.mode,
      "Bass-Takt",
      phase === "result" ? "Der Bass ist durch." : "Bleib im Tempo. Ab Schlag 16 kommt der Gegenrhythmus.",
      "Ruhig bleiben · nicht schneller werden",
      cells,
      12,
      players.map((player) => {
        const progress = state.players[player.id];
        const row = evaluation?.rows.find((item) => item.playerId === player.id);
        return {
          playerId: player.id,
          name: player.name,
          status: phase === "result" ? row?.label ?? "–" : progress.done ? "fertig" : `${progress.index} / 24`,
          tone: phase === "result" ? (row?.valid ? "good" : "bad") : progress.done ? "done" : "waiting",
        };
      }),
    );
  },
  phone(state, playerId, _players, _now, phase) {
    const progress = state.players[playerId];
    return basePhone("basstakt", phase, "Bass-Takt", "Tippe ruhig im Takt. Wer schneller wird, verliert.", "tap", {
      hand: "Daumen tippt die Fläche, ohne schneller zu werden.",
      progress: progress.index,
      sequenceLength: 24,
      disabled: phase !== "task" || progress.done,
      submitted: progress.done,
      status: progress.done ? "Vierundzwanzig Schläge sind durch." : `${progress.index} von 24 · Tempo halten.`,
    });
  },
};

/* --------------------------------------------------------------------------
 * 26. Blitzduell – Reaktion
 * ------------------------------------------------------------------------ */

interface BlitzState extends BaseState {
  goAt: number;
  goTimes: number[];
  taps: { playerId: string; at: number; ms: number; round: number }[];
  earlyIds: string[];
  earlyRounds: { playerId: string; round: number }[];
}

const BLITZ_ROUND_MS = 5_000;
const BLITZ_ROUNDS = 3;

function blitzRound(state: BlitzState, at: number): number {
  return Math.max(0, Math.min(BLITZ_ROUNDS - 1, Math.floor((at - state.playAt) / BLITZ_ROUND_MS)));
}

function blitzWins(state: BlitzState, playerId: string): number {
  let wins = 0;
  for (let round = 0; round < BLITZ_ROUNDS; round += 1) {
    if (state.earlyRounds.some((entry) => entry.playerId === playerId && entry.round === round)) continue;
    const taps = state.taps.filter(
      (tap) =>
        tap.round === round &&
        !state.earlyRounds.some((entry) => entry.playerId === tap.playerId && entry.round === round),
    );
    const fastest = [...taps].sort((a, b) => a.ms - b.ms)[0];
    if (fastest?.playerId === playerId) wins += 1;
  }
  return wins;
}

const blitzduell: FamilyMinigameModule<BlitzState> = {
  id: "blitzduell",
  title: "Blitzduell",
  description: "Drei kurze Duelle: Warten, Signal sehen, zuerst tippen. Wer zuerst zwei Runden hat, gewinnt.",
  durationMs: 15_000,
  start(context) {
    const goTimes = Array.from({ length: BLITZ_ROUNDS }, (_, round) =>
      context.playAt + round * BLITZ_ROUND_MS + 1_200 + Math.floor(context.random() * 2_500),
    );
    return {
      mode: context.mode,
      teams: context.teams,
      teamDefinitions: context.teamDefinitions,
      playAt: context.playAt,
      goAt: goTimes[0],
      goTimes,
      taps: [],
      earlyIds: [],
      earlyRounds: [],
    };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "tap") return state;
    const round = blitzRound(state, at);
    if (at < state.goTimes[round]) {
      if (state.earlyRounds.some((entry) => entry.playerId === playerId && entry.round === round)) return state;
      return {
        ...clone(state),
        goAt: state.goTimes[round],
        earlyIds: state.earlyIds.includes(playerId) ? state.earlyIds : [...state.earlyIds, playerId],
        earlyRounds: [...state.earlyRounds, { playerId, round }],
      };
    }
    if (state.taps.some((tap) => tap.playerId === playerId && tap.round === round)) return state;
    return {
      ...clone(state),
      goAt: state.goTimes[round],
      taps: [...state.taps, { playerId, at, ms: Math.max(0, at - state.goTimes[round]), round }],
    };
  },
  evaluate(state, players) {
    const wins: Record<string, number> = Object.fromEntries(players.map((player) => [player.id, 0]));
    const totalMs: Record<string, number> = Object.fromEntries(players.map((player) => [player.id, 0]));
    for (let round = 0; round < BLITZ_ROUNDS; round += 1) {
      const roundTaps = state.taps.filter((tap) => tap.round === round);
      const early = state.earlyRounds.filter((entry) => entry.round === round).map((entry) => entry.playerId);
      const valid = roundTaps.filter((tap) => !early.includes(tap.playerId));
      const winner = [...valid].sort((a, b) => a.ms - b.ms)[0];
      if (winner) wins[winner.playerId] = (wins[winner.playerId] ?? 0) + 1;
      for (const tap of roundTaps) totalMs[tap.playerId] = (totalMs[tap.playerId] ?? 0) + tap.ms;
    }
    const rows = players.map((player) => {
      const playerTaps = state.taps.filter((tap) => tap.playerId === player.id);
      const playerEarly = state.earlyRounds.filter((entry) => entry.playerId === player.id).length;
      return {
        playerId: player.id,
        name: player.name,
        score: (wins[player.id] ?? 0) * 1_000_000 + (playerTaps.length > 0 ? 100_000 - totalMs[player.id] : -playerEarly),
        label: `${wins[player.id] ?? 0} von ${BLITZ_ROUNDS} Runden${playerEarly ? ` · ${playerEarly} Fehlstart` : ""}`,
        valid: playerTaps.length > 0,
      };
    });
    const evaluation = scoreFlagship(rows, players, state.mode, state.teams);
    const winner = [...evaluation.rows].sort((a, b) => b.score - a.score)[0];
    if (winner) {
      evaluation.winnerIds = [winner.playerId];
      evaluation.tiedTop = false;
      evaluation.solution = `${winner.name} gewinnt Best of 3 mit ${wins[winner.playerId] ?? 0} Rundensiegen.`;
    } else {
      evaluation.solution = "Niemand hat getippt.";
    }
    addCoreValues(
      evaluation,
      players,
      (playerId) => ({ value: wins[playerId] ?? 0, display: `${wins[playerId] ?? 0} Siege` }),
      "Siege",
      "higher",
    );
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const round = blitzRound(state, now);
    const goAt = state.goTimes[round] ?? state.goAt;
    const armed = now >= goAt;
    return baseTv(
      "blitzduell",
      phase,
      state.mode,
      "Blitzduell",
      phase === "result" ? "Best of 3 ist vorbei." : armed ? "JETZT!" : "Warten. Nicht tippen.",
      phase === "result"
        ? (evaluation?.solution ?? "Aufgelöst.")
        : `Runde ${round + 1} von ${BLITZ_ROUNDS} · Fehlstart verliert die Runde.`,
      [
        { label: `Runde ${round + 1}`, tone: "active" },
        { label: "JETZT", tone: armed ? "active" : "hidden" },
      ],
      2,
      players.map((player) => {
        const early = state.earlyRounds.some((entry) => entry.playerId === player.id && entry.round === round);
        const tap = state.taps.find((entry) => entry.playerId === player.id && entry.round === round);
        const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
        return {
          playerId: player.id,
          name: player.name,
          status: phase === "result" ? row?.label ?? "–" : early ? "Fehlstart" : tap ? `${tap.ms} ms` : armed ? "bereit" : "wartet",
          value: `${blitzWins(state, player.id)} Siege`,
          tone: phase === "result" ? (row?.valid ? "good" : "bad") : early ? "bad" : tap ? "good" : "waiting",
        };
      }),
    );
  },
  phone(state, playerId, _players, now, phase) {
    const round = blitzRound(state, now);
    const early = state.earlyRounds.some((entry) => entry.playerId === playerId && entry.round === round);
    const tap = state.taps.find((entry) => entry.playerId === playerId && entry.round === round);
    return basePhone("blitzduell", phase, "Blitzduell", "Warte auf das Signal. Ein Tipp pro Runde.", "tap", {
      hand: "Ein großer Knopf für den rechten Daumen.",
      detail: `Runde ${round + 1} von ${BLITZ_ROUNDS}`,
      disabled: phase !== "task" || early || Boolean(tap),
      submitted: early || Boolean(tap),
      status: early ? "Fehlstart – diese Runde verloren." : tap ? `${tap.ms} ms gespeichert.` : "Noch nicht tippen.",
    });
  },
};

/* --------------------------------------------------------------------------
 * 30. Blind-Stopp – Schätzen
 * ------------------------------------------------------------------------ */

interface BlindState extends BaseState {
  targetMs: number;
  taps: Record<string, number | null>;
  roundStops: { playerId: string; round: number; ms: number }[];
}

const BLIND_ROUND_MS = 6_000;
const BLIND_ROUNDS = 3;

function blindRound(state: BlindState, at: number): number {
  return Math.max(0, Math.min(BLIND_ROUNDS - 1, Math.floor((at - state.playAt) / BLIND_ROUND_MS)));
}

const blindstopp: FamilyMinigameModule<BlindState> = {
  id: "blindstopp",
  title: "Blind-Stopp",
  description: "Drei kurze Durchgänge: Stoppe den verdeckten Countdown möglichst genau bei fünf Sekunden. Wer zuerst zwei Runden hat, gewinnt.",
  durationMs: 18_000,
  start(context) {
    return {
      mode: context.mode,
      teams: context.teams,
      teamDefinitions: context.teamDefinitions,
      playAt: context.playAt,
      targetMs: 5_000,
      taps: Object.fromEntries(context.players.map((player) => [player.id, null])),
      roundStops: [],
    };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "tap") return state;
    if (!(playerId in state.taps)) return state;
    const round = blindRound(state, at);
    if (state.roundStops.some((entry) => entry.playerId === playerId && entry.round === round)) return state;
    const ms = Math.max(0, at - state.playAt - round * BLIND_ROUND_MS);
    const next = clone(state);
    next.roundStops = [...next.roundStops, { playerId, round, ms }];
    if (next.taps[playerId] === null) next.taps[playerId] = ms;
    return next;
  },
  evaluate(state, players) {
    const wins: Record<string, number> = Object.fromEntries(players.map((player) => [player.id, 0]));
    const totalDeviation: Record<string, number> = Object.fromEntries(players.map((player) => [player.id, 0]));
    for (let round = 0; round < BLIND_ROUNDS; round += 1) {
      const stops = players
        .map((player) => ({
          player,
          stop: state.roundStops.find((entry) => entry.playerId === player.id && entry.round === round),
        }))
        .filter((entry) => entry.stop);
      const closest = [...stops].sort(
        (a, b) => Math.abs(a.stop!.ms - state.targetMs) - Math.abs(b.stop!.ms - state.targetMs),
      )[0];
      if (closest) wins[closest.player.id] = (wins[closest.player.id] ?? 0) + 1;
      for (const player of players) {
        const stop = state.roundStops.find((entry) => entry.playerId === player.id && entry.round === round);
        totalDeviation[player.id] = (totalDeviation[player.id] ?? 0) + (stop ? Math.abs(stop.ms - state.targetMs) : BLIND_ROUND_MS);
      }
    }
    const rows = players.map((player) => {
      const playerStops = state.roundStops.filter((entry) => entry.playerId === player.id);
      return {
        playerId: player.id,
        name: player.name,
        score: (wins[player.id] ?? 0) * 1_000_000 - totalDeviation[player.id],
        label: `${wins[player.id] ?? 0} Runden · ${totalDeviation[player.id]} ms daneben`,
        valid: playerStops.length > 0,
      };
    });
    const evaluation = scoreFlagship(rows, players, state.mode, state.teams);
    const winner = [...evaluation.rows].sort((a, b) => b.score - a.score)[0];
    if (winner) {
      evaluation.winnerIds = [winner.playerId];
      evaluation.tiedTop = false;
      evaluation.solution = `${winner.name} gewinnt Best of 3 nach Runden; Ziel war 5,00 s.`;
    } else {
      evaluation.solution = "Ziel: 5,00 Sekunden. Niemand hat gestoppt.";
    }
    addCoreValues(
      evaluation,
      players,
      (playerId) => ({
        value: totalDeviation[playerId] ?? 0,
        display: `${totalDeviation[playerId] ?? 0} ms · ${wins[playerId] ?? 0} Runden`,
      }),
      "ms",
      "lower",
    );
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const round = blindRound(state, now);
    return baseTv(
      "blindstopp",
      phase,
      state.mode,
      "Blind-Stopp",
      phase === "result" ? "Die Auflösung." : `Runde ${round + 1} von ${BLIND_ROUNDS}: Stoppe bei fünf Sekunden. Keine Uhr.`,
      "Der Kreis atmet. Dein Gefühl entscheidet.",
      [{ label: phase === "result" ? "5,00 s" : "●", tone: phase === "result" ? "good" : "active" }],
      1,
      players.map((player) => {
        const stop = state.roundStops.find((entry) => entry.playerId === player.id && entry.round === round);
        const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
        return {
          playerId: player.id,
          name: player.name,
          status: phase === "result" ? row?.label ?? "–" : stop ? "gestoppt" : "wartet",
          value: stop ? `${(stop.ms / 1000).toFixed(2)}` : "?",
          tone: phase === "result" ? (row?.valid ? "good" : "bad") : stop ? "done" : "waiting",
        };
      }),
    );
  },
  phone(state, playerId, _players, now, phase) {
    const round = blindRound(state, now);
    const stop = state.roundStops.find((entry) => entry.playerId === playerId && entry.round === round);
    return basePhone("blindstopp", phase, "Blind-Stopp", "Stoppe bei fünf Sekunden. Keine Uhr am Handy.", "tap", {
      hand: "Ein Knopf. Kein Zähler, keine Zahl.",
      detail: `Runde ${round + 1} von ${BLIND_ROUNDS}`,
      disabled: phase !== "task" || Boolean(stop),
      submitted: Boolean(stop),
      status: stop ? "Gestoppt. Warte auf die nächste Runde." : "Fünf Sekunden im Gefühl.",
    });
  },
};

export const FLAGSHIP_MODULES = {
  schleusenwaerter,
  glockentakt,
  basstakt,
  blitzduell,
  blindstopp,
} as const;
