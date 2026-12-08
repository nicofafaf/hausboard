/**
 * Karte 17 · Marktplatz: Marktstand (Heilbronn Mitte, 10 s, Muster A).
 *
 * Münzen am TV, dazu ein Kassenbon als Kontrolle. Beide Handys zeigen
 * dasselbe Ziffernfeld; je Team zählt nur die schnellste richtige Antwort.
 * Gewertet werden die richtig gerechneten Beträge.
 *
 * Gerechnet wird in Cent, damit keine Kommazahlen durch die Leitung gehen.
 */
import type {
  FamilyMinigameEvaluation,
  FamilyMinigameModule,
  FamilyMinigameRow,
  FamilyMinigameTvCell,
} from "./types";
import {
  cardPhone,
  cardTv,
  copy,
  scoreCard,
  teamSetup,
  type TeamSetup,
} from "./karten-common";

export const MARKT_SLOT_MS = 3_300;
export const MARKT_MAX_CENT = 2_000;

export interface MarktRunde {
  coins: { label: string; cent: number; count: number }[];
  sum: number;
  bon: string;
}

/** Drei feste Runden; die Beträge stehen im Kassenbon. */
export const MARKT_RUNDEN: MarktRunde[] = [
  {
    coins: [
      { label: "2 €", cent: 200, count: 2 },
      { label: "50 ct", cent: 50, count: 1 },
      { label: "20 ct", cent: 20, count: 2 },
    ],
    sum: 490,
    bon: "Brezel 2,50 € · Apfel 1,20 € · Beutel 1,20 €",
  },
  {
    coins: [
      { label: "1 €", cent: 100, count: 3 },
      { label: "10 ct", cent: 10, count: 2 },
      { label: "5 ct", cent: 5, count: 1 },
    ],
    sum: 325,
    bon: "Brot 2,25 € · Beutel 1,00 €",
  },
  {
    coins: [
      { label: "2 €", cent: 200, count: 1 },
      { label: "1 €", cent: 100, count: 2 },
      { label: "50 ct", cent: 50, count: 2 },
    ],
    sum: 500,
    bon: "Käse 3,50 € · Kräuter 1,50 €",
  },
];

interface MarktState extends TeamSetup {
  playAt: number;
  endsAt: number;
  answers: Record<string, { slot: number; cent: number; at: number }[]>;
}

export function marktSlot(state: { playAt: number }, now: number): number {
  const slot = Math.floor((now - state.playAt) / MARKT_SLOT_MS);
  return Math.min(MARKT_RUNDEN.length - 1, Math.max(0, slot));
}

