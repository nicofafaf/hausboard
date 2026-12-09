/**
 * Karte 15 · Stadtgalerie: Team-Tresor (Bildung, 12 s, Muster C).
 *
 * Zwei Schlüsselhälften, zwei Zahlenreihen: Jede Person öffnet nur ihre
 * eigenen Stellen. Gerade Stellen gehören zur ersten Hälfte, ungerade zur
 * zweiten. Am TV steht der Tresor mit den noch offenen Stellen, jedes Handy
 * zeigt nur die eigene Reihe.
 *
 * Gewertet werden die geöffneten Stellen; bei Gleichstand entscheidet die
 * Zeit der letzten Öffnung. Ein Fehltipp kostet 300 ms Sperre.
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

export const TRESOR_STELLEN = 6;
export const TRESOR_SPERRE_MS = 300;

interface TresorState extends TeamSetup {
  playAt: number;
  endsAt: number;
  /** Der gesuchte Code, eine Ziffer je Stelle. */
  code: number[];
  /** Je Team: welche Stellen offen sind. */
  offen: Record<string, boolean[]>;
  /** Je Team: wann die letzte Stelle geöffnet wurde. */
  letzte: Record<string, number | null>;
  lockedUntil: Record<string, number>;
}

/** Gerade Stellen gehören zur ersten Hälfte, ungerade zur zweiten. */
export function tresorStelleFuerRolle(index: number): "a" | "b" {
  return index % 2 === 0 ? "a" : "b";
}

export function tresorTeam(state: TeamSetup, playerId: string): string {
  return state.teams[playerId] ?? playerId;
}

