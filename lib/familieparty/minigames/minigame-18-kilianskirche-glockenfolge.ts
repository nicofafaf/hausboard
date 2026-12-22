/**
 * Karte 18 · Kilianskirche: Glockenfolge (Heilbronn Mitte, 14 s, Muster B).
 *
 * Vier Glocken, aufgeteilt auf zwei Handys: Jede Person sieht und bedient nur
 * ihre eigenen Glocken. Am TV läuft die Folge mit – jede Glocke hat zusätzlich
 * eine sichtbare Note und blinkt kurz auf. Damit ist die Karte auch ohne Ton
 * und bei stumm geschaltetem TV lösbar; die Wertung hängt an keiner Tonausgabe.
 *
 * Ein Schritt dauert 700 ms und liegt damit über den geforderten 600 ms.
 * Gewertet wird die längste gemeinsam fehlerfrei mitgetippte Folge.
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
  teamSetup,
  type TeamSetup,
} from "./karten-common";

export const GLOCKEN_TAKT_MS = 700;
export const GLOCKEN_ANZAHL = 4;
/** Sichtbares Zeichen je Glocke – der Ersatz für den Ton. */
export const GLOCKEN_NOTEN = ["●", "▲", "■", "◆"] as const;
export const GLOCKEN_VORLAUF_MS = 120;
export const GLOCKEN_NACHLAUF_MS = 280;

interface Schlag {
  at: number;
  bell: number;
}

interface TeamGlocken {
  members: string[];
  schlaege: Schlag[];
  taps: { playerId: string; bell: number; at: number }[];
}

interface GlockenState extends TeamSetup {
  playAt: number;
  endsAt: number;
  teamsData: Record<string, TeamGlocken>;
}

export function glockenTeamOf(state: TeamSetup, playerId: string): string {
  return state.teams[playerId] ?? playerId;
}

/** Wer welche Glocke bedient: reihum über die sortierten Mitglieder. */
export function glockenBesitzer(members: string[], bell: number): string {
  return members[bell % Math.max(1, members.length)] ?? members[0] ?? "";
}

export function glockenMeine(members: string[], playerId: string): number[] {
  if (members.length === 0) return [];
  const index = members.indexOf(playerId);
  if (index < 0) return [];
  return Array.from({ length: GLOCKEN_ANZAHL }, (_, bell) => bell).filter(
    (bell) => bell % members.length === index,
  );
}

export interface GlockenSerie {
  best: number;
  current: number;
  gespielt: number;
}

