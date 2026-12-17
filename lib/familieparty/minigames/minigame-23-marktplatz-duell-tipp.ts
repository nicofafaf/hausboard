/**
 * Karte 23 · Marktplatz: Duell-Tipp (Heilbronn Mitte, 8 s, Muster E).
 *
 * Ein Ziel wandert langsam über den Marktplatz. Beide Duell-Handys haben genau
 * einen Tipp je Runde; gewertet wird der Abstand des Ziels zur Mitte in dem
 * Moment, in dem getippt wurde. Drei Runden, Best-of-three: Wer zwei Runden
 * holt, hat das Duell.
 *
 * Keine neuen Zahlen: Die Taler kommen aus `scoreCard`, im Duell also aus
 * `scoreFlagship` (Sieger 8, Verlierer 2), einmal pro Duell statt pro Runde.
 */
import type {
  FamilyMinigameEvaluation,
  FamilyMinigameModule,
  FamilyMinigamePlayer,
  FamilyMinigameRow,
} from "./types";
import { cardPhone, cardTv, copy, kartenMotiv, scoreCard, teamSetup } from "./karten-common";

export const DUEL_TIPP_RUNDEN = 3;
/** Eine volle Wanderung dauert 1,3 s – langsam genug zum Zielen, schnell genug zum Duell. */
export const DUEL_TIPP_PERIODE_MS = 1_300;
export const DUEL_TIPP_RUNDEN_MS = 2_666;
/** Bei zwei Rundensiegen ist das Best-of-three vorbei. */
export const DUEL_TIPP_SIEGE_ZUM_SIEG = 2;

interface Tipp {
  playerId: string;
  at: number;
  runde: number;
  position: number;
}

interface DuellTippState {
  mode: ReturnType<typeof teamSetup>["mode"];
  teams: Record<string, string>;
  playAt: number;
  endsAt: number;
  tipps: Tipp[];
  entschiedenAt: number | null;
}

/** Position des Ziels zwischen 0 und 100; die Mitte ist 50. */
export function duellTippPosition(state: { playAt: number }, at: number): number {
  const ms = Math.max(0, at - state.playAt);
  return 50 + 42 * Math.sin((2 * Math.PI * ms) / DUEL_TIPP_PERIODE_MS);
}

export function duellTippRunde(state: { playAt: number }, at: number): number {
  const index = Math.floor(Math.max(0, at - state.playAt) / DUEL_TIPP_RUNDEN_MS);
  return Math.max(0, Math.min(DUEL_TIPP_RUNDEN - 1, index));
}

function abweichung(tipp: Tipp): number {
  return Math.abs(tipp.position - 50);
}

/** Rundensiege je Person; Gleichstand in einer Runde gibt niemandem den Punkt. */
export function duellTippSiege(
  state: { tipps: Tipp[] },
  players: FamilyMinigamePlayer[],
): Record<string, number> {
  const siege: Record<string, number> = Object.fromEntries(players.map((player) => [player.id, 0]));
  for (let runde = 0; runde < DUEL_TIPP_RUNDEN; runde += 1) {
    const tipps = state.tipps.filter((tipp) => tipp.runde === runde);
    if (tipps.length === 0) continue;
    const bester = Math.min(...tipps.map(abweichung));
    const nah = tipps.filter((tipp) => abweichung(tipp) === bester);
    if (nah.length === 1) siege[nah[0].playerId] = (siege[nah[0].playerId] ?? 0) + 1;
  }
  return siege;
}

