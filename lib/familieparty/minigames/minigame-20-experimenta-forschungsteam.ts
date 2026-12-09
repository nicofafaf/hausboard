/**
 * Karte 20 · experimenta: Forschungsteam (Bildung, 10 s, Muster A).
 *
 * Vier Kugeln stehen am TV, jede mit ihrer Dichte in g/cm³. Aufgabe ist die
 * Reihenfolge von leicht nach schwer. Damit man die Kugeln auch ohne Fachwissen
 * auseinanderhalten kann, steht bei jeder Kugel, ob sie in Wasser schwebt oder
 * sinkt – das ist genau die Dichte im Verhältnis zu 1,00 g/cm³.
 *
 * Die Werte sind belegt, nicht erfunden (LEIFIphysik, „Dichten verschiedener
 * Stoffe“): Kork 0,15 · Eis 0,92 · Wasser 1,00 · Glas 2,50 · Aluminium 2,70 ·
 * Eisen 7,80 g/cm³. Die Auflösung nennt den Grund in einem Satz.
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

export const KUGELN_QUELLE =
  "Dichten in g/cm³: LEIFIphysik, „Dichten verschiedener Stoffe“ (Kork 0,15 · Eis 0,92 · Wasser 1,00 · Glas 2,50 · Aluminium 2,70 · Eisen 7,80)";

export interface Kugel {
  id: string;
  name: string;
  dichte: number;
}

export const KUGELN: Kugel[] = [
  { id: "kork", name: "Kork", dichte: 0.15 },
  { id: "eis", name: "Eis", dichte: 0.92 },
  { id: "wasser", name: "Wasser", dichte: 1.0 },
  { id: "glas", name: "Glas", dichte: 2.5 },
  { id: "alu", name: "Aluminium", dichte: 2.7 },
  { id: "eisen", name: "Eisen", dichte: 7.8 },
];

export const KUGELN_PRO_RUNDE = 4;

/** Leichter als Wasser schwebt, schwerer sinkt – bei genau 1,00 schwebt es. */
export function kugelVerhalten(dichte: number): "schwebt" | "sinkt" {
  return dichte <= 1 ? "schwebt" : "sinkt";
}

interface ForschungsState extends TeamSetup {
  playAt: number;
  endsAt: number;
  runden: string[][];
  fortschritt: Record<string, { runde: number; index: number; fertig: number; falsch: number }>;
}

export function forschungsTeamOf(state: TeamSetup, playerId: string): string {
  return state.teams[playerId] ?? playerId;
}

export function kugelById(id: string): Kugel {
  return KUGELN.find((kugel) => kugel.id === id) ?? KUGELN[0];
}

/**
 * Anzeigereihenfolge am TV und am Handy: fest verdreht, damit die richtige
 * Reihenfolge nicht schon durch die Reihenfolge der Felder verraten wird.
 */
export function kugelAnzeige(runde: string[]): string[] {
  const griff = [2, 0, 3, 1];
  return griff.map((index) => runde[index]).filter((id): id is string => Boolean(id));
}

/** Eine Runde ist die Reihenfolge von leicht nach schwer. */
export function kugelRunde(start: number): string[] {
  return Array.from({ length: KUGELN_PRO_RUNDE }, (_, index) => KUGELN[(start + index) % KUGELN.length].id).sort(
    (a, b) => kugelById(a).dichte - kugelById(b).dichte,
  );
}

