/**
 * Karte 22 · Böckingen: Kurierfahrt (Böckingen & draußen, 12 s, Muster C).
 *
 * Eine Person sieht die Route und sagt an, die andere lenkt das Lastenrad und
 * sieht sie nicht. Am TV liegt die Route von oben; die Ansage steht dort
 * zusätzlich als Text („Bake 35 m voraus, links“), damit eine stumme Runde
 * nicht bricht.
 *
 * Gewertet werden die Pakete, die in der Zeit ankommen. Jede Bake in der
 * eigenen Spur kostet 600 ms Halt.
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

export const KURIER_STRECKE = 120;
export const KURIER_TEMPO_MS = 100;
export const KURIER_SPUREN = 3;
export const KURIER_HALT_MS = 600;
export const KURIER_PAKETE = [25, 55, 85, 110] as const;

export const KURIER_SPUR_NAMEN = ["links", "Mitte", "rechts"] as const;

/** „1 Paket“, „3 Pakete“ – die Anzeige soll nicht stolpern. */
export function paketWort(anzahl: number): string {
  return anzahl === 1 ? "1 Paket" : `${anzahl} Pakete`;
}

export interface KurierBake {
  at: number;
  lane: number;
}

interface KurierState extends TeamSetup {
  playAt: number;
  endsAt: number;
  baken: KurierBake[];
  /** Spurwechsel mit Serverzeit – je Team ein eigenes Lastenrad. */
  moves: Record<string, { at: number; lane: number }[]>;
}

