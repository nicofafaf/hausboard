/**
 * Sechs Heilbronn-Spiele für die Partie.
 *
 * Jedes Modul kennt nur seinen eigenen Zustand. Der Server rechnet die
 * Wertung; am TV steht eine eigene Bühne, am Handy eine große Steuerung.
 * Die Punktelogik bleibt bei `scoreCard`/`scoreFlagship`: 8/5/3/2, im Team
 * 5/2, im Duell 8/2, und niemand geht unter zwei Punkten leer aus.
 */
import type {
  FamilyMinigameContext,
  FamilyMinigameEvaluation,
  FamilyMinigameId,
  FamilyMinigameMode,
  FamilyMinigameModule,
  FamilyMinigamePhase,
  FamilyMinigamePhoneTask,
  FamilyMinigamePlayer,
  FamilyMinigameRow,
  FamilyMinigameScene,
  FamilyMinigameTvView,
} from "./types";
import { copy, teamSetup, type TeamSetup } from "./karten-common";
import { scoreFlagship } from "./flagship";

interface BaseState extends TeamSetup {
  playAt: number;
  endsAt: number;
}

function base(context: FamilyMinigameContext): BaseState {
  return { ...teamSetup(context), playAt: context.playAt, endsAt: context.endsAt };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function percent(value: number, max: number): number {
  return clamp((value / Math.max(1, max)) * 100, 0, 100);
}

function sceneTv(
  gameId: FamilyMinigameId,
  phase: FamilyMinigamePhase,
  mode: FamilyMinigameMode,
  headline: string,
  instruction: string,
  detail: string | null,
  scene: FamilyMinigameScene,
  players: FamilyMinigameTvView["players"],
  solution: string | null = null,
): FamilyMinigameTvView {
  return {
    gameId,
    phase,
    kicker: `FamilieParty · ${mode === "team" ? "2 gegen 2" : mode === "duel" ? "Duell" : "Jeder gegen jeden"}`,
    headline,
    instruction,
    detail,
    cells: scene.rows.length
      ? scene.rows.map((row) => ({ label: `${row.name}: ${row.value}`, tone: row.tone === "bad" ? "bad" : row.tone === "good" ? "good" : "idle" }))
      : [{ label: scene.caption, tone: "active" }],
    columns: Math.min(4, Math.max(1, scene.rows.length || 1)),
    players,
    footer: null,
    solution,
    scene,
  };
}

function phone(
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

function core(
  evaluation: FamilyMinigameEvaluation,
  players: FamilyMinigamePlayer[],
  valueOf: (playerId: string) => { value: number; display: string },
  unit: string,
  better: "lower" | "higher",
): void {
  evaluation.coreValues = Object.fromEntries(
    players.map((player) => {
      const value = valueOf(player.id);
      return [player.id, { value: value.value, display: value.display, unit, better }];
    }),
  );
}

/* --------------------------------------------------------------------------
 * 1. Zweirad-Gang (Zweiradmuseum, 30 s, drei Runden)
 * ------------------------------------------------------------------------ */

const ZWEI_ROUNDS = 3;
const ZWEI_ROUND_MS = 10_000;
const ZWEI_BAND = 68;

interface ZweiradState extends BaseState {
  windows: number[];
  shifts: Record<string, { round: number; error: number }[]>;
}

function zweiRound(state: ZweiradState, at: number): number {
  return clamp(Math.floor((at - state.playAt) / ZWEI_ROUND_MS), 0, ZWEI_ROUNDS - 1);
}

function zweiRpm(state: ZweiradState, at: number): number {
  const round = zweiRound(state, at);
  return percent(at - state.playAt - round * ZWEI_ROUND_MS, ZWEI_ROUND_MS);
}

function zweiScore(state: ZweiradState, playerId: string): number {
  const shifts = state.shifts[playerId] ?? [];
  let score = 0;
  for (let round = 0; round < ZWEI_ROUNDS; round += 1) {
    const shift = shifts.find((entry) => entry.round === round);
    score += shift ? Math.max(0, 1_000 - Math.abs(shift.error) / 2) : 0;
  }
  return Math.round(score / ZWEI_ROUNDS);
}

const zweiradGang: FamilyMinigameModule<ZweiradState> = {
  id: "zweirad-gang",
  title: "Zweirad-Gang",
  description: "Drei Gänge im Zweiradmuseum: Schalte, wenn der Zeiger im grünen Band steht.",
  durationMs: 30_000,
  start(context) {
    const windows = Array.from({ length: ZWEI_ROUNDS }, (_, round) =>
      context.playAt + round * ZWEI_ROUND_MS + ZWEI_ROUND_MS * (ZWEI_BAND / 100) + (context.random() - 0.5) * 500,
    );
    return {
      ...base(context),
      windows,
      shifts: Object.fromEntries(context.players.map((player) => [player.id, []])),
    };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "tap") return state;
    if (!(playerId in state.shifts)) return state;
    const round = zweiRound(state, at);
    if (state.shifts[playerId].some((entry) => entry.round === round)) return state;
    const next = copy(state);
    next.shifts[playerId].push({ round, error: Math.round(at - state.windows[round]) });
    return next;
  },
  evaluate(state, players) {
    const rows: FamilyMinigameRow[] = players.map((player) => {
      const shifts = state.shifts[player.id] ?? [];
      const totalError = shifts.reduce((sum, entry) => sum + Math.abs(entry.error), 0);
      return {
        playerId: player.id,
        name: player.name,
        score: zweiScore(state, player.id),
        label: `${shifts.length} von ${ZWEI_ROUNDS} Gängen · ${Math.round(totalError)} ms daneben`,
        valid: shifts.length > 0,
      };
    });
    const evaluation = scoreFlagship(rows, players, state.mode, state.teams);
    const winner = evaluation.rows[0];
    evaluation.solution = winner ? `${winner.name} schaltet am ruhigsten.` : "Kein Gang wurde geschaltet.";
    core(evaluation, players, (id) => {
      const shifts = state.shifts[id] ?? [];
      return {
        value: shifts.reduce((sum, entry) => sum + Math.abs(entry.error), 0),
        display: `${shifts.length} von ${ZWEI_ROUNDS} Gängen`,
      };
    }, "ms", "lower");
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const round = zweiRound(state, now);
    const rpm = zweiRpm(state, now);
    const scene: FamilyMinigameScene = {
      kind: "zweirad",
      headline: phase === "result" ? "Die Straße kommt zur Ruhe." : "Drehzahl im grünen Band",
      caption: phase === "result" ? "Drei Gänge, drei Runden." : "Tippe am Handy, sobald der Zeiger im grünen Band steht.",
      progress: rpm,
      markPercent: ZWEI_BAND,
      roundLabel: `Runde ${round + 1} von ${ZWEI_ROUNDS}`,
      rows: players.map((player) => {
        const shifts = state.shifts[player.id] ?? [];
        const last = shifts[shifts.length - 1];
        const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
        const success = last ? clamp(100 - Math.abs(last.error) / 20, 0, 100) : 0;
        return {
          playerId: player.id,
          name: player.name,
          value: phase === "result" ? `${shifts.length} Gänge` : `Gang ${Math.min(4, 2 + shifts.length)}`,
          status: phase === "result" ? row?.label ?? "–" : last ? `${last.error > 0 ? "+" : ""}${last.error} ms` : "wartet auf das Band",
          tone: phase === "result" ? (row?.valid ? "good" : "bad") : last ? "done" : "waiting",
          percent: success,
        };
      }),
    };
    return sceneTv("zweirad-gang", phase, state.mode, "Zweirad-Gang", "Drei Gänge im Zweiradmuseum. Kein Zähler, nur der Zeiger.", "Im grünen Band schalten; der Weg läuft weiter.", scene, scene.rows, evaluation?.solution ?? null);
  },
  phone(state, playerId, _players, now, phase) {
    const round = zweiRound(state, now);
    const shift = (state.shifts[playerId] ?? []).find((entry) => entry.round === round);
    return phone("zweirad-gang", phase, "Zweirad-Gang", "Schalte, wenn der Zeiger am TV im grünen Band steht.", "tap", {
      hand: "Ein großer Schalter. Ein Tipp pro Gang.",
      tapLabel: "SCHALTEN",
      detail: `Gang ${Math.min(4, 2 + (state.shifts[playerId]?.length ?? 0))} · Runde ${round + 1} von ${ZWEI_ROUNDS}`,
      disabled: phase !== "task" || Boolean(shift),
      submitted: Boolean(shift),
      status: shift ? "Gang geschaltet. Warte auf die nächste Runde." : "Noch nicht schalten.",
    });
  },
};

/* --------------------------------------------------------------------------
 * 2. Schleusen-Wärter (Schleuse Horkheim, 45 s)
 * ------------------------------------------------------------------------ */

const SCHLEUSE_MARK = 68;
const SCHLEUSE_RATE = 17;

interface SchleusePlayer {
  fill: number;
  filling: boolean;
  updatedAt: number;
  holds: number;
}

interface SchleuseState extends BaseState {
  mark: number;
  players: Record<string, SchleusePlayer>;
}

function schleuseSettle(player: SchleusePlayer, at: number): SchleusePlayer {
  if (!player.filling || at <= player.updatedAt) return { ...player, updatedAt: Math.max(player.updatedAt, at) };
  return {
    ...player,
    fill: Math.min(100, player.fill + ((at - player.updatedAt) / 1000) * SCHLEUSE_RATE),
    updatedAt: at,
  };
}

function schleuseLive(state: SchleuseState, playerId: string, at: number): SchleusePlayer {
  return schleuseSettle(state.players[playerId], Math.min(at, state.endsAt));
}

const schleuseWaerter: FamilyMinigameModule<SchleuseState> = {
  id: "schleuse-waerter",
  title: "Schleusen-Wärter",
  description: "Wasser bis zur Marke einlassen: halten, loslassen, nicht überschwappen.",
  durationMs: 45_000,
  start(context) {
    return {
      ...base(context),
      mark: SCHLEUSE_MARK,
      players: Object.fromEntries(
        context.players.map((player) => [player.id, { fill: 0, filling: false, updatedAt: context.playAt, holds: 0 }]),
      ),
    };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "hold" && input.kind !== "release") return state;
    const current = state.players[playerId];
    if (!current) return state;
    const settled = schleuseSettle(current, at);
    const next = copy(state);
    next.players[playerId] = {
      ...settled,
      filling: input.kind === "hold",
      holds: settled.holds + (input.kind === "hold" && !current.filling ? 1 : 0),
    };
    return next;
  },
  evaluate(state, players, now) {
    const rows: FamilyMinigameRow[] = players.map((player) => {
      const live = schleuseLive(state, player.id, now);
      const deviation = live.fill - state.mark;
      const cost = deviation > 0 ? deviation * 3 : Math.abs(deviation);
      return {
        playerId: player.id,
        name: player.name,
        score: Math.round(10_000 - cost * 100),
        label: `${live.fill.toFixed(0)} % · ${Math.abs(deviation).toFixed(0)} % ${deviation > 0 ? "darüber" : "daneben"}`,
        valid: live.holds > 0 && live.fill > 0,
      };
    });
    const evaluation = scoreFlagship(rows, players, state.mode, state.teams);
    const winner = evaluation.rows[0];
    evaluation.solution = winner
      ? `Marke ${state.mark} %: ${winner.name} trifft sie am besten.`
      : `Marke ${state.mark} %: Niemand hat Wasser eingelassen.`;
    core(evaluation, players, (id) => {
      const live = schleuseLive(state, id, now);
      return { value: Math.abs(live.fill - state.mark), display: `${live.fill.toFixed(0)} %` };
    }, "%", "lower");
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const scene: FamilyMinigameScene = {
      kind: "schleuse",
      headline: phase === "result" ? "Die Schleuse steht still." : "Wasser bis zur Marke",
      caption: phase === "result" ? `Marke ${state.mark} % – darüber kostet doppelt.` : "Halten lässt Wasser ein, loslassen stoppt es.",
      progress: percent(now - state.playAt, state.endsAt - state.playAt),
      markPercent: state.mark,
      roundLabel: null,
      rows: players.map((player) => {
        const live = schleuseLive(state, player.id, now);
        const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
        return {
          playerId: player.id,
          name: player.name,
          value: `${live.fill.toFixed(0)} %`,
          status: phase === "result" ? row?.label ?? "–" : live.filling ? "Wasser läuft" : live.holds ? "gestoppt" : "wartet",
          tone: phase === "result" ? (row?.valid ? "good" : "bad") : live.fill > state.mark ? "bad" : live.filling ? "done" : "waiting",
          percent: live.fill,
        };
      }),
    };
    return sceneTv("schleuse-waerter", phase, state.mode, "Schleusen-Wärter", "Wasser bis zur Marke. Ein Zentimeter darüber ist zu viel.", "Marke bei 68 Prozent. Halten und rechtzeitig loslassen.", scene, scene.rows, evaluation?.solution ?? null);
  },
  phone(state, playerId, _players, now, phase) {
    const live = schleuseLive(state, playerId, now);
    return phone("schleuse-waerter", phase, "Schleusen-Wärter", "Halte, um Wasser einzulassen. Lass los, wenn die Marke erreicht ist.", "tap", {
      controls: ["hold", "release"],
      hand: "Daumen auf HALTEN, loslassen zum Stoppen.",
      detail: `Marke ${state.mark} % · dein Stand ${live.fill.toFixed(0)} %`,
      disabled: phase !== "task",
      submitted: false,
      status: live.filling ? "Wasser läuft. Beobachte die Marke am TV." : live.holds ? "Gestoppt. Du kannst weiter dosieren." : "Noch kein Wasser.",
    });
  },
};