const marktplatzMarktstand: FamilyMinigameModule<MarktState> = {
  id: "karte-17-marktplatz-marktstand",
  title: "Marktplatz: Marktstand",
  description: "Rechnet die Münzen zusammen und tippt den Betrag ein.",
  durationMs: 10_000,
  start(context) {
    return {
      ...teamSetup(context),
      playAt: context.playAt,
      endsAt: context.endsAt,
      answers: Object.fromEntries(context.players.map((player) => [player.id, []])),
    };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "number") return state;
    if (at < state.playAt || at > state.endsAt) return state;
    const cent = Number(input.value);
    if (!Number.isInteger(cent) || cent < 0 || cent > MARKT_MAX_CENT) return state;
    const slot = marktSlot(state, at);
    const mine = state.answers[playerId];
    if (!mine || mine.some((entry) => entry.slot === slot)) return state;
    return {
      ...copy(state),
      answers: { ...state.answers, [playerId]: [...mine, { slot, cent, at }] },
    };
  },
  evaluate(state, players) {
    /** Schnellste richtige Antwort eines Teams in einer Runde. */
    const treffer = (members: string[]): number => {
      let count = 0;
      for (let slot = 0; slot < MARKT_RUNDEN.length; slot += 1) {
        const richtig = members
          .flatMap((id) => (state.answers[id] ?? []).filter((entry) => entry.slot === slot))
          .filter((entry) => entry.cent === MARKT_RUNDEN[slot].sum)
          .sort((a, b) => a.at - b.at)[0];
        if (richtig) count += 1;
      }
      return count;
    };
    const membersOf = (playerId: string): string[] => {
      const team = state.teams[playerId];
      if (team === undefined) return [playerId];
      const members = Object.keys(state.teams).filter((id) => state.teams[id] === team).sort();
      return members.length > 0 ? members : [playerId];
    };
    const rows: FamilyMinigameRow[] = players.map((player) => {
      const richtig = treffer(membersOf(player.id));
      return {
        playerId: player.id,
        name: player.name,
        score: richtig,
        label: `${richtig} von ${MARKT_RUNDEN.length} Beträgen richtig`,
        valid: richtig > 0,
      };
    });
    const evaluation: FamilyMinigameEvaluation = scoreCard(rows, players, state.mode, state.teams);
    evaluation.coreValues = Object.fromEntries(
      rows.map((row) => {
        const richtig = treffer(membersOf(row.playerId));
        return [
          row.playerId,
          {
            value: richtig,
            display: row.valid ? `${richtig} Beträge` : "kein Betrag",
            unit: "Beträge",
            better: "higher" as const,
            recordEligible: row.valid,
          },
        ];
      }),
    );
    evaluation.solution = MARKT_RUNDEN.map(
      (runde, index) => `Runde ${index + 1}: ${(runde.sum / 100).toFixed(2).replace(".", ",")} €`,
    ).join(" · ");
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const slot = marktSlot(state, now);
    const runde = MARKT_RUNDEN[slot];
    const cells: FamilyMinigameTvCell[] = runde.coins.map((coin) => ({
      label: `${coin.label} × ${coin.count}`,
      tone: "idle",
    }));
    if (phase === "result") {
      cells.push({
        label: `${(runde.sum / 100).toFixed(2).replace(".", ",")} €`,
        tone: "good" as const,
      });
    }
    return cardTv(
      "karte-17-marktplatz-marktstand",
      phase,
      "Marktplatz: Marktstand",
      phase === "result" ? `Kassenbon: ${runde.bon}` : "Wie viel liegen auf dem Tisch?",
      // Der Bon ist die Kontrolle: beide Wege ergeben denselben Betrag.
      `Runde ${slot + 1} von ${MARKT_RUNDEN.length} · Kassenbon: ${runde.bon} · Betrag in Cent eintippen`,
      cells,
      Math.max(2, cells.length),
      players.map((player) => {
        const mine = (state.answers[player.id] ?? []).find((entry) => entry.slot === slot);
        const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
        return {
          playerId: player.id,
          name: player.name,
          status:
            phase === "result"
              ? row?.label ?? "–"
              : mine
                ? `${mine.cent} ct getippt`
                : "rechnet",
          value: mine ? `${mine.cent}` : "?",
          tone: phase === "result"
            ? row?.valid
              ? ("good" as const)
              : ("bad" as const)
            : mine
              ? ("done" as const)
              : ("waiting" as const),
        };
      }),
    );
  },
  phone(state, playerId, _players, now, phase) {
    const slot = marktSlot(state, now);
    const mine = (state.answers[playerId] ?? []).find((entry) => entry.slot === slot);
    return cardPhone("karte-17-marktplatz-marktstand", phase, "Marktplatz: Marktstand", "Rechne die Münzen zusammen.", "number", {
      min: 0,
      max: MARKT_MAX_CENT,
      detail: `Runde ${slot + 1} von ${MARKT_RUNDEN.length} · Betrag in Cent`,
      submitted: Boolean(mine),
      disabled: phase !== "task" || Boolean(mine) || now > state.endsAt,
      status: mine ? `Dein Betrag: ${mine.cent} ct.` : "Nur die schnellste richtige Antwort zählt.",
    });
  },
};

export default marktplatzMarktstand;
