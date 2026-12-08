/**
 * Karte 16 · Hafen: Lotsen (Neckar, 12 s, Muster C).
 *
 * Asymmetrische Information: Eine Person sieht die Karte mit den Bakenspuren,
 * die andere steuert das Boot und sieht sie nicht. Am TV liegt das Boot von
 * oben; damit auch sehbehinderte Menschen mitspielen können, stehen die
 * Hindernisse dort zusätzlich als Text („Bake 35 m voraus, links“).
 *
 * Die Karte liegt bewusst nur auf einem Handy. Ohne zweites Handy steuert und
 * liest dieselbe Person; die Runde endet in jedem Fall mit der Serverzeit.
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
  teamRoleOf,
  teamSetup,
  type TeamSetup,
} from "./karten-common";

export const LOTSEN_STRECKE = 120;
export const LOTSEN_TEMPO_MS = 100;
export const LOTSEN_SPUREN = 3;
export const LOTSEN_HALT_MS = 600;

export const SPUR_NAMEN = ["links", "Mitte", "rechts"] as const;

export interface Bake {
  at: number;
  lane: number;
}

interface LotsenState extends TeamSetup {
  playAt: number;
  endsAt: number;
  baken: Bake[];
  /** Spurwechsel mit Serverzeit – je Team ein eigenes Boot. */
  moves: Record<string, { at: number; lane: number }[]>;
}

export function lotsenSpurAt(
  state: { playAt: number; moves: Record<string, { at: number; lane: number }[]> },
  at: number,
  team: string,
): number {
  let lane = 1;
  for (const move of [...(state.moves[team] ?? [])].sort((a, b) => a.at - b.at)) {
    if (move.at <= at) lane = move.lane;
  }
  return lane;
}

/**
 * Fährt die Strecke in festen Schritten ab. Jede Bake in der eigenen Spur
 * kostet 600 ms Halt; erst ein Spurwechsel bringt weiter. Die Schleife ist
 * durch die Serverzeit begrenzt und kann nicht hängen.
 */
export function lotsenStrecke(state: LotsenState, team: string): { strecke: number; treffer: number } {
  let strecke = 0;
  let treffer = 0;
  let halt = -1;
  for (let at = state.playAt; at <= state.endsAt; at += LOTSEN_TEMPO_MS) {
    if (at < halt) continue;
    if (strecke >= LOTSEN_STRECKE) break;
    const lane = lotsenSpurAt(state, at, team);
    const naechste = strecke + 1;
    const bake = state.baken.find((entry) => entry.at === naechste && entry.lane === lane);
    if (bake) {
      treffer += 1;
      halt = at + LOTSEN_HALT_MS;
      continue;
    }
    strecke = naechste;
  }
  return { strecke, treffer };
}