/* --------------------------------------------------------------------------
 * 3. Glocken-Takt (Kilianskirche, 30 s, drei Geschwindigkeiten)
 * ------------------------------------------------------------------------ */

const GLOCKEN_PER_TEMPO = 7;
const GLOCKEN_TEMPI = [
  { interval: 1_200, name: "Langsam" },
  { interval: 900, name: "Mittel" },
  { interval: 650, name: "Schnell" },
] as const;

interface GlockenState extends BaseState {
  beats: { at: number; tempo: number }[];
  hits: Record<string, { beat: number; delta: number; at: number }[]>;
}

function glockenBeat(state: GlockenState, at: number): number {
  const index = state.beats.findIndex((beat) => beat.at > at);
  return index < 0 ? state.beats.length : index;
}

const glockenTakt: FamilyMinigameModule<GlockenState> = {
  id: "glocken-takt",
  title: "Glocken-Takt",
  description: "Drei Tempi an der Kilianskirche: Tippe, wenn der Klöppel die Glocke berührt.",
  durationMs: 30_000,
  start(context) {
    const beats: { at: number; tempo: number }[] = [];
    let at = context.playAt + 700;
    GLOCKEN_TEMPI.forEach((tempo, index) => {
      for (let count = 0; count < GLOCKEN_PER_TEMPO; count += 1) {
        beats.push({ at, tempo: index });
        at += tempo.interval;
      }
    });
    const kept = beats.filter((beat) => beat.at < context.endsAt - 150);
    return {
      ...base(context),
      beats: kept,
      hits: Object.fromEntries(context.players.map((player) => [player.id, []])),
    };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "tap") return state;
    if (!(playerId in state.hits)) return state;
    const used = new Set(state.hits[playerId].map((entry) => entry.beat));
    let best = -1;
    let bestDelta = Number.POSITIVE_INFINITY;
    state.beats.forEach((beat, index) => {
      if (used.has(index)) return;
      const delta = Math.abs(at - beat.at);
      if (delta <= 220 && delta < bestDelta) {
        best = index;
        bestDelta = delta;
      }
    });
    if (best < 0) return state;
    const next = copy(state);
    next.hits[playerId].push({ beat: best, delta: Math.round(at - state.beats[best].at), at });
    return next;
  },
  evaluate(state, players) {
    const rows: FamilyMinigameRow[] = players.map((player) => {
      const hits = state.hits[player.id] ?? [];
      const perfect = hits.filter((entry) => Math.abs(entry.delta) <= 70).length;
      const missed = state.beats.length - hits.length;
      return {
        playerId: player.id,
        name: player.name,
        score: hits.length * 1_000 + perfect * 100 - missed * 200,
        label: `${hits.length} von ${state.beats.length} Treffern · ${perfect} perfekt · ${missed} verpasst`,
        valid: hits.length > 0,
      };
    });
    const evaluation = scoreFlagship(rows, players, state.mode, state.teams);
    const winner = evaluation.rows[0];
    evaluation.solution = winner ? `${winner.name} hält den Takt am besten.` : "Keine Glocke wurde getroffen.";
    core(evaluation, players, (id) => {
      const hits = state.hits[id] ?? [];
      return { value: hits.length, display: `${hits.length} Treffer` };
    }, "Treffer", "higher");
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const beat = glockenBeat(state, now);
    const current = state.beats[Math.min(beat, state.beats.length - 1)];
    const next = state.beats[beat] ?? current;
    const swing = current && next ? percent(now - current.at, next.at - current.at) : 100;
    const tempo = current ? GLOCKEN_TEMPI[current.tempo].name : "Aus";
    const scene: FamilyMinigameScene = {
      kind: "glocken",
      headline: phase === "result" ? "Der letzte Schlag verhallt." : "Der Klöppel schwingt",
      caption: phase === "result" ? `${state.beats.length} Schläge in drei Tempi.` : "Tippe genau in dem Moment, in dem der Klöppel die Glocke berührt.",
      progress: swing,
      markPercent: 50,
      roundLabel: `Tempo ${tempo}`,
      rows: players.map((player) => {
        const hits = state.hits[player.id] ?? [];
        const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
        const perfect = hits.filter((entry) => Math.abs(entry.delta) <= 70).length;
        return {
          playerId: player.id,
          name: player.name,
          value: `${hits.length}/${state.beats.length}`,
          status: phase === "result" ? row?.label ?? "–" : `${perfect} perfekt · ${state.beats.length - hits.length} offen`,
          tone: phase === "result" ? (row?.valid ? "good" : "bad") : hits.length > 0 ? "done" : "waiting",
          percent: percent(hits.length, state.beats.length),
        };
      }),
    };
    return sceneTv("glocken-takt", phase, state.mode, "Glocken-Takt", "Drei Geschwindigkeiten, ein Klöppel. Verpasste Schläge zählen mit.", "Langsam, mittel, schnell. Bleib am Klöppel.", scene, scene.rows, evaluation?.solution ?? null);
  },
  phone(_state, _playerId, _players, _now, phase) {
    return phone("glocken-takt", phase, "Glocken-Takt", "Tippe, wenn der Klöppel die Glocke berührt.", "tap", {
      hand: "Ein großer Glockenschalter.",
      tapLabel: "LÄUTEN",
      detail: "Drei Tempi: langsam, mittel, schnell.",
      disabled: phase !== "task",
      status: phase === "task" ? "Achte auf den Berührpunkt am TV." : "",
    });
  },
};

