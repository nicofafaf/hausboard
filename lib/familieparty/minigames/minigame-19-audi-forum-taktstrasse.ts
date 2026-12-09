/**
 * Karte 19 · Audi Forum: Taktstraße (Neckarsulm, 12 s, Muster B).
 *
 * Fließband mit Metronom: Im Takt tippen, dann sitzen die Teile. Zu früh oder
 * zu spät ist Ausschuss. Am TV läuft der Takt als Puls mit – ein Feld leuchtet
 * kurz auf, nicht nur eine Zahl. Jedes Handy hat eine eigene Fläche.
 *
 * Gewertet werden die fehlerfreien Takte des Teams: Ein Takt zählt, wenn
 * mindestens eine Person des Teams ihn trifft.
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

export const TAKT_MS = 750;
export const TAKT_FENSTER_MS = 180;
export const TAKT_PULS_MS = 140;

interface TaktState extends TeamSetup {
  playAt: number;
  endsAt: number;
  takte: number[];
  taps: { playerId: string; at: number }[];
}

export function taktTeamOf(state: TeamSetup, playerId: string): string {
  return state.teams[playerId] ?? playerId;
}

export function taktListe(playAt: number, endsAt: number): number[] {
  const takte: number[] = [];
  for (let at = playAt + TAKT_MS; at <= endsAt; at += TAKT_MS) takte.push(at);
  return takte;
}

export interface TaktErgebnis {
  treffer: number;
  ausschuss: number;
}

/** Fehlerfreie Takte und Ausschuss eines Teams. */
export function taktErgebnis(state: TaktState, members: string[]): TaktErgebnis {
  const taps = state.taps.filter((tap) => members.includes(tap.playerId));
  let treffer = 0;
  let ausschuss = 0;
  for (const tap of taps) {
    if (state.takte.some((takt) => Math.abs(tap.at - takt) <= TAKT_FENSTER_MS)) continue;
    ausschuss += 1;
  }
  for (const takt of state.takte) {
    if (taps.some((tap) => Math.abs(tap.at - takt) <= TAKT_FENSTER_MS)) treffer += 1;
  }
  return { treffer, ausschuss };
}

const audiForumTaktstrasse: FamilyMinigameModule<TaktState> = {
  id: "karte-19-audi-forum-taktstrasse",
  title: "Audi Forum: Taktstraße",
  description: "Im Takt tippen, damit die Teile sitzen. Zu früh oder zu spät ist Ausschuss.",
  durationMs: 12_000,
  start(context) {
    return {
      ...teamSetup(context),
      playAt: context.playAt,
      endsAt: context.endsAt,
      takte: taktListe(context.playAt, context.endsAt),
      taps: [],
    };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "tap") return state;
    if (at < state.playAt || at > state.endsAt) return state;
    if (state.taps.length > 400) return state;
    const next = copy(state);
    next.taps.push({ playerId, at });
    return next;
  },
  evaluate(state, players) {
    const membersOf = (playerId: string): string[] => {
      const team = taktTeamOf(state, playerId);
      const members = Object.keys(state.teams)
        .filter((id) => (state.teams[id] ?? id) === team)
        .sort();
      return members.length > 0 ? members : [playerId];
    };
    const rows: FamilyMinigameRow[] = players.map((player) => {
      const { treffer, ausschuss } = taktErgebnis(state, membersOf(player.id));
      return {
        playerId: player.id,
        name: player.name,
        score: treffer,
        label: `${treffer} fehlerfreie Takte · ${ausschuss} Ausschuss`,
        valid: treffer > 0,
      };
    });
    const evaluation: FamilyMinigameEvaluation = scoreCard(rows, players, state.mode, state.teams);
    evaluation.coreValues = Object.fromEntries(
      rows.map((row) => {
        const { treffer } = taktErgebnis(state, membersOf(row.playerId));
        return [
          row.playerId,
          {
            value: treffer,
            display: row.valid ? `${treffer} Takte` : "kein Takt",
            unit: "Takte",
            better: "higher" as const,
            recordEligible: row.valid,
          },
        ];
      }),
    );
    evaluation.solution = `Ein Takt alle ${TAKT_MS} ms · Trefferfenster ±${TAKT_FENSTER_MS} ms`;
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    // Puls: das Feld des laufenden Takts leuchtet kurz auf.
    const naechster = state.takte.findIndex((takt) => now < takt + TAKT_FENSTER_MS);
    const index = naechster < 0 ? state.takte.length - 1 : naechster;
    const takt = state.takte[index];
    const pulsiert = takt !== undefined && Math.abs(now - takt) <= TAKT_PULS_MS;
    const felder = Math.min(8, Math.max(1, state.takte.length));
    const cells = Array.from({ length: felder }, (_, position) => {
      // Jedes Feld deckt einen Abschnitt der Takte ab; das laufende Feld pulsiert.
      const von = Math.floor((position * state.takte.length) / felder);
      const bis = Math.floor(((position + 1) * state.takte.length) / felder) - 1;
      const laeuft = index >= von && index <= bis;
      return {
        label: von === bis ? `Takt ${von + 1}` : `Takt ${von + 1}–${bis + 1}`,
        tone:
          phase === "result"
            ? ("good" as const)
            : laeuft && pulsiert
              ? ("active" as const)
              : ("idle" as const),
      };
    });
    return cardTv(
      "karte-19-audi-forum-taktstrasse",
      phase,
      "Audi Forum: Taktstraße",
      phase === "result" ? "Das Band steht still." : "Tippen, wenn das Feld aufleuchtet.",
      `Takt ${TAKT_MS} ms · Takt ${Math.max(0, index) + 1} von ${state.takte.length} · Trefferfenster ±${TAKT_FENSTER_MS} ms`,
      cells,
      felder,
      players.map((player) => {
        const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
        const team = taktTeamOf(state, player.id);
        const members = Object.keys(state.teams)
          .filter((id) => (state.teams[id] ?? id) === team)
          .sort();
        const { treffer, ausschuss } = taktErgebnis(state, members.length > 0 ? members : [player.id]);
        return {
          playerId: player.id,
          name: player.name,
          status: phase === "result" ? row?.label ?? "–" : `${treffer} Takte · ${ausschuss} Ausschuss`,
          tone: phase === "result"
            ? row?.valid
              ? ("good" as const)
              : ("bad" as const)
            : ausschuss > 0
              ? ("bad" as const)
              : ("waiting" as const),
        };
      }),
    );
  },
  phone(state, playerId, _players, now, phase) {
    const team = taktTeamOf(state, playerId);
    const members = Object.keys(state.teams)
      .filter((id) => (state.teams[id] ?? id) === team)
      .sort();
    const { treffer, ausschuss } = taktErgebnis(state, members.length > 0 ? members : [playerId]);
    const takt = state.takte.find((eintrag) => Math.abs(now - eintrag) <= TAKT_FENSTER_MS);
    return cardPhone(
      "karte-19-audi-forum-taktstrasse",
      phase,
      "Audi Forum: Taktstraße",
      "Tippe im Takt, wenn das Feld am TV aufleuchtet.",
      "tap",
      {
        hand: "Immer im selben Rhythmus tippen.",
        detail: `Takt ${TAKT_MS} ms · ${treffer} Takte, ${ausschuss} Ausschuss`,
        disabled: phase !== "task" || now > state.endsAt,
        status: takt ? "Jetzt!" : "Weiter im Takt.",
      },
    );
  },
};

export default audiForumTaktstrasse;