const hafenLotsen: FamilyMinigameModule<LotsenState> = {
  id: "karte-16-hafen-lotsen",
  title: "Hafen: Lotsen",
  description: "Einer liest die Karte, der andere steuert: Bringt das Boot zum Anleger.",
  durationMs: 12_000,
  start(context) {
    const start = Math.floor(context.random() * LOTSEN_SPUREN) % LOTSEN_SPUREN;
    const baken: Bake[] = [35, 70, 105].map((at, index) => ({
      at,
      lane: (start + index) % LOTSEN_SPUREN,
    }));
    return {
      ...teamSetup(context),
      playAt: context.playAt,
      endsAt: context.endsAt,
      baken,
      moves: Object.fromEntries(
        [...new Set(context.players.map((player) => context.teams[player.id] ?? player.id))].map((team) => [team, []]),
      ),
    };
  },
  input(state, _playerId, input, at) {
    // Das Handy schickt Knöpfe (choice 0/1), die Tastatur move up/down.
    const richtung =
      input.kind === "move"
        ? input.direction
        : input.kind === "choice"
          ? String(input.value) === "0"
            ? "up"
            : "down"
          : undefined;
    if (!richtung) return state;
    if (at < state.playAt || at > state.endsAt) return state;
    const team = state.teams[_playerId] ?? _playerId;
    const current = lotsenSpurAt(state, at, team);
    const next = richtung === "up" ? current - 1 : current + 1;
    const lane = Math.max(0, Math.min(LOTSEN_SPUREN - 1, next));
    if (lane === current) return state;
    const eigene = state.moves[team] ?? [];
    if (eigene.length > 200) return state;
    return { ...copy(state), moves: { ...state.moves, [team]: [...eigene, { at, lane }] } };
  },
  evaluate(state, players) {
    const rows: FamilyMinigameRow[] = players.map((player) => {
      const team = state.teams[player.id] ?? player.id;
      const { strecke, treffer } = lotsenStrecke(state, team);
      return {
      playerId: player.id,
      name: player.name,
        score: strecke,
        label: `${strecke} von ${LOTSEN_STRECKE} m · ${treffer} Baken berührt`,
        valid: strecke > 0,
      };
    });
    const evaluation: FamilyMinigameEvaluation = scoreCard(rows, players, state.mode, state.teams);
    const beste = rows.reduce((best, row) => Math.max(best, row.score), 0);
    evaluation.coreValues = Object.fromEntries(
      rows.map((row) => [
        row.playerId,
        {
          value: row.score,
          display: row.valid ? `${row.score} m bis zum Anleger` : "nicht abgelegt",
          unit: "m",
          better: "higher" as const,
          recordEligible: row.valid,
        },
      ]),
    );
    evaluation.solution =
      beste >= LOTSEN_STRECKE
        ? `Anleger erreicht in ${state.endsAt - state.playAt} ms`
        : `${beste} von ${LOTSEN_STRECKE} m · Baken lagen in ${state.baken
            .map((bake) => `${bake.at} m ${SPUR_NAMEN[bake.lane]}`)
            .join(", ")}`;
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const teamIds = [...new Set(players.map((player) => state.teams[player.id] ?? player.id))];
    const fuehrend = teamIds
      .map((team) => ({ team, ...lotsenStrecke(state, team) }))
      .sort((a, b) => b.strecke - a.strecke)[0];
    const lane = lotsenSpurAt(state, now, fuehrend?.team ?? teamIds[0] ?? "");
    const strecke = fuehrend?.strecke ?? 0;
    const cells = Array.from({ length: LOTSEN_SPUREN }, (_, index) => ({
      label: index === lane ? (phase === "result" ? "Boot" : "▲ Boot") : SPUR_NAMEN[index],
      tone: index === lane ? ("active" as const) : ("idle" as const),
    }));
    const naechste = state.baken.find((bake) => bake.at > strecke);
    return cardTv(
      "karte-16-hafen-lotsen",
      phase,
      "Hafen: Lotsen",
      phase === "result" ? `${strecke} von ${LOTSEN_STRECKE} m` : "Bringt das Boot zum Anleger.",
      naechste
        ? `Bake ${naechste.at} m voraus, ${SPUR_NAMEN[naechste.lane]} · Strecke ${strecke} m`
        : `Freie Fahrt · Strecke ${strecke} m`,
      cells,
      LOTSEN_SPUREN,
      players.map((player) => {
        const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
        const { role } = teamRoleOf(state.teams, player.id);
        return {
          playerId: player.id,
          name: player.name,
          status: phase === "result" ? row?.label ?? "–" : role === "a" ? "liest die Karte" : role === "b" ? "steuert" : "liest und steuert",
          value: `${lotsenStrecke(state, state.teams[player.id] ?? player.id).strecke} m`,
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
    const { role } = teamRoleOf(state.teams, playerId);
    const steuert = role === "b" || role === "solo";
    const strecke = lotsenStrecke(state, state.teams[playerId] ?? playerId).strecke;
    const karte = state.baken
      .map((bake) => `Bake ${bake.at} m ${SPUR_NAMEN[bake.lane]}`)
      .join(" · ");
    if (!steuert) {
      return cardPhone("karte-16-hafen-lotsen", phase, "Hafen: Lotsen", "Lies die Karte vor.", "tap", {
        hand: "Nur vorlesen, nicht steuern.",
        detail: karte,
        submitted: false,
        disabled: true,
        status: "Dein Handy zeigt die Karte, das andere steuert.",
      });
    }
    return cardPhone("karte-16-hafen-lotsen", phase, "Hafen: Lotsen", "Steuere links oder rechts.", "choice", {
      options: [
        { id: "0", label: "◀ links" },
        { id: "1", label: "rechts ▶" },
      ],
      detail: role === "solo" ? `${karte} · Strecke ${strecke} m` : `Strecke ${strecke} m`,
      submitted: false,
      disabled: phase !== "task" || now > state.endsAt,
      status: phase === "result" ? "Vorbei." : "Jede Bake in deiner Spur kostet 600 ms.",
    });
  },
};

export default hafenLotsen;