/* --------------------------------------------------------------------------
 * 4. Boot-Parcours (Neckar, 45 s, drei Bahnen)
 * ------------------------------------------------------------------------ */

const BOOT_LANES = 3;
const BOOT_BASE_METERS = 160;
const BOOT_HIT_METERS = 10;

interface BootState extends BaseState {
  debris: { at: number; lane: number }[];
  moves: Record<string, { at: number; lane: number }[]>;
}

function bootLaneAt(state: BootState, playerId: string, at: number): number {
  let lane = 1;
  for (const move of state.moves[playerId] ?? []) {
    if (move.at > at) break;
    lane = move.lane;
  }
  return lane;
}

function bootHitsUntil(state: BootState, playerId: string, at: number): number {
  let lane = 1;
  let index = 0;
  let hits = 0;
  const moves = state.moves[playerId] ?? [];
  for (const debris of state.debris) {
    if (debris.at > at) break;
    while (index < moves.length && moves[index].at <= debris.at) {
      lane = moves[index].lane;
      index += 1;
    }
    if (lane === debris.lane) hits += 1;
  }
  return hits;
}

function bootHits(state: BootState, playerId: string): number {
  return bootHitsUntil(state, playerId, state.endsAt);
}

function bootMeters(state: BootState, playerId: string): number {
  return Math.max(0, BOOT_BASE_METERS - bootHits(state, playerId) * BOOT_HIT_METERS);
}