const experimentaForschungsteam: FamilyMinigameModule<ForschungsState> = {
  id: "karte-20-experimenta-forschungsteam",
  title: "experimenta: Forschungsteam",
  description: "Vier Kugeln mit ihrer Dichte: Tippt sie von leicht nach schwer.",
  durationMs: 10_000,
  start(context) {
    const start = Math.floor(context.random() * KUGELN.length) % KUGELN.length;
    const runden = Array.from({ length: 3 }, (_, index) => kugelRunde(start + index));
    const teamIds = [...new Set(context.players.map((player) => context.teams[player.id] ?? player.id))];
    return {
      ...teamSetup(context),
      playAt: context.playAt,
      endsAt: context.endsAt,
      runden,
      fortschritt: Object.fromEntries(teamIds.map((team) => [team, { runde: 0, index: 0, fertig: 0, falsch: 0 }])),
    };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "choice") return state;
    if (at < state.playAt || at > state.endsAt) return state;
    const team = forschungsTeamOf(state, playerId);
    const stand = state.fortschritt[team];
    if (!stand) return state;
    const kugel = String(input.value ?? "");
    const runde = state.runden[stand.runde];
    if (!runde) return state;
    const next = copy(state);
    const meins = next.fortschritt[team];
    if (kugel === runde[meins.index]) {
      meins.index += 1;
      if (meins.index >= runde.length) {
        meins.fertig += 1;
        meins.runde = Math.min(state.runden.length - 1, meins.runde + 1);
        meins.index = 0;
      }
    } else {
      meins.falsch += 1;
      meins.index = 0;
    }
    return next;
  },
  evaluate(state, players) {
    const rows: FamilyMinigameRow[] = players.map((player) => {
      const stand = state.fortschritt[forschungsTeamOf(state, player.id)] ?? { runde: 0, index: 0, fertig: 0, falsch: 0 };
      return {
        playerId: player.id,
        name: player.name,
        score: stand.fertig,
        label: `${stand.fertig} Reihenfolgen · ${stand.falsch} Fehltipps`,
        valid: stand.fertig > 0,
      };
    });
    const evaluation: FamilyMinigameEvaluation = scoreCard(rows, players, state.mode, state.teams);
    evaluation.coreValues = Object.fromEntries(
      rows.map((row) => {
        const stand = state.fortschritt[forschungsTeamOf(state, row.playerId)] ?? { runde: 0, index: 0, fertig: 0, falsch: 0 };
        return [
          row.playerId,
          {
            value: stand.fertig,
            display: row.valid ? `${stand.fertig} Reihenfolgen` : "keine Reihenfolge",
            unit: "Reihenfolgen",
            better: "higher" as const,
            recordEligible: row.valid,
          },
        ];
      }),
    );
    evaluation.solution =
      "Dichte: Was leichter als Wasser (1,00 g/cm³) ist, schwebt; was schwerer ist, sinkt.";
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const teamIds = [...new Set(players.map((player) => forschungsTeamOf(state, player.id)))];
    const fuehrend = [...teamIds]
      .map((team) => ({ team, stand: state.fortschritt[team] }))
      .sort((a, b) => (b.stand?.fertig ?? 0) - (a.stand?.fertig ?? 0))[0];
    const stand = fuehrend?.stand ?? { runde: 0, index: 0, fertig: 0, falsch: 0 };
    const runde = state.runden[stand.runde] ?? state.runden[0];
    const kugeln = kugelAnzeige(runde).map(kugelById);
    const bereits = kugeln.slice(0, stand.index).map((kugel) => kugel.id);
    const cells = kugeln.map((kugel) => ({
      label: `${kugel.name} · ${kugel.dichte.toFixed(2).replace(".", ",")} g/cm³ · ${kugelVerhalten(kugel.dichte)}`,
      tone:
        phase === "result"
          ? ("good" as const)
          : bereits.includes(kugel.id)
            ? ("good" as const)
            : ("idle" as const),
    }));
    const view = cardTv(
      "karte-20-experimenta-forschungsteam",
      phase,
      "experimenta: Forschungsteam",
      phase === "result" ? "Aufgelöst: von leicht nach schwer." : "Tippt die Kugeln von leicht nach schwer.",
      `Runde ${stand.runde + 1} von ${state.runden.length} · ${stand.fertig} Reihenfolgen · leichter als Wasser schwebt`,
      cells,
      KUGELN_PRO_RUNDE,
      players.map((player) => {
        const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
        const meins = state.fortschritt[forschungsTeamOf(state, player.id)];
        return {
          playerId: player.id,
          name: player.name,
          status: phase === "result" ? row?.label ?? "–" : meins ? `${meins.index} von ${KUGELN_PRO_RUNDE} getippt` : "schaut zu",
          tone: phase === "result"
            ? row?.valid
              ? ("good" as const)
              : ("bad" as const)
            : ("waiting" as const),
        };
      }),
    );
    view.footer = phase === "result" ? KUGELN_QUELLE : null;
    return view;
  },
  phone(state, playerId, _players, _now, phase) {
    const team = forschungsTeamOf(state, playerId);
    const stand = state.fortschritt[team];
    const runde = stand ? state.runden[stand.runde] : undefined;
    const kugeln = kugelAnzeige(runde ?? []).map(kugelById);
    return cardPhone(
      "karte-20-experimenta-forschungsteam",
      phase,
      "experimenta: Forschungsteam",
      "Welche Kugel ist als nächste dran – von leicht nach schwer?",
      "choice",
      {
        options: kugeln.map((kugel) => ({ id: kugel.id, label: kugel.name })),
        columns: 2,
        layout: "zones",
        detail: stand ? `Runde ${stand.runde + 1} · ${stand.fertig} Reihenfolgen geschafft` : null,
        disabled: phase !== "task" || !stand,
        status: stand ? "Die Dichten stehen am TV." : "Schaut zu.",
      },
    );
  },
};

export default experimentaForschungsteam;
