/**
 * Karte 13 · Neckarsteg: Doppelpass (Neckar, 12 s, Muster C).
 *
 * Der Ball läuft im Takt zwischen den beiden Personen eines Teams hin und her.
 * Wer im Takt tippt, spielt weiter; wer zu spät oder gar nicht tippt, lässt
 * ihn fallen und die Serie beginnt neu. Gewertet wird die längste Serie.
 *
 * Der Takt liegt bei 800 ms und damit über den geforderten 600 ms. Die
 * Auswertung spielt die Schläge gegen die gespeicherten Tipps nach; so bleibt
 * die Wertung serverseitig und ohne Timer im Modul.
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
  teamMembersOf,
  teamRoleOf,
  teamSetup,
  type TeamSetup,
} from "./karten-common";

export const DOPPELPASS_TAKT_MS = 800;
/** Ein Tipp zählt von 250 ms vor bis 350 ms nach dem Schlag. */
export const DOPPELPASS_VORLAUF_MS = 250;
export const DOPPELPASS_NACHLAUF_MS = 350;

interface PassTap {
  playerId: string;
  at: number;
}

interface PassState extends TeamSetup {
  playAt: number;
  endsAt: number;
  players: string[];
  taps: PassTap[];
}

export interface Schlag {
  at: number;
  playerId: string;
}

/** Schläge eines Teams: abwechselnd, beginnend bei der ersten Person. */
export function doppelpassSchlaege(state: PassState, members: string[]): Schlag[] {
  const schlaege: Schlag[] = [];
  if (members.length === 0) return schlaege;
  const schritte = Math.floor((state.endsAt - state.playAt) / DOPPELPASS_TAKT_MS);
  for (let index = 0; index <= schritte; index += 1) {
    schlaege.push({
      at: state.playAt + index * DOPPELPASS_TAKT_MS,
      playerId: members[index % members.length],
    });
  }
  return schlaege;
}

/** Beste und aktuelle Serie eines Teams aus den gespeicherten Tipps. */
export function doppelpassSerie(
  state: PassState,
  members: string[],
): { best: number; current: number; gespielt: number } {
  const schlaege = doppelpassSchlaege(state, members);
  const taps = state.taps
    .filter((tap) => members.includes(tap.playerId))
    .sort((a, b) => a.at - b.at);
  const verbraucht = new Set<number>();
  let best = 0;
  let serie = 0;
  let gespielt = 0;
  for (const schlag of schlaege) {
    const treffer = taps.findIndex(
      (tap, index) =>
        !verbraucht.has(index) &&
        tap.playerId === schlag.playerId &&
        tap.at >= schlag.at - DOPPELPASS_VORLAUF_MS &&
        tap.at <= schlag.at + DOPPELPASS_NACHLAUF_MS,
    );
    if (treffer >= 0) {
      verbraucht.add(treffer);
      serie += 1;
      gespielt += 1;
      best = Math.max(best, serie);
    } else {
      serie = 0;
    }
  }
  return { best, current: serie, gespielt };
}