function bootProgress(state: BootState, playerId: string, at: number): number {
  const time = percent(at - state.playAt, state.endsAt - state.playAt);
  return clamp(time - bootHitsUntil(state, playerId, at) * 4, 0, 100);
}

const bootParcours: FamilyMinigameModule<BootState> = {
  id: "boot-parcours",
  title: "Boot-Parcours",
  description: "Boot durch Treibgut steuern: neigen oder links/rechts tippen, drei Bahnen frei halten.",
  durationMs: 45_000,
  start(context) {
    const debris: { at: number; lane: number }[] = [];
    let index = 0;
    for (let at = context.playAt + 2_000; at < context.endsAt - 1_200; at += 1_650) {
      // Die Bahn wechselt auch bei einem festen Zufallswert durch alle drei Spuren.
      debris.push({
        at,
        lane: (Math.floor(context.random() * BOOT_LANES) + index) % BOOT_LANES,
      });
      index += 1;
    }
    return {
      ...base(context),
      debris,
      moves: Object.fromEntries(context.players.map((player) => [player.id, []])),
    };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "left" && input.kind !== "right") return state;
    if (!(playerId in state.moves)) return state;
    const current = bootLaneAt(state, playerId, at);
    const lane = clamp(current + (input.kind === "left" ? -1 : 1), 0, BOOT_LANES - 1);
    if (lane === current) return state;
    const next = copy(state);
    next.moves[playerId].push({ at, lane });
    return next;
  },
  evaluate(state, players) {
    const rows: FamilyMinigameRow[] = players.map((player) => {
      const hits = bootHits(state, player.id);
      const meters = bootMeters(state, player.id);
      return {
        playerId: player.id,
        name: player.name,
        score: meters,
        label: `${meters} m · ${hits} ${hits === 1 ? "Berührung" : "Berührungen"}`,
        valid: (state.moves[player.id]?.length ?? 0) > 0,
      };
    });
    const evaluation = scoreFlagship(rows, players, state.mode, state.teams);
    const winner = evaluation.rows[0];
    evaluation.solution = winner ? `${winner.name} bringt das Boot am weitesten.` : "Kein Boot hat abgelegt.";
    core(evaluation, players, (id) => ({ value: bootMeters(state, id), display: `${bootMeters(state, id)} m` }), "m", "higher");
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const scene: FamilyMinigameScene = {
      kind: "boot",
      headline: phase === "result" ? "Das Boot liegt am Steg." : "Treibgut auf drei Bahnen",
      caption: phase === "result" ? "Jede Berührung kostet ein Stück Weg." : "Neige das Handy oder tippe links und rechts.",
      progress: percent(now - state.playAt, state.endsAt - state.playAt),
      roundLabel: `${state.debris.length} Hindernisse`,
      hazards: state.debris
        .filter((debris) => debris.at >= now && debris.at <= state.endsAt)
        .slice(0, 14)
        .map((debris, index) => ({
          id: `hazard:${index}:${debris.at}`,
          lane: debris.lane,
          percent: clamp(100 - percent(debris.at - now, state.endsAt - now), 2, 98),
        })),
      rows: players.map((player) => {
        const hits = bootHits(state, player.id);
        const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
        const lane = bootLaneAt(state, player.id, Math.min(now, state.endsAt));
        return {
          playerId: player.id,
          name: player.name,
          value: phase === "result" ? `${bootMeters(state, player.id)} m` : `${Math.round(bootProgress(state, player.id, now))} %`,
          status: phase === "result" ? row?.label ?? "–" : `Bahn ${lane + 1} · ${bootHitsUntil(state, player.id, now)} Kontakt`,
          tone: phase === "result" ? (row?.valid ? "good" : "bad") : bootHitsUntil(state, player.id, now) > 0 ? "bad" : "done",
          percent: phase === "result" ? percent(bootMeters(state, player.id), BOOT_BASE_METERS) : bootProgress(state, player.id, now),
          lane,
        };
      }),
    };
    return sceneTv("boot-parcours", phase, state.mode, "Boot-Parcours", "Drei Bahnen, ein Boot. Jede Berührung kostet ein Stück Weg.", "Treibgut kommt von vorn; wechsle rechtzeitig die Bahn.", scene, scene.rows, evaluation?.solution ?? null);
  },
  phone(state, playerId, _players, now, phase) {
    const lane = bootLaneAt(state, playerId, now);
    return phone("boot-parcours", phase, "Boot-Parcours", "Neige das Handy oder tippe links und rechts.", "steer", {
      hand: "Zwei große Tippfelder als Ersatz für den Lagesensor.",
      detail: `Bahn ${lane + 1} von ${BOOT_LANES} · ${bootHitsUntil(state, playerId, now)} ${bootHitsUntil(state, playerId, now) === 1 ? "Berührung" : "Berührungen"}`,
      disabled: phase !== "task",
      status: phase === "task" ? "Treibgut im Blick. Eine Bahn pro Tipp." : "",
    });
  },
};

