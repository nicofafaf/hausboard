/**
 * Karte 29 · Neckarsteg: Pegelduell (Neckar, 7 s, Muster D + E).
 *
 * Zwei Fähnchen im Wasser: Beide Handys schätzen gleichzeitig den Abstand in
 * Zentimetern. Die kleinste Abweichung gewinnt; bei Gleichstand entscheidet
 * das Stechen – dieselben Fähnchen, aber ohne Skala am TV.
 *
 * Die Pegelbezüge sind belegt, nicht erfunden:
 * - Pegel HEILBRONN SCHLEUSE UP, Neckar-km 113,3, Pegelnullpunkt 148,82 m
 *   ü. NHN, Wasserstand am 07.12.2026 rund 218 cm. Quelle: PEGELONLINE der
 *   Wasserstraßen- und Schifffahrtsverwaltung des Bundes, Datenlizenz
 *   Deutschland – Zero 2.0.
 * Fahne A steht am Pegelnullpunkt (0 cm), Fahne B auf dem belegten Stand von
 * 218 cm; der gesuchte Abstand ist damit 218 cm.
 */
import type {
  FamilyMinigameEvaluation,
  FamilyMinigameModule,
  FamilyMinigameRow,
} from "./types";
import { cardPhone, cardTv, copy, kartenMotiv, scoreCard, teamSetup } from "./karten-common";
import { PEGEL_QUELLE, PEGEL_START_CM } from "./minigame-08-neckarsteg-pegel";

export const PEGELDUELL_QUELLE = PEGEL_QUELLE;
/** Fahne A am Pegelnullpunkt, Fahne B auf dem belegten Stand. */
export const PEGELDUELL_FAHNE_A_CM = 0;
export const PEGELDUELL_FAHNE_B_CM = PEGEL_START_CM;
export const PEGELDUELL_ABSTAND_CM = PEGELDUELL_FAHNE_B_CM - PEGELDUELL_FAHNE_A_CM;
export const PEGELDUELL_RUNDEN_MS = 3_500;
export const PEGELDUELL_STECHEN_MS = 3_500;
export const PEGELDUELL_MAX_CM = 300;

interface Schaetzung {
  playerId: string;
  at: number;
  runde: number;
  cm: number;
}

interface PegelduellState {
  mode: ReturnType<typeof teamSetup>["mode"];
  teams: Record<string, string>;
  playAt: number;
  endsAt: number;
  /** Runde 0 mit Skala, Runde 1 als Stechen ohne Skala. */
  schaetzungen: Schaetzung[];
}

export function pegelduellRunde(state: { playAt: number }, at: number): number {
  return at - state.playAt >= PEGELDUELL_RUNDEN_MS ? 1 : 0;
}

export function pegelduellAbweichung(state: { schaetzungen: Schaetzung[] }, playerId: string, runde: number): number | null {
  const schaetzung = state.schaetzungen.find(
    (entry) => entry.playerId === playerId && entry.runde === runde,
  );
  return schaetzung ? Math.abs(schaetzung.cm - PEGELDUELL_ABSTAND_CM) : null;
}

