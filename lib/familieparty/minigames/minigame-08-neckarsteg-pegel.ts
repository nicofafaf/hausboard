/**
 * Karte 08 · Neckarsteg: Pegel (Neckar, 10 s, Muster D).
 *
 * Der Pegel steigt sichtbar; geschätzt wird der Stand nach Ablauf der Zeit in
 * Zentimetern. Am Handy ein Schieberegler von 0 bis 300 cm, am TV die Säule
 * mit Zentimeterteilung und die Hochwassermarke.
 *
 * Die Zahlen sind belegt, nicht erfunden:
 * - Pegel HEILBRONN SCHLEUSE UP, Neckar-km 113,3, Pegelnullpunkt 148,82 m
 *   ü. NHN, Wasserstand am 07.12.2026 rund 218 cm. Quelle: PEGELONLINE der
 *   Wasserstraßen- und Schifffahrtsverwaltung des Bundes, Datenlizenz
 *   Deutschland – Zero 2.0.
 * - Hochwassergrenze: Meldewasserstand 500 cm des HMO-Pegels Lauffen/Neckar
 *   (HMO-Nr. 24), der an die Integrierte Leitstelle Heilbronn meldet.
 *   Quelle: Hochwassermeldeordnung Baden-Württemberg, Fassung 1. April 2025,
 *   Nr. 24.
 * Der Anstieg innerhalb der zehn Sekunden ist Spielrahmen, kein Messwert.
 */
import type {
  FamilyMinigameEvaluation,
  FamilyMinigameModule,
  FamilyMinigameRow,
  FamilyMinigameTvCell,
} from "./types";
import { scoreRows } from "./scoring";
import { cardPhone, cardTv, copy } from "./karten-common";

/** Belegter Ausgangsstand in Zentimetern (PEGELONLINE, 07.12.2026). */
export const PEGEL_START_CM = 218;
export const PEGEL_MAX_CM = 300;
/** HMO-Meldewasserstand des Pegels Lauffen/Neckar in Zentimetern. */
export const PEGEL_HOCHWASSER_CM = 500;
export const PEGEL_QUELLE =
  "PEGELONLINE (WSV): Pegel Heilbronn Schleuse UP, km 113,3, 218 cm am 07.12.2026 · Hochwassermeldeordnung BW (1.4.2025), Nr. 24: Meldewasserstand Lauffen/Neckar 500 cm";
export const PEGEL_TEILUNG_CM = 20;

interface PegelState {
  playAt: number;
  endsAt: number;
  anstiegCm: number;
  guesses: Record<string, number | null>;
}

/** Stand zur Serverzeit; der Anstieg läuft linear bis zum Ende der Aufgabe. */
export function pegelStandCm(
  state: { playAt: number; endsAt: number; anstiegCm: number },
  now: number,
): number {
  const spanne = Math.max(1, state.endsAt - state.playAt);
  const anteil = Math.min(1, Math.max(0, (now - state.playAt) / spanne));
  return PEGEL_START_CM + Math.round(state.anstiegCm * anteil);
}