/* --------------------------------------------------------------------------
 * 5. Turm-Blick (Neckarturm, 30 s, fünf Runden)
 * ------------------------------------------------------------------------ */

const TURM_ROUNDS = 5;
const TURM_ROUND_MS = 6_000;

const TURM_ORTE = [
  {
    id: "heilbronn",
    label: "Heilbronn",
    image: { src: "/images/wo-liegt-was/places/local-heilbronn.jpg", alt: "Blick über Heilbronn" },
  },
  {
    id: "neckarsulm",
    label: "Neckarsulm",
    image: { src: "/images/wo-liegt-was/places/local-neckarsulm.jpg", alt: "Blick über Neckarsulm" },
  },
  {
    id: "horkheim",
    label: "Horkheim",
    image: { src: "/images/wo-liegt-was/places/local-horkheim.jpg", alt: "Blick über Horkheim" },
  },
  {
    id: "bad-wimpfen",
    label: "Bad Wimpfen",
    image: { src: "/images/wo-liegt-was/places/local-bad-wimpfen.jpg", alt: "Blick über Bad Wimpfen" },
  },
] as const;

interface TurmState extends BaseState {
  order: string[][];
  answers: Record<string, { round: number; choice: string; at: number }[]>;
}

function turmRound(state: TurmState, at: number): number {
  return clamp(Math.floor((at - state.playAt) / TURM_ROUND_MS), 0, TURM_ROUNDS - 1);
}

