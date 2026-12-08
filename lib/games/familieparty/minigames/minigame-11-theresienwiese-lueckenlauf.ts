/**
 * Karte 11 · Theresienwiese: Lückenlauf (Böckingen & draußen, 8 s, Muster B).
 *
 * Ein Zeiger läuft über ein Papierband mit einer Lücke. Im richtigen Moment
 * stoppen: drei Versuche, gewertet wird der beste Abstand zur Lückenmitte.
 * Ein Treffer in der Lücke bringt einen kleinen Bonus, die Mitte den vollen.
 *
 * Am TV liegen Band, Lücke und Zeiger; am Handy ist die ganze Fläche ein
 * großer Tipp-Knopf. Text steht im DOM, es wird nichts gezeichnet.
 */
import type {
  FamilyMinigameEvaluation,
  FamilyMinigameModule,
  FamilyMinigameRow,
} from "./types";
import { scoreRows } from "./scoring";
import { cardPhone, cardTv, copy } from "./karten-common";

export const LUECKE_VERSUCHE = 3;
export const LUECKE_PERIODE_MS = 2_000;
/** Breite der Lücke als Anteil des Bandes. */
export const LUECKE_BREITE = 0.12;
export const LUECKE_FELDER = 21;

interface LueckeState {
  playAt: number;
  endsAt: number;
  /** Mitte der Lücke, 0 bis 1. */
  center: number;
  attempts: Record<string, number[]>;
}

/** Zeigerstellung zur Serverzeit, 0 bis 1. */
export function lueckeZeiger(state: { playAt: number }, at: number): number {
  const phase = ((at - state.playAt) % LUECKE_PERIODE_MS) / LUECKE_PERIODE_MS;
  return (phase + 1) % 1;
}

function abstand(center: number, position: number): number {
  const roh = Math.abs(center - position);
  return Math.min(roh, 1 - roh);
}

const theresienwieseLueckenlauf: FamilyMinigameModule<LueckeState> = {
  id: "karte-11-theresienwiese-lueckenlauf",
  title: "Theresienwiese: Lückenlauf",
  description: "Ein Zeiger läuft über ein Band mit Lücke: Stoppe im richtigen Moment.",
  durationMs: 8_000,
  start(context) {
    // Mitte zwischen 30 und 70 Prozent in festen Schritten, nie am Rand.
    const center = 0.3 + 0.1 * Math.floor(context.random() * 5);
    return {
      playAt: context.playAt,
      endsAt: context.endsAt,
      center,
      attempts: Object.fromEntries(context.players.map((player) => [player.id, []])),
    };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "tap") return state;
    if (at < state.playAt || at > state.endsAt) return state;
    const mine = state.attempts[playerId];
    if (!mine || mine.length >= LUECKE_VERSUCHE) return state;
    const treffer = abstand(state.center, lueckeZeiger(state, at));
    return {
      ...copy(state),
      attempts: { ...state.attempts, [playerId]: [...mine, treffer] },
    };
  },
  evaluate(state, players) {
    const rows: FamilyMinigameRow[] = players.map((player) => {
      const mine = state.attempts[player.id] ?? [];
      const best = mine.length === 0 ? 1 : Math.min(...mine);
      const drin = best <= LUECKE_BREITE / 2;
      const mitte = best <= LUECKE_BREITE / 6;
      // Der Abstand trägt die Wertung; der Trefferbonus ist bewusst klein.
      const score = mine.length === 0 ? 0 : Math.round((1 - best) * 1_000_000) + (mitte ? 5_000 : drin ? 2_000 : 0);
      return {
        playerId: player.id,
        name: player.name,
        score,
        label:
          mine.length === 0
            ? "kein Versuch"
            : `${(best * 100).toFixed(1)} % daneben${mitte ? " · Mitte" : drin ? " · in der Lücke" : ""}`,
        valid: mine.length > 0,
      };
    });
    const evaluation: FamilyMinigameEvaluation = scoreRows(rows, players);
    evaluation.coreValues = Object.fromEntries(
      rows.map((row) => {
        const mine = state.attempts[row.playerId] ?? [];
        const best = mine.length === 0 ? 1 : Math.min(...mine);
        return [
          row.playerId,
          {
            value: Math.round(best * 1_000),
            display:
              mine.length === 0 ? "kein Versuch" : `${(best * 100).toFixed(1)} % daneben`,
            unit: "%",
            better: "lower" as const,
            recordEligible: mine.length > 0,
          },
        ];
      }),
    );
    evaluation.solution = `Lücke bei ${Math.round(state.center * 100)} % des Bandes`;
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const zeiger = lueckeZeiger(state, now);
    const halb = LUECKE_BREITE / 2;
    const cells = Array.from({ length: LUECKE_FELDER }, (_, index) => {
      const position = (index + 0.5) / LUECKE_FELDER;
      const inLuecke = abstand(state.center, position) <= halb;
      const istZeiger = phase !== "result" && index === Math.min(LUECKE_FELDER - 1, Math.floor(zeiger * LUECKE_FELDER));
      if (istZeiger) return { label: "▲", tone: "active" as const };
      if (phase === "result" && inLuecke) return { label: "Lücke", tone: "good" as const };
      return { label: inLuecke ? "Lücke" : "·", tone: "idle" as const };
    });
    return cardTv(
      "karte-11-theresienwiese-lueckenlauf",
      phase,
      "Theresienwiese: Lückenlauf",
      phase === "result"
        ? `Lücke bei ${Math.round(state.center * 100)} %`
        : "Stoppe den Zeiger in der Lücke.",
      `Drei Versuche · die Mitte bringt den Bonus`,
      cells,
      7,
      players.map((player) => {
        const mine = state.attempts[player.id] ?? [];
        const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
        return {
          playerId: player.id,
          name: player.name,
          status:
            phase === "result"
              ? row?.label ?? "–"
              : mine.length === 0
                ? "noch kein Versuch"
                : `${mine.length} von ${LUECKE_VERSUCHE}`,
          value: `${mine.length}/${LUECKE_VERSUCHE}`,
          tone: phase === "result"
            ? row?.valid
              ? ("good" as const)
              : ("bad" as const)
            : mine.length === 0
              ? ("waiting" as const)
              : ("done" as const),
        };
      }),
    );
  },
  phone(state, playerId, _players, _now, phase) {
    const mine = state.attempts[playerId] ?? [];
    return cardPhone(
      "karte-11-theresienwiese-lueckenlauf",
      phase,
      "Theresienwiese: Lückenlauf",
      "Tippe, wenn der Zeiger in der Lücke ist.",
      "tap",
      {
        hand: "Daumen bereit, dann tippen.",
        detail: `Versuch ${Math.min(LUECKE_VERSUCHE, mine.length + 1)} von ${LUECKE_VERSUCHE}`,
        submitted: mine.length >= LUECKE_VERSUCHE,
        disabled: phase !== "task" || mine.length >= LUECKE_VERSUCHE,
        status:
          mine.length >= LUECKE_VERSUCHE
            ? `Alle ${LUECKE_VERSUCHE} Versuche gespielt.`
            : mine.length === 0
              ? "Erster Versuch."
              : `Versuch ${mine.length + 1}.`,
      },
    );
  },
};

export default theresienwieseLueckenlauf;