const neckarstegPegel: FamilyMinigameModule<PegelState> = {
  id: "karte-08-neckarsteg-pegel",
  title: "Neckarsteg: Pegel",
  description: "Der Pegel steigt: Schätze den Stand nach Ablauf der Zeit in Zentimetern.",
  durationMs: 10_000,
  start(context) {
    // 40 bis 80 cm Anstieg in Schritten von 5 cm, damit 300 cm nie überschritten wird.
    const anstiegCm = 40 + 5 * Math.floor(context.random() * 9);
    return {
      playAt: context.playAt,
      endsAt: context.endsAt,
      anstiegCm,
      guesses: Object.fromEntries(context.players.map((player) => [player.id, null])),
    };
  },
  input(state, playerId, input) {
    if (input.kind !== "estimate") return state;
    const value = Number(input.value);
    if (!Number.isFinite(value)) return state;
    if (!(playerId in state.guesses) || state.guesses[playerId] !== null) return state;
    return {
      ...copy(state),
      guesses: {
        ...state.guesses,
        [playerId]: Math.max(0, Math.min(PEGEL_MAX_CM, Math.round(value))),
      },
    };
  },
  evaluate(state, players) {
    const ziel = pegelStandCm(state, state.endsAt);
    const rows: FamilyMinigameRow[] = players.map((player) => {
      const guess = state.guesses[player.id];
      const valid = guess !== null;
      const abweichung = valid ? Math.abs(guess - ziel) : 0;
      return {
        playerId: player.id,
        name: player.name,
        // Kleinste Abweichung gewinnt; das negative Vorzeichen dreht die Rangfolge.
        score: valid ? 0 - abweichung : 0,
        label: valid ? `${guess} cm · ${abweichung} cm daneben` : "keine Schätzung",
        valid,
      };
    });
    const evaluation: FamilyMinigameEvaluation = scoreRows(rows, players);
    evaluation.coreValues = Object.fromEntries(
      rows.map((row) => {
        const guess = state.guesses[row.playerId];
        return [
          row.playerId,
          {
            value: guess === null ? 0 : Math.abs(guess - ziel),
            display: guess === null ? "keine Schätzung" : `${Math.abs(guess - ziel)} cm daneben`,
            unit: "cm",
            better: "lower" as const,
            recordEligible: guess !== null,
          },
        ];
      }),
    );
    evaluation.solution = `Echter Stand: ${ziel} cm · Hochwassermarke ${PEGEL_HOCHWASSER_CM} cm`;
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const stand = pegelStandCm(state, now);
    const ziel = pegelStandCm(state, state.endsAt);
    const felder = Math.ceil(PEGEL_MAX_CM / PEGEL_TEILUNG_CM);
    const cells: FamilyMinigameTvCell[] = Array.from({ length: felder }, (_, index) => {
      const wert = (index + 1) * PEGEL_TEILUNG_CM;
      const erreicht = wert <= (phase === "result" ? ziel : stand);
      return {
        label: `${wert}`,
        tone: erreicht ? ("active" as const) : ("idle" as const),
      };
    });
    // Die Hochwassergrenze liegt über dem Band: als beschriftete Marke am Rand.
    cells.push({
      label: `Hochwasser (${PEGEL_HOCHWASSER_CM} cm, außerhalb der Skala)`,
      tone: "mark",
    });
    const rows = players.map((player) => {
      const guess = state.guesses[player.id];
      const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
      return {
        playerId: player.id,
        name: player.name,
        status:
          phase === "result"
            ? row?.label ?? "–"
            : guess === null
              ? "schätzt noch"
              : `${guess} cm geschätzt`,
        value: guess === null ? "?" : `${guess} cm`,
        tone: phase === "result"
          ? row?.valid
            ? ("good" as const)
            : ("bad" as const)
          : guess === null
            ? ("waiting" as const)
            : ("done" as const),
      };
    });
    const view = cardTv(
      "karte-08-neckarsteg-pegel",
      phase,
      "Neckarsteg: Pegel",
      phase === "result"
        ? `Stand nach zehn Sekunden: ${ziel} cm`
        : "Wie hoch steht der Neckar, wenn die Zeit um ist?",
      `Ein Feld = ${PEGEL_TEILUNG_CM} cm · rechte Marke: Hochwasser ${PEGEL_HOCHWASSER_CM} cm, außerhalb der Skala`,
      cells,
      Math.ceil(felder / 2),
      rows,
    );
    if (phase === "result") {
      view.solution = players
        .map((player) => {
          const guess = state.guesses[player.id];
          return guess === null
            ? `${player.name}: keine Schätzung`
            : `${player.name}: ${guess} cm statt ${ziel} cm`;
        })
        .join(" · ");
      view.footer = PEGEL_QUELLE;
    }
    return view;
  },
  phone(state, playerId, _players, _now, phase) {
    const guess = state.guesses[playerId] ?? null;
    return cardPhone(
      "karte-08-neckarsteg-pegel",
      phase,
      "Neckarsteg: Pegel",
      "Wie hoch steht der Pegel nach Ablauf der Zeit?",
      "range",
      {
        min: 0,
        max: PEGEL_MAX_CM,
        step: 2,
        unit: "cm",
        confirmLabel: "Pegel schätzen",
        detail: "Schieber stellen, dann bestätigen.",
        submitted: guess !== null,
        disabled: phase !== "task" || guess !== null,
        status: guess === null ? "Schieber stellen, dann bestätigen." : `Deine Schätzung: ${guess} cm.`,
      },
    );
  },
};

export default neckarstegPegel;