function turmTarget(state: TurmState, round: number): string {
  return state.order[round]?.[0] ?? TURM_ORTE[0].id;
}

const turmBlick: FamilyMinigameModule<TurmState> = {
  id: "turm-blick",
  title: "Turm-Blick",
  description: "Fünf Aussichten, vier Bilder am Handy: Erkenne den Ort, der am TV zu sehen ist.",
  durationMs: 30_000,
  start(context) {
    const order = Array.from({ length: TURM_ROUNDS }, () => {
      const ids = TURM_ORTE.map((ort) => ort.id);
      for (let index = ids.length - 1; index > 0; index -= 1) {
        const swap = Math.min(index, Math.floor(context.random() * (index + 1)));
        [ids[index], ids[swap]] = [ids[swap], ids[index]];
      }
      return ids;
    });
    return {
      ...base(context),
      order,
      answers: Object.fromEntries(context.players.map((player) => [player.id, []])),
    };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "choice") return state;
    if (!(playerId in state.answers)) return state;
    const round = turmRound(state, at);
    if (state.answers[playerId].some((entry) => entry.round === round)) return state;
    const choice = String(input.value ?? "");
    if (!TURM_ORTE.some((ort) => ort.id === choice)) return state;
    const next = copy(state);
    next.answers[playerId].push({ round, choice, at });
    return next;
  },
  evaluate(state, players) {
    const rows: FamilyMinigameRow[] = players.map((player) => {
      const answers = state.answers[player.id] ?? [];
      let correct = 0;
      let bonus = 0;
      for (const answer of answers) {
        if (answer.choice !== turmTarget(state, answer.round)) continue;
        correct += 1;
        const roundStart = state.playAt + answer.round * TURM_ROUND_MS;
        bonus += Math.max(0, 500 - (answer.at - roundStart));
      }
      return {
        playerId: player.id,
        name: player.name,
        score: correct * 1_000 + bonus,
        label: `${correct} von ${TURM_ROUNDS} Orten erkannt`,
        valid: answers.length > 0,
      };
    });
    const evaluation = scoreFlagship(rows, players, state.mode, state.teams);
    const winner = evaluation.rows[0];
    evaluation.solution = winner ? `${winner.name} erkennt die Aussicht am schnellsten.` : "Keine Aussicht erkannt.";
    core(evaluation, players, (id) => {
      const answers = state.answers[id] ?? [];
      const correct = answers.filter((entry) => entry.choice === turmTarget(state, entry.round)).length;
      return { value: correct, display: `${correct} von ${TURM_ROUNDS}` };
    }, "Orte", "higher");
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const round = turmRound(state, now);
    const targetId = turmTarget(state, round);
    const target = TURM_ORTE.find((ort) => ort.id === targetId) ?? TURM_ORTE[0];
    const scene: FamilyMinigameScene = {
      kind: "turm",
      headline: phase === "result" ? "Die Aussicht bleibt." : "Welcher Ort ist zu sehen?",
      caption: phase === "result" ? "Fünf Aussichten aus dem Neckarturm." : "Vier Bilder am Handy, eines passt zur Aussicht.",
      progress: percent(now - state.playAt - round * TURM_ROUND_MS, TURM_ROUND_MS),
      roundLabel: `Runde ${round + 1} von ${TURM_ROUNDS}`,
      image: target.image,
      rows: players.map((player) => {
        const answers = state.answers[player.id] ?? [];
        const answered = answers.find((entry) => entry.round === round);
        const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
        const correct = answers.filter((entry) => entry.choice === turmTarget(state, entry.round)).length;
        return {
          playerId: player.id,
          name: player.name,
          value: `${correct}/${TURM_ROUNDS}`,
          status: phase === "result" ? row?.label ?? "–" : answered ? "gewählt" : "schaut",
          tone: phase === "result" ? (row?.valid ? "good" : "bad") : answered ? "done" : "waiting",
          percent: percent(correct, TURM_ROUNDS),
        };
      }),
    };
    return sceneTv("turm-blick", phase, state.mode, "Turm-Blick", "Fünf Runden, vier Bilder am Handy. Ein Ort passt zur Aussicht.", "Die Bilder wechseln mit jeder Runde.", scene, scene.rows, evaluation?.solution ?? null);
  },
  phone(state, playerId, _players, now, phase) {
    const round = turmRound(state, now);
    const answered = (state.answers[playerId] ?? []).find((entry) => entry.round === round);
    return phone("turm-blick", phase, "Turm-Blick", "Welcher Ort ist am TV zu sehen?", "choice", {
      options: (state.order[round] ?? []).map((id) => {
        const ort = TURM_ORTE.find((entry) => entry.id === id) ?? TURM_ORTE[0];
        return { id: ort.id, label: ort.label, image: ort.image };
      }),
      columns: 2,
      detail: `Runde ${round + 1} von ${TURM_ROUNDS}`,
      disabled: phase !== "task" || Boolean(answered),
      submitted: Boolean(answered),
      status: answered ? "Gewählt. Warte auf die nächste Aussicht." : "Vier Bilder, ein Ort.",
    });
  },
};