const stadtgalerieTeamTresor: FamilyMinigameModule<TresorState> = {
  id: "karte-15-stadtgalerie-team-tresor",
  title: "Stadtgalerie: Team-Tresor",
  description: "Zwei Schlüsselhälften, zwei Zahlenreihen: Jede Hälfte öffnet nur ihre Stellen.",
  durationMs: 12_000,
  start(context) {
    const code = Array.from({ length: TRESOR_STELLEN }, () => Math.floor(context.random() * 10) % 10);
    const teams = [...new Set(context.players.map((player) => context.teams[player.id] ?? player.id))];
    return {
      ...teamSetup(context),
      playAt: context.playAt,
      endsAt: context.endsAt,
      code,
      offen: Object.fromEntries(
        teams.map((team) => [team, Array.from({ length: TRESOR_STELLEN }, () => false)]),
      ),
      letzte: Object.fromEntries(teams.map((team) => [team, null])),
      lockedUntil: Object.fromEntries(context.players.map((player) => [player.id, 0])),
    };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "choice") return state;
    if (at < state.playAt || at > state.endsAt) return state;
    if ((state.lockedUntil[playerId] ?? 0) > at) return state;
    const ziffer = Number(input.value);
    if (!Number.isInteger(ziffer) || ziffer < 0 || ziffer > 9) return state;
    const team = tresorTeam(state, playerId);
    const offen = state.offen[team];
    if (!offen) return state;
    const role = teamRoleOf(state.teams, playerId).role;
    const meineRolle = role === "solo" ? null : role;
    // Nächste eigene, noch geschlossene Stelle.
    const stelle = offen.findIndex(
      (istOffen, index) => !istOffen && (meineRolle === null || tresorStelleFuerRolle(index) === meineRolle),
    );
    if (stelle < 0) return state;
    if (ziffer !== state.code[stelle]) {
      return { ...copy(state), lockedUntil: { ...state.lockedUntil, [playerId]: at + TRESOR_SPERRE_MS } };
    }
    const next = copy(state);
    next.offen[team] = [...offen.slice(0, stelle), true, ...offen.slice(stelle + 1)];
    if (next.offen[team].every(Boolean)) next.letzte[team] = at;
    return next;
  },
  evaluate(state, players) {
    const rows: FamilyMinigameRow[] = players.map((player) => {
      const team = tresorTeam(state, player.id);
      const offen = (state.offen[team] ?? []).filter(Boolean).length;
      const letzte = state.letzte[team];
      return {
        playerId: player.id,
        name: player.name,
        score: offen * 1_000 + (letzte !== null ? Math.max(0, 1_000 - (letzte - state.playAt) / 10) : 0),
        label: `${offen} von ${TRESOR_STELLEN} Stellen offen`,
        valid: offen > 0,
      };
    });
    const evaluation: FamilyMinigameEvaluation = scoreCard(rows, players, state.mode, state.teams);
    evaluation.coreValues = Object.fromEntries(
      rows.map((row) => {
        const team = tresorTeam(state, row.playerId);
        const offen = (state.offen[team] ?? []).filter(Boolean).length;
        return [
          row.playerId,
          {
            value: offen,
            display: row.valid ? `${offen} Stellen` : "nichts geöffnet",
            unit: "Stellen",
            better: "higher" as const,
            recordEligible: row.valid,
          },
        ];
      }),
    );
    evaluation.solution = `Code: ${state.code.join(" ")}`;
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const team = tresorTeam(state, players[0]?.id ?? "");
    const offen = state.offen[team] ?? [];
    const cells = state.code.map((ziffer, index) => {
      const istOffen = offen[index] ?? false;
      if (phase === "result") return { label: String(ziffer), tone: "good" as const };
      return {
        label: istOffen ? String(ziffer) : "?",
        tone: istOffen ? ("active" as const) : ("idle" as const),
      };
    });
    return cardTv(
      "karte-15-stadtgalerie-team-tresor",
      phase,
      "Stadtgalerie: Team-Tresor",
      phase === "result" ? `Code: ${state.code.join(" ")}` : "Öffnet den Tresor Stelle für Stelle.",
      `${offen.filter(Boolean).length} von ${TRESOR_STELLEN} offen · gerade Stellen links, ungerade rechts`,
      cells,
      TRESOR_STELLEN,
      players.map((player) => {
        const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
        const meine = (state.offen[tresorTeam(state, player.id)] ?? []).filter(Boolean).length;
        return {
          playerId: player.id,
          name: player.name,
          status: phase === "result" ? row?.label ?? "–" : `${meine} offen`,
          value: `${meine}/${TRESOR_STELLEN}`,
          tone: phase === "result"
            ? row?.valid
              ? ("good" as const)
              : ("bad" as const)
            : meine > 0
              ? ("done" as const)
              : ("waiting" as const),
        };
      }),
    );
  },
  phone(state, playerId, _players, now, phase) {
    const { role } = teamRoleOf(state.teams, playerId);
    const offen = state.offen[tresorTeam(state, playerId)] ?? [];
    const meineRolle = role === "solo" ? null : role;
    const stelle = offen.findIndex(
      (istOffen, index) => !istOffen && (meineRolle === null || tresorStelleFuerRolle(index) === meineRolle),
    );
    const fertig = stelle < 0;
    return cardPhone("karte-15-stadtgalerie-team-tresor", phase, "Stadtgalerie: Team-Tresor", fertig ? "Deine Stellen sind alle offen." : `Deine Stelle ${stelle + 1}: welche Ziffer?`, "choice", {
      options: Array.from({ length: 10 }, (_, index) => ({ id: String(index), label: String(index) })),
      // Ziffernfeld statt Liste: bei 320 px bleiben alle zehn Tasten erreichbar.
      layout: "keys",
      detail: role === "solo" ? "Beide Reihen bei dir." : role === "a" ? "Gerade Stellen 1, 3, 5" : "Ungerade Stellen 2, 4, 6",
      submitted: fertig,
      disabled: phase !== "task" || fertig || now > state.endsAt,
      status: fertig ? "Warte auf die Auflösung." : "Ein Fehltipp kostet 300 ms.",
    });
  },
};

export default stadtgalerieTeamTresor;