export function kurierSpurAt(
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

export interface KurierFahrt {
  strecke: number;
  pakete: number;
  treffer: number;
}

/** Fährt die Route in festen Schritten ab; jede Bake in der Spur kostet Halt. */
export function kurierFahrt(state: KurierState, team: string): KurierFahrt {
  let strecke = 0;
  let treffer = 0;
  let halt = -1;
  const angekommen = new Set<number>();
  for (let at = state.playAt; at <= state.endsAt; at += KURIER_TEMPO_MS) {
    if (at < halt) continue;
    if (strecke >= KURIER_STRECKE) break;
    const lane = kurierSpurAt(state, at, team);
    const naechste = strecke + 1;
    const bake = state.baken.find((entry) => entry.at === naechste && entry.lane === lane);
    if (bake) {
      treffer += 1;
      halt = at + KURIER_HALT_MS;
      continue;
    }
    strecke = naechste;
    for (const paket of KURIER_PAKETE) if (strecke >= paket) angekommen.add(paket);
  }
  return { strecke, pakete: angekommen.size, treffer };
}

const boeckingenKurierfahrt: FamilyMinigameModule<KurierState> = {
  id: "karte-22-boeckingen-kurierfahrt",
  title: "Böckingen: Kurierfahrt",
  description: "Einer sagt an, einer lenkt: Bringt die Pakete trocken ans Ziel.",
  durationMs: 12_000,
  start(context) {
    const start = Math.floor(context.random() * KURIER_SPUREN) % KURIER_SPUREN;
    const baken: KurierBake[] = [35, 70, 100].map((at, index) => ({
      at,
      lane: (start + index) % KURIER_SPUREN,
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
  input(state, playerId, input, at) {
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
    // Nur die steuernde Rolle lenkt; die ansagende Rolle liest die Route vor.
    const { role } = teamRoleOf(state.teams, playerId);
    if (role === "a") return state;
    const team = state.teams[playerId] ?? playerId;
    const current = kurierSpurAt(state, at, team);
    const next = richtung === "up" ? current - 1 : current + 1;
    const lane = Math.max(0, Math.min(KURIER_SPUREN - 1, next));
    if (lane === current) return state;
    const eigene = state.moves[team] ?? [];
    if (eigene.length > 200) return state;
    return { ...copy(state), moves: { ...state.moves, [team]: [...eigene, { at, lane }] } };
  },
  evaluate(state, players) {
    const rows: FamilyMinigameRow[] = players.map((player) => {
      const { strecke, pakete, treffer } = kurierFahrt(state, state.teams[player.id] ?? player.id);
      return {
        playerId: player.id,
        name: player.name,
        score: pakete * 100 + strecke,
        label: `${paketWort(pakete)} · ${strecke} von ${KURIER_STRECKE} m · ${treffer} Baken`,
        valid: pakete > 0,
      };
    });
    const evaluation: FamilyMinigameEvaluation = scoreCard(rows, players, state.mode, state.teams);
    evaluation.coreValues = Object.fromEntries(
      rows.map((row) => [
        row.playerId,
        {
          value: kurierFahrt(state, state.teams[row.playerId] ?? row.playerId).pakete,
          display: row.valid ? `${paketWort(kurierFahrt(state, state.teams[row.playerId] ?? row.playerId).pakete)} angekommen` : "kein Paket",
          unit: "Pakete",
          better: "higher" as const,
          recordEligible: row.valid,
        },
      ]),
    );
    const beste = rows.reduce((best, row) => Math.max(best, row.score), 0);
    evaluation.solution = `Beste Fahrt: ${paketWort(Math.floor(beste / 100))}, ${beste % 100} m`;
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const teamIds = [...new Set(players.map((player) => state.teams[player.id] ?? player.id))];
    const fuehrend = teamIds
      .map((team) => ({ team, ...kurierFahrt(state, team) }))
      .sort((a, b) => b.pakete - a.pakete || b.strecke - a.strecke)[0];
    const lane = kurierSpurAt(state, now, fuehrend?.team ?? teamIds[0] ?? "");
    const strecke = fuehrend?.strecke ?? 0;
    const pakete = fuehrend?.pakete ?? 0;
    const cells = Array.from({ length: KURIER_SPUREN }, (_, index) => ({
      label: index === lane ? (phase === "result" ? "Rad" : "▲ Rad") : KURIER_SPUR_NAMEN[index],
      tone: index === lane ? ("active" as const) : ("idle" as const),
    }));
    const bake = state.baken.find((entry) => entry.at > strecke);
    const paket = KURIER_PAKETE.find((entry) => entry > strecke);
    const ansage = bake
      ? `Bake ${bake.at} m voraus, ${KURIER_SPUR_NAMEN[bake.lane]}${paket ? ` · Paket ${paket} m` : ""}`
      : `Freie Fahrt${paket ? ` · Paket ${paket} m` : ""}`;
    return cardTv(
      "karte-22-boeckingen-kurierfahrt",
      phase,
      "Böckingen: Kurierfahrt",
      phase === "result" ? `${paketWort(pakete)} von ${KURIER_PAKETE.length} angekommen` : "Einer lenkt, einer sagt an.",
      `${ansage} · ${strecke} von ${KURIER_STRECKE} m`,
      cells,
      KURIER_SPUREN,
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
                ? "sagt an"
                : role === "b"
                  ? "lenkt"
                  : "sagt an und lenkt",
          value: paketWort(kurierFahrt(state, state.teams[player.id] ?? player.id).pakete),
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
    const lenkt = role === "b" || role === "solo";
    const { strecke } = kurierFahrt(state, state.teams[playerId] ?? playerId);
    const bake = state.baken.find((entry) => entry.at > strecke);
    const paket = KURIER_PAKETE.find((entry) => entry > strecke);
    if (!lenkt) {
      return cardPhone("karte-22-boeckingen-kurierfahrt", phase, "Böckingen: Kurierfahrt", "Sag an, wo es langgeht.", "tap", {
        hand: "Nur ansagen, nicht lenken.",
        detail: bake
          ? `Bake ${bake.at} m voraus, ${KURIER_SPUR_NAMEN[bake.lane]}${paket ? ` · Paket ${paket} m` : ""}`
          : "Freie Fahrt bis zum Anleger.",
        disabled: true,
        status: "Dein Handy zeigt die Route, das andere lenkt.",
      });
    }
    return cardPhone("karte-22-boeckingen-kurierfahrt", phase, "Böckingen: Kurierfahrt", "Lenke links oder rechts.", "choice", {
      options: [
        { id: "0", label: "◀ links" },
        { id: "1", label: "rechts ▶" },
      ],
      detail: role === "solo" && bake
        ? `Bake ${bake.at} m ${KURIER_SPUR_NAMEN[bake.lane]} · ${strecke} m gefahren`
        : `${strecke} m gefahren`,
      disabled: phase !== "task" || now > state.endsAt,
      status: "Die Ansage steht auch am TV als Text.",
    });
  },
};

export default boeckingenKurierfahrt;