const duellTipp: FamilyMinigameModule<DuellTippState> = {
  id: "karte-23-marktplatz-duell-tipp",
  title: "Marktplatz: Duell-Tipp",
  description: "Ein Ziel wandert über den Marktplatz: Tippe, wenn es in der Mitte steht.",
  durationMs: 8_000,
  start(context) {
    return {
      ...teamSetup(context),
      playAt: context.playAt,
      endsAt: context.endsAt,
      tipps: [],
      entschiedenAt: null,
    };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "tap") return state;
    if (at < state.playAt || at > state.endsAt) return state;
    const runde = duellTippRunde(state, at);
    if (state.tipps.some((tipp) => tipp.playerId === playerId && tipp.runde === runde)) return state;
    const next = copy(state);
    next.tipps.push({ playerId, at, runde, position: duellTippPosition(state, at) });
    const siege = duellTippSiege(next, [{ id: playerId, name: playerId }]);
    // Wer zwei Runden hat, beendet das Duell früh – die Runde läuft noch aus.
    if ((siege[playerId] ?? 0) >= DUEL_TIPP_SIEGE_ZUM_SIEG) next.entschiedenAt = at + 700;
    return next;
  },
  endsAt(state, now) {
    return state.entschiedenAt !== null && state.entschiedenAt > now ? state.entschiedenAt : null;
  },
  evaluate(state, players) {
    const siege = duellTippSiege(state, players);
    const rows: FamilyMinigameRow[] = players.map((player) => {
      const eigene = state.tipps.filter((tipp) => tipp.playerId === player.id);
      const summe = eigene.reduce((sum, tipp) => sum + Math.round(abweichung(tipp)), 0);
      return {
        playerId: player.id,
        name: player.name,
        score: (siege[player.id] ?? 0) * 1_000_000 - summe,
        label: `${siege[player.id] ?? 0} von ${DUEL_TIPP_RUNDEN} Runden · ${summe} daneben`,
        valid: eigene.length > 0,
      };
    });
    const evaluation: FamilyMinigameEvaluation = scoreCard(rows, players, state.mode, state.teams);
    const siegeAlle = siege;
    const sieger = [...players].sort(
      (a, b) => (siegeAlle[b.id] ?? 0) - (siegeAlle[a.id] ?? 0) || a.name.localeCompare(b.name, "de"),
    )[0];
    evaluation.solution =
      sieger && (siegeAlle[sieger.id] ?? 0) > 0
        ? `${sieger.name} holt ${siegeAlle[sieger.id]} von ${DUEL_TIPP_RUNDEN} Runden.`
        : "Kein Tipp in der Mitte: Das Ziel wandert weiter.";
    evaluation.coreValues = Object.fromEntries(
      rows.map((row) => [
        row.playerId,
        {
          value: siegeAlle[row.playerId] ?? 0,
          display: `${siegeAlle[row.playerId] ?? 0} Rundensiege`,
          unit: "Siege",
          better: "higher" as const,
          recordEligible: row.valid,
        },
      ]),
    );
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const position = duellTippPosition(state, now);
    const mitte = Math.round(position / 10);
    // Elf Marken von 0 bis 100: die Skala bleibt lesbar, das Ziel wandert.
    const cells = Array.from({ length: 11 }, (_, index) => {
      if (index === mitte) {
        return {
          label: index === 5 ? "Ziel · Mitte" : "Ziel",
          tone: phase === "result" ? ("idle" as const) : ("active" as const),
        };
      }
      if (index === 5) return { label: "50 · Mitte", tone: "mark" as const };
      return { label: String(index * 10), tone: "idle" as const };
    });
    const view = cardTv(
      "karte-23-marktplatz-duell-tipp",
      phase,
      "Marktplatz: Duell-Tipp",
      phase === "result"
        ? "Vorbei. Die Runden entscheiden."
        : "Tippt, wenn das Ziel in der Mitte steht.",
      phase === "result"
        ? (evaluation?.solution ?? null)
        : `Ziel bei ${Math.round(position)} von 100 · Runde ${duellTippRunde(state, now) + 1} von ${DUEL_TIPP_RUNDEN}`,
      cells,
      11,
      players.map((player) => {
        const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
        const runde = duellTippRunde(state, now);
        const eigener = state.tipps.find((tipp) => tipp.playerId === player.id && tipp.runde === runde);
        return {
          playerId: player.id,
          name: player.name,
          status:
            phase === "result"
              ? row?.label ?? "–"
              : eigener
                ? `${Math.round(abweichung(eigener))} daneben`
                : "noch offen",
          value: `${duellTippSiege(state, players)[player.id] ?? 0} Runden`,
          tone: phase === "result" ? (row?.valid ? ("good" as const) : ("bad" as const)) : eigener ? ("done" as const) : ("waiting" as const),
        };
      }),
    );
    view.kicker = state.mode === "duel" ? "FamilieParty · Duell" : "FamilieParty · Minispiel";
    view.image = kartenMotiv(23, "Eigenes Motiv: Marktplatz mit Zielscheibe und wanderndem Zeiger");
    return view;
  },
  phone(state, playerId, players, now, phase) {
    const runde = duellTippRunde(state, now);
    const eigener = state.tipps.find((tipp) => tipp.playerId === playerId && tipp.runde === runde);
    const siege = duellTippSiege(state, players)[playerId] ?? 0;
    return cardPhone(
      "karte-23-marktplatz-duell-tipp",
      phase,
      "Marktplatz: Duell-Tipp",
      "Tippe, wenn das Ziel in der Mitte steht.",
      "tap",
      {
        detail: `Runde ${runde + 1} von ${DUEL_TIPP_RUNDEN} · ${siege} Runden gewonnen`,
        disabled: phase !== "task" || Boolean(eigener) || state.entschiedenAt !== null,
        submitted: Boolean(eigener),
        status: eigener
          ? `${Math.round(abweichung(eigener))} Schritte daneben.`
          : phase === "task"
            ? "Das Ziel wandert. Ein Tipp pro Runde."
            : "",
        hand: "Ein Tipp, dann ist die Runde für dich zu.",
      },
    );
  },
};

export default duellTipp;