/** Spielt die Schläge gegen die gespeicherten Tipps nach. */
export function glockenSerie(data: TeamGlocken): GlockenSerie {
  const taps = [...data.taps].filter((tap) => data.members.includes(tap.playerId)).sort((a, b) => a.at - b.at);
  const verbraucht = new Set<number>();
  let best = 0;
  let serie = 0;
  let gespielt = 0;
  for (const schlag of data.schlaege) {
    const besitzer = glockenBesitzer(data.members, schlag.bell);
    const treffer = taps.findIndex(
      (tap, index) =>
        !verbraucht.has(index) &&
        tap.playerId === besitzer &&
        tap.bell === schlag.bell &&
        tap.at >= schlag.at - GLOCKEN_VORLAUF_MS &&
        tap.at <= schlag.at + GLOCKEN_NACHLAUF_MS,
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

const kilianskircheGlockenfolge: FamilyMinigameModule<GlockenState> = {
  id: "karte-18-kilianskirche-glockenfolge",
  title: "Kilianskirche: Glockenfolge",
  description: "Vier Glocken auf zwei Handys: Tippt die Folge gemeinsam im Takt nach.",
  durationMs: 14_000,
  start(context) {
    const teamIds = [...new Set(context.players.map((player) => context.teams[player.id] ?? player.id))];
    const teamsData: Record<string, TeamGlocken> = {};
    for (const team of teamIds) {
      const members = context.players
        .filter((player) => (context.teams[player.id] ?? player.id) === team)
        .map((player) => player.id)
        .sort();
      const schlaege: Schlag[] = [];
      const schritte = Math.floor((context.endsAt - context.playAt) / GLOCKEN_TAKT_MS);
      for (let index = 0; index <= schritte; index += 1) {
        schlaege.push({
          at: context.playAt + index * GLOCKEN_TAKT_MS,
          bell: Math.floor(context.random() * GLOCKEN_ANZAHL) % GLOCKEN_ANZAHL,
        });
      }
      teamsData[team] = { members, schlaege, taps: [] };
    }
    return { ...teamSetup(context), playAt: context.playAt, endsAt: context.endsAt, teamsData };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "choice") return state;
    if (at < state.playAt || at > state.endsAt) return state;
    const bell = Number(input.value);
    if (!Number.isInteger(bell) || bell < 0 || bell >= GLOCKEN_ANZAHL) return state;
    const team = glockenTeamOf(state, playerId);
    const data = state.teamsData[team];
    if (!data || !data.members.includes(playerId)) return state;
    if (!glockenMeine(data.members, playerId).includes(bell)) return state;
    if (data.taps.length > 400) return state;
    const next = copy(state);
    next.teamsData[team].taps.push({ playerId, bell, at });
    return next;
  },
  evaluate(state, players) {
    const rows: FamilyMinigameRow[] = players.map((player) => {
      const data = state.teamsData[glockenTeamOf(state, player.id)];
      const serie = data ? glockenSerie(data) : { best: 0, current: 0, gespielt: 0 };
      return {
        playerId: player.id,
        name: player.name,
        score: serie.best * 1_000 + serie.gespielt,
        label: `${serie.best} in Folge · ${serie.gespielt} Glocken`,
        valid: serie.gespielt > 0,
      };
    });
    const evaluation: FamilyMinigameEvaluation = scoreCard(rows, players, state.mode, state.teams);
    evaluation.coreValues = Object.fromEntries(
      rows.map((row) => {
        const data = state.teamsData[glockenTeamOf(state, row.playerId)];
        const serie = data ? glockenSerie(data) : { best: 0, current: 0, gespielt: 0 };
        return [
          row.playerId,
          {
            value: serie.best,
            display: row.valid ? `${serie.best} Glocken in Folge` : "keine Glocke",
            unit: "Glocken",
            better: "higher" as const,
            recordEligible: row.valid,
          },
        ];
      }),
    );
    evaluation.solution = "Jede Glocke gehört einem Handy: Nur wer dran ist, darf tippen.";
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const teamIds = [...new Set(players.map((player) => glockenTeamOf(state, player.id)))];
    const serie = teamIds.map((team) => {
      const data = state.teamsData[team];
      const names = (data?.members ?? [])
        .map((id) => players.find((player) => player.id === id)?.name ?? id)
        .join(" & ");
      return { team, names, serie: data ? glockenSerie(data) : { best: 0, current: 0, gespielt: 0 } };
    });
    const fuehrend = [...serie].sort((a, b) => b.serie.best - a.serie.best)[0];
    const data = fuehrend ? state.teamsData[fuehrend.team] : undefined;
    const schritt = Math.max(0, Math.floor((now - state.playAt) / GLOCKEN_TAKT_MS));
    const schlag = data?.schlaege[Math.min(schritt, (data?.schlaege.length ?? 1) - 1)];
    const cells = Array.from({ length: GLOCKEN_ANZAHL }, (_, bell) => {
      const besitzer = data ? glockenBesitzer(data.members, bell) : "";
      const name = players.find((player) => player.id === besitzer)?.name ?? "–";
      return {
        label: `${GLOCKEN_NOTEN[bell]} Glocke ${bell + 1} · ${name}`,
        tone: phase === "result" ? ("good" as const) : schlag?.bell === bell ? ("active" as const) : ("idle" as const),
      };
    });
    return cardTv(
      "karte-18-kilianskirche-glockenfolge",
      phase,
      "Kilianskirche: Glockenfolge",
      phase === "result" ? "Der letzte Schlag ist verklungen." : schlag ? `Jetzt: ${GLOCKEN_NOTEN[schlag.bell]} Glocke ${schlag.bell + 1}` : "Gleich läuten die Glocken.",
      `Takt ${GLOCKEN_TAKT_MS} ms · ${serie.map((entry) => `${entry.names}: ${entry.serie.best}`).join(" · ")}`,
      cells,
      GLOCKEN_ANZAHL,
      players.map((player) => {
        const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
        const meine = state.teamsData[glockenTeamOf(state, player.id)];
        const eigene = meine ? glockenMeine(meine.members, player.id) : [];
        return {
          playerId: player.id,
          name: player.name,
          status: phase === "result" ? row?.label ?? "–" : eigene.length > 0 ? `Glocken ${eigene.map((bell) => bell + 1).join(", ")}` : "schaut zu",
          tone: phase === "result"
            ? row?.valid
              ? ("good" as const)
              : ("bad" as const)
            : ("waiting" as const),
        };
      }),
    );
  },
  phone(state, playerId, _players, _now, phase) {
    const team = glockenTeamOf(state, playerId);
    const data = state.teamsData[team];
    const eigene = data ? glockenMeine(data.members, playerId) : [];
    return cardPhone(
      "karte-18-kilianskirche-glockenfolge",
      phase,
      "Kilianskirche: Glockenfolge",
      "Tippe deine Glocke, wenn sie am TV aufblinkt.",
      "choice",
      {
        options: eigene.map((bell) => ({ id: String(bell), label: `${GLOCKEN_NOTEN[bell]} Glocke ${bell + 1}` })),
        columns: 2,
        detail:
          eigene.length > 0
            ? `Deine Glocken: ${eigene.map((bell) => bell + 1).join(" und ")} · Takt ${GLOCKEN_TAKT_MS} ms`
            : "Du hast in dieser Runde keine eigene Glocke.",
        disabled: phase !== "task" || eigene.length === 0,
        status:
          eigene.length > 0
            ? "Die Note am TV zeigt, welche Glocke dran ist – auch ohne Ton."
            : "Schau zu und hilf mit Zurufen.",
      },
    );
  },
};

export default kilianskircheGlockenfolge;