const neckarstegDoppelpass: FamilyMinigameModule<PassState> = {
  id: "karte-13-neckarsteg-doppelpass",
  title: "Neckarsteg: Doppelpass",
  description: "Der Ball läuft im Takt zwischen euch: Tippt abwechselnd, sonst fällt er.",
  durationMs: 12_000,
  start(context) {
    return {
      ...teamSetup(context),
      playAt: context.playAt,
      endsAt: context.endsAt,
      players: context.players.map((player) => player.id),
      taps: [],
    };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "tap") return state;
    if (at < state.playAt || at > state.endsAt) return state;
    if (!state.players.includes(playerId)) return state;
    if (state.taps.length > 200) return state;
    return { ...copy(state), taps: [...state.taps, { playerId, at }] };
  },
  evaluate(state, players) {
    const rows: FamilyMinigameRow[] = players.map((player) => {
      const members = teamMembersOf(state.teams, player.id);
      const { best, gespielt } = doppelpassSerie(state, members);
      return {
        playerId: player.id,
        name: player.name,
        score: best * 1_000 + gespielt,
        label: `${best} in Folge · ${gespielt} Pässe`,
        valid: gespielt > 0,
      };
    });
    const evaluation: FamilyMinigameEvaluation = scoreCard(rows, players, state.mode, state.teams);
    evaluation.coreValues = Object.fromEntries(
      rows.map((row) => {
        const members = teamMembersOf(state.teams, row.playerId);
        const { best } = doppelpassSerie(state, members);
        return [
          row.playerId,
          {
            value: best,
            display: row.valid ? `${best} Pässe in Folge` : "kein Pass",
            unit: "Pässe",
            better: "higher" as const,
            recordEligible: row.valid,
          },
        ];
      }),
    );
    evaluation.solution = "Ein Tipp daneben oder zu spät und die Serie beginnt von vorn.";
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const teams = [...new Set(players.map((player) => state.teams[player.id] ?? player.id))];
    const serie = teams.map((team) => {
      const members = players.filter((player) => (state.teams[player.id] ?? player.id) === team);
      return {
        members,
        best: doppelpassSerie(state, members.map((player) => player.id)).best,
        label: `${members.map((player) => player.name).join(" & ")}: ${doppelpassSerie(state, members.map((player) => player.id)).best}`,
      };
    });
    // Am TV steht das Team, das gerade führt – der Ball ist dort unterwegs.
    const fuehrend = [...serie].sort((a, b) => b.best - a.best)[0];
    const members = fuehrend?.members ?? players.slice(0, 2);
    const naechster = Math.max(0, Math.floor((now - state.playAt) / DOPPELPASS_TAKT_MS));
    const amZug = members.length > 0 ? members[naechster % members.length].id : "";
    const name = members.find((player) => player.id === amZug)?.name ?? "niemand";
    return cardTv(
      "karte-13-neckarsteg-doppelpass",
      phase,
      "Neckarsteg: Doppelpass",
      phase === "result" ? "Der Ball ruht." : `Ball bei ${name}`,
      `Takt ${DOPPELPASS_TAKT_MS} ms · ${serie.map((entry) => entry.label).join(" · ")}`,
      [
        { label: members[0]?.name ?? "–", tone: "idle" },
        { label: "Ball", tone: "active" },
        { label: members[1]?.name ?? "–", tone: "idle" },
      ],
      3,
      players.map((player) => {
        const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
        return {
          playerId: player.id,
          name: player.name,
          status: phase === "result" ? row?.label ?? "–" : player.id === amZug ? "am Ball" : "wartet",
          tone: phase === "result"
            ? row?.valid
              ? ("good" as const)
              : ("bad" as const)
            : player.id === amZug
              ? ("done" as const)
              : ("waiting" as const),
        };
      }),
    );
  },
  phone(state, playerId, _players, now, phase) {
    const { role, members } = teamRoleOf(state.teams, playerId);
    const naechster = Math.max(0, Math.floor((now - state.playAt) / DOPPELPASS_TAKT_MS));
    const amZug = members.length > 0 ? members[naechster % members.length] : playerId;
    const dran = amZug === playerId;
    return cardPhone("karte-13-neckarsteg-doppelpass", phase, "Neckarsteg: Doppelpass", "Tippt euch den Ball im Takt zu.", "tap", {
      hand: "Im Takt tippen, nicht hetzen.",
      detail: `Takt ${DOPPELPASS_TAKT_MS} ms · ${role === "solo" ? "beide Rollen bei dir" : "abwechselnd"}`,
      submitted: false,
      disabled: phase !== "task" || now > state.endsAt,
      status: phase === "result" ? "Vorbei." : dran ? "Du bist dran – jetzt tippen." : "Warte auf den Rückpass.",
    });
  },
};

export default neckarstegDoppelpass;