const pegelduell: FamilyMinigameModule<PegelduellState> = {
  id: "karte-29-neckarsteg-pegelduell",
  title: "Neckarsteg: Pegelduell",
  description: "Zwei Fähnchen im Wasser: Schätzt den Abstand in Zentimetern, möglichst genau.",
  durationMs: 7_000,
  start(context) {
    return {
      ...teamSetup(context),
      playAt: context.playAt,
      endsAt: context.endsAt,
      schaetzungen: [],
    };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "estimate" && input.kind !== "slider") return state;
    const wert = Number(input.value);
    if (!Number.isFinite(wert)) return state;
    if (at < state.playAt || at > state.endsAt) return state;
    const runde = pegelduellRunde(state, at);
    if (state.schaetzungen.some((entry) => entry.playerId === playerId && entry.runde === runde)) {
      return state;
    }
    const next = copy(state);
    next.schaetzungen.push({
      playerId,
      at,
      runde,
      cm: Math.max(0, Math.min(PEGELDUELL_MAX_CM, Math.round(wert))),
    });
    return next;
  },
  evaluate(state, players) {
    const rows: FamilyMinigameRow[] = players.map((player) => {
      const erste = pegelduellAbweichung(state, player.id, 0);
      const stechen = pegelduellAbweichung(state, player.id, 1);
      return {
        playerId: player.id,
        name: player.name,
        // Kleinste Abweichung gewinnt; das Stechen zählt nur als Feinheit.
        score: erste === null ? -10_000 : 10_000 - erste * 10 - (stechen ?? 300),
        label:
          erste === null
            ? "keine Schätzung"
            : `${erste} cm daneben${stechen !== null ? ` · Stechen ${stechen} cm` : ""}`,
        valid: erste !== null,
      };
    });
    const evaluation: FamilyMinigameEvaluation = scoreCard(rows, players, state.mode, state.teams);
    const bester = [...rows].sort((a, b) => b.score - a.score)[0];
    const abweichung = bester ? pegelduellAbweichung(state, bester.playerId, 0) : null;
    evaluation.solution =
      bester?.valid && abweichung !== null
        ? `Abstand ${PEGELDUELL_ABSTAND_CM} cm · ${bester.name} liegt ${abweichung} cm daneben.`
        : `Der Abstand beträgt ${PEGELDUELL_ABSTAND_CM} cm (Pegelnullpunkt bis 218 cm).`;
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const stechen = pegelduellRunde(state, now) === 1;
    const zellen = Array.from({ length: 16 }, (_, index) => {
      const cm = index * 20;
      // Jede Fahne sitzt an genau einer Marke, nicht an zweien.
      const fahneA = Math.abs(cm - PEGELDUELL_FAHNE_A_CM) < 10;
      const fahneB = Math.abs(cm - PEGELDUELL_FAHNE_B_CM) < 10;
      const marke = fahneA ? "▲ A" : fahneB ? "▲ B" : "";
      return {
        label: stechen ? marke || "·" : `${cm}${marke ? ` ${marke}` : ""}`,
        tone: (fahneA || fahneB ? "mark" : "idle") as "mark" | "idle",
      };
    });
    const view = cardTv(
      "karte-29-neckarsteg-pegelduell",
      phase,
      "Neckarsteg: Pegelduell",
      phase === "result"
        ? "Die Auflösung."
        : stechen
          ? "Stechen: gleicher Abstand, aber ohne Skala."
          : "Schätzt den Abstand der beiden Fähnchen in Zentimetern.",
      phase === "result"
        ? (evaluation?.solution ?? null)
        : stechen
          ? "Runde 2 von 2 · ohne Teilung"
          : "Runde 1 von 2 · Teilung alle 20 cm",
      zellen,
      4,
      players.map((player) => {
        const erste = pegelduellAbweichung(state, player.id, 0);
        const stich = pegelduellAbweichung(state, player.id, 1);
        const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
        return {
          playerId: player.id,
          name: player.name,
          status:
            phase === "result"
              ? row?.label ?? "–"
              : erste === null
                ? "schätzt"
                : `Runde 1: ${erste} cm · Stechen: ${stich === null ? "offen" : `${stich} cm`}`,
          value: erste === null ? "?" : `${erste} cm`,
          tone: phase === "result" ? (row?.valid ? ("good" as const) : ("bad" as const)) : erste === null ? ("waiting" as const) : ("done" as const),
        };
      }),
    );
    view.kicker = state.mode === "duel" ? "FamilieParty · Duell" : "FamilieParty · Minispiel";
    view.image = kartenMotiv(29, "Eigenes Motiv: Neckarsteg mit zwei Pegelfahnen");
    return view;
  },
  phone(state, playerId, _players, now, phase) {
    const runde = pegelduellRunde(state, now);
    const eigene = pegelduellAbweichung(state, playerId, runde);
    const erste = pegelduellAbweichung(state, playerId, 0);
    return cardPhone(
      "karte-29-neckarsteg-pegelduell",
      phase,
      "Neckarsteg: Pegelduell",
      "Wie weit liegen die beiden Fähnchen auseinander?",
      "slider",
      {
        min: 0,
        max: PEGELDUELL_MAX_CM,
        step: 1,
        unit: "cm",
        confirmLabel: "Schätzung abgeben",
        detail: runde === 0 ? "Runde 1 von 2 · Teilung alle 20 cm" : "Stechen ohne Skala am TV.",
        disabled: phase !== "task" || eigene !== null,
        submitted: eigene !== null,
        status:
          eigene !== null
            ? `${eigene} cm daneben${runde === 0 ? " – jetzt das Stechen." : "."}`
            : phase === "task"
              ? erste === null
                ? "Eine Schätzung pro Runde. Der Abstand ist zwischen 0 und 300 cm."
                : "Stechen: noch einmal schätzen, diesmal ohne Teilung."
              : "",
      },
    );
  },
};

export default pegelduell;