/* --------------------------------------------------------------------------
 * 6. Labor-Mix (experimenta, 40 s, vier Aufgaben)
 * ------------------------------------------------------------------------ */

const LABOR_ROUNDS = 4;
const LABOR_ROUND_MS = 10_000;
const LABOR_TASKS = [
  { a: 7, b: 3 },
  { a: 2, b: 8 },
  { a: 5, b: 5 },
  { a: 9, b: 1 },
] as const;

interface LaborState extends BaseState {
  answers: Record<string, { round: number; a: number; b: number; at: number }[]>;
}

function laborRound(state: LaborState, at: number): number {
  return clamp(Math.floor((at - state.playAt) / LABOR_ROUND_MS), 0, LABOR_ROUNDS - 1);
}

function laborColor(a: number, b: number): string {
  const hue = 205 - a * 9 + b * 12;
  return `hsl(${clamp(hue, 0, 360)} 82% 52%)`;
}

function laborDistance(a: number, b: number, target: { a: number; b: number }): number {
  return Math.abs(a - target.a) + Math.abs(b - target.b);
}

function laborScore(state: LaborState, playerId: string): number {
  const answers = state.answers[playerId] ?? [];
  let total = 0;
  for (let round = 0; round < LABOR_ROUNDS; round += 1) {
    const answer = answers.find((entry) => entry.round === round);
    total += answer ? laborDistance(answer.a, answer.b, LABOR_TASKS[round]) : 20;
  }
  return Math.round(10_000 - total * 200);
}

const laborMix: FamilyMinigameModule<LaborState> = {
  id: "labor-mix",
  title: "Labor-Mix",
  description: "Vier Farben im experimenta: Mische Gelb und Blau mit zwei Schiebern zur Zielfarbe.",
  durationMs: 40_000,
  start(context) {
    return {
      ...base(context),
      answers: Object.fromEntries(context.players.map((player) => [player.id, []])),
    };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "mix") return state;
    if (!(playerId in state.answers)) return state;
    const round = laborRound(state, at);
    if (state.answers[playerId].some((entry) => entry.round === round)) return state;
    const a = clamp(Math.round(Number(input.value ?? 0)), 0, 10);
    const b = clamp(Math.round(Number(input.index ?? 0)), 0, 10);
    const next = copy(state);
    next.answers[playerId].push({ round, a, b, at });
    return next;
  },
  evaluate(state, players) {
    const rows: FamilyMinigameRow[] = players.map((player) => {
      const answers = state.answers[player.id] ?? [];
      const total = answers.reduce(
        (sum, entry) => sum + laborDistance(entry.a, entry.b, LABOR_TASKS[entry.round]),
        0,
      ) + Math.max(0, LABOR_ROUNDS - answers.length) * 20;
      const exact = answers.filter((entry) => laborDistance(entry.a, entry.b, LABOR_TASKS[entry.round]) === 0).length;
      return {
        playerId: player.id,
        name: player.name,
        score: laborScore(state, player.id),
        label: `${exact} genau · ${answers.length} von ${LABOR_ROUNDS} gemischt`,
        valid: answers.length > 0,
      };
    });
    const evaluation = scoreFlagship(rows, players, state.mode, state.teams);
    const winner = evaluation.rows[0];
    evaluation.solution = winner ? `${winner.name} trifft die Zielfarbe am genauesten.` : "Keine Mischung abgegeben.";
    core(evaluation, players, (id) => {
      const answers = state.answers[id] ?? [];
      const distance = answers.reduce(
        (sum, entry) => sum + laborDistance(entry.a, entry.b, LABOR_TASKS[entry.round]),
        0,
      );
      return { value: distance, display: `${answers.length} von ${LABOR_ROUNDS} gemischt` };
    }, "Stufen", "lower");
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const round = laborRound(state, now);
    const target = LABOR_TASKS[round];
    const scene: FamilyMinigameScene = {
      kind: "labor",
      headline: phase === "result" ? "Die Mischung steht." : "Zwei Farben, ein Ziel",
      caption: phase === "result" ? "Vier Aufgaben im experimenta." : "Stelle beide Schieber auf die Zielfarbe.",
      progress: percent(now - state.playAt - round * LABOR_ROUND_MS, LABOR_ROUND_MS),
      roundLabel: `Aufgabe ${round + 1} von ${LABOR_ROUNDS}`,
      targetColor: laborColor(target.a, target.b),
      rows: players.map((player) => {
        const answer = (state.answers[player.id] ?? []).find((entry) => entry.round === round);
        const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
        const distance = answer ? laborDistance(answer.a, answer.b, target) : 99;
        return {
          playerId: player.id,
          name: player.name,
          value: answer ? `Gelb ${answer.a} · Blau ${answer.b}` : "–",
          status: phase === "result" ? row?.label ?? "–" : answer ? (distance === 0 ? "genau getroffen" : `${distance} Stufen daneben`) : "mischt noch",
          tone: phase === "result" ? (row?.valid ? "good" : "bad") : answer ? (distance === 0 ? "good" : "done") : "waiting",
          percent: answer ? clamp(100 - distance * 10, 0, 100) : 0,
          color: answer ? laborColor(answer.a, answer.b) : undefined,
        };
      }),
    };
    return sceneTv("labor-mix", phase, state.mode, "Labor-Mix", "Gelb und Blau zur Zielfarbe mischen. Vier Aufgaben, zwei Schieber.", "Die Zielfarbe steht am TV; die Schieber stehen am Handy.", scene, scene.rows, evaluation?.solution ?? null);
  },
  phone(state, playerId, _players, now, phase) {
    const round = laborRound(state, now);
    const answer = (state.answers[playerId] ?? []).find((entry) => entry.round === round);
    const target = LABOR_TASKS[round];
    return phone("labor-mix", phase, "Labor-Mix", "Mische Gelb und Blau zur Zielfarbe.", "mix", {
      detail: `Ziel: Gelb ${target.a} · Blau ${target.b}`,
      mixTarget: { a: target.a, b: target.b, color: laborColor(target.a, target.b) },
      disabled: phase !== "task" || Boolean(answer),
      submitted: Boolean(answer),
      status: answer ? `Gemischt: Gelb ${answer.a}, Blau ${answer.b}.` : "Beide Schieber einstellen, dann mischen.",
    });
  },
};

export const HEILBRONN_MODULES = {
  "zweirad-gang": zweiradGang,
  "schleuse-waerter": schleuseWaerter,
  "glocken-takt": glockenTakt,
  "boot-parcours": bootParcours,
  "turm-blick": turmBlick,
  "labor-mix": laborMix,
} as const;

/** Nur für Tests und die Übersicht: die sechs neuen IDs in fester Reihenfolge. */
export const HEILBRONN_IDS = Object.keys(HEILBRONN_MODULES) as (keyof typeof HEILBRONN_MODULES)[];
