/**
 * Karte 27 · Altstadt: Brezelduell (Neckarsulm, 7 s, Muster E).
 *
 * Drei Würfe auf die Mitte der Brezel. Das Ziel schrumpft mit jeder Runde:
 * erst zählt das ganze Brett, dann nur noch Kreuz und Mitte, zuletzt allein
 * die Mitte. Gewertet wird die Summe der Abweichungen in Schritten – die
 * kleinste Summe gewinnt. Ein Wurf außerhalb des Ziels kostet zwei Schritte
 * zusätzlich.
 */
import type {
  FamilyMinigameEvaluation,
  FamilyMinigameModule,
  FamilyMinigamePlayer,
  FamilyMinigameRow,
} from "./types";
import { cardPhone, cardTv, copy, kartenMotiv, scoreCard, teamSetup } from "./karten-common";

export const BREZEL_RUNDEN = 3;
export const BREZEL_RUNDEN_MS = 2_200;
/** Zielradius in Schritten je Runde: alles, Kreuz, nur die Mitte. */
export const BREZEL_ZIEL_RADIUS = [2, 1, 0] as const;
export const BREZEL_AUSSER_ZIEL = 2;

/** Neun Felder der Brezel: 0 oben links … 4 Mitte … 8 unten rechts. */
export const BREZEL_FELDER = [
  "↖",
  "↑",
  "↗",
  "←",
  "◉",
  "→",
  "↙",
  "↓",
  "↘",
] as const;

export function brezelAbweichung(feld: number, radius: number): number {
  const x = (feld % 3) - 1;
  const y = Math.floor(feld / 3) - 1;
  const schritte = Math.abs(x) + Math.abs(y);
  return schritte + (schritte > radius ? BREZEL_AUSSER_ZIEL : 0);
}

export function brezelRunde(state: { playAt: number }, at: number): number {
  const index = Math.floor(Math.max(0, at - state.playAt) / BREZEL_RUNDEN_MS);
  return Math.max(0, Math.min(BREZEL_RUNDEN - 1, index));
}

interface Wurf {
  playerId: string;
  at: number;
  runde: number;
  feld: number;
  abweichung: number;
}

interface BrezelState {
  mode: ReturnType<typeof teamSetup>["mode"];
  teams: Record<string, string>;
  playAt: number;
  endsAt: number;
  wuerfe: Wurf[];
}

const brezelduell: FamilyMinigameModule<BrezelState> = {
  id: "karte-27-altstadt-brezelduell",
  title: "Altstadt: Brezelduell",
  description: "Drei Würfe auf die Mitte der Brezel; das Ziel schrumpft mit jeder Runde.",
  durationMs: 7_000,
  start(context) {
    return {
      ...teamSetup(context),
      playAt: context.playAt,
      endsAt: context.endsAt,
      wuerfe: [],
    };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "choice") return state;
    const feld = Number(input.value);
    if (!Number.isInteger(feld) || feld < 0 || feld >= BREZEL_FELDER.length) return state;
    if (at < state.playAt || at > state.endsAt) return state;
    const runde = brezelRunde(state, at);
    if (state.wuerfe.some((wurf) => wurf.playerId === playerId && wurf.runde === runde)) return state;
    const next = copy(state);
    next.wuerfe.push({
      playerId,
      at,
      runde,
      feld,
      abweichung: brezelAbweichung(feld, BREZEL_ZIEL_RADIUS[runde]),
    });
    return next;
  },
  evaluate(state, players) {
    const rows: FamilyMinigameRow[] = players.map((player) => {
      const eigene = state.wuerfe.filter((wurf) => wurf.playerId === player.id);
      const summe = eigene.reduce((sum, wurf) => sum + wurf.abweichung, 0);
      const mitte = eigene.filter((wurf) => wurf.feld === 4).length;
      return {
        playerId: player.id,
        name: player.name,
        // Kleinste Summe gewinnt; scoreFlagship sortiert absteigend. Ohne Wurf
        // gibt es keinen Vorsprung – sonst sähe „nichts geworfen“ perfekt aus.
        score: eigene.length === 0 ? -1_000 : 100 - summe,
        label: `${summe} Schritte daneben · ${mitte} in der Mitte`,
        valid: eigene.length > 0,
      };
    });
    const evaluation: FamilyMinigameEvaluation = scoreCard(rows, players, state.mode, state.teams);
    const bester = [...rows].sort((a, b) => b.score - a.score)[0];
    evaluation.solution = bester?.valid
      ? `${bester.name} liegt insgesamt ${100 - bester.score} Schritte daneben.`
      : "Kein Wurf: Die Brezel bleibt ungeteilt.";
    evaluation.coreValues = Object.fromEntries(
      rows.map((row) => [
        row.playerId,
        {
          value: 100 - row.score,
          display: `${100 - row.score} Schritte`,
          unit: "Schritte",
          better: "lower" as const,
          recordEligible: row.valid,
        },
      ]),
    );
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const runde = brezelRunde(state, now);
    const radius = BREZEL_ZIEL_RADIUS[runde];
    const cells = BREZEL_FELDER.map((label, feld) => {
      const imZiel = brezelAbweichung(feld, radius) <= radius;
      return {
        label,
        tone:
          phase === "result"
            ? ((feld === 4 ? "good" : "idle") as "good" | "idle")
            : ((imZiel ? "active" : "hidden") as "active" | "hidden"),
      };
    });
    const view = cardTv(
      "karte-27-altstadt-brezelduell",
      phase,
      "Altstadt: Brezelduell",
      phase === "result"
        ? "Drei Würfe, eine Summe."
        : `Runde ${runde + 1} von ${BREZEL_RUNDEN}: Trefft die Mitte.`,
      phase === "result"
        ? (evaluation?.solution ?? null)
        : radius >= 2
          ? "Das ganze Brett ist Ziel. Ein Wurf daneben kostet zwei Schritte."
          : radius === 1
            ? "Das Ziel ist geschrumpft: nur Kreuz und Mitte zählen voll."
            : "Letzte Runde: nur die Mitte zählt voll.",
      cells,
      3,
      players.map((player) => {
        const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
        const wurf = state.wuerfe.find((entry) => entry.playerId === player.id && entry.runde === runde);
        const summe = state.wuerfe
          .filter((entry) => entry.playerId === player.id)
          .reduce((sum, entry) => sum + entry.abweichung, 0);
        return {
          playerId: player.id,
          name: player.name,
          status: phase === "result" ? row?.label ?? "–" : wurf ? `${wurf.abweichung} Schritte` : "noch offen",
          value: `${summe} daneben`,
          tone: phase === "result" ? (row?.valid ? ("good" as const) : ("bad" as const)) : wurf ? ("done" as const) : ("waiting" as const),
        };
      }),
    );
    view.kicker = state.mode === "duel" ? "FamilieParty · Duell" : "FamilieParty · Minispiel";
    view.image = kartenMotiv(27, "Eigenes Motiv: Brezel im Altstadt-Raster");
    return view;
  },
  phone(state, playerId, _players, now, phase) {
    const runde = brezelRunde(state, now);
    const wurf = state.wuerfe.find((entry) => entry.playerId === playerId && entry.runde === runde);
    const summe = state.wuerfe
      .filter((entry) => entry.playerId === playerId)
      .reduce((sum, entry) => sum + entry.abweichung, 0);
    return cardPhone(
      "karte-27-altstadt-brezelduell",
      phase,
      "Altstadt: Brezelduell",
      "Triff die Mitte der Brezel.",
      "choice",
      {
        layout: "zones",
        columns: 3,
        options: BREZEL_FELDER.map((label, feld) => ({ id: String(feld), label })),
        detail: `Runde ${runde + 1} von ${BREZEL_RUNDEN} · ${summe} Schritte daneben`,
        disabled: phase !== "task" || Boolean(wurf),
        submitted: Boolean(wurf),
        status: wurf
          ? `${wurf.abweichung} Schritte für diesen Wurf.`
          : phase === "task"
            ? "Ein Wurf pro Runde. Das Ziel schrumpft."
            : "",
        hand: "Neun Flächen; die Mitte ist die Brezelmitte.",
      },
    );
  },
};

export default brezelduell;
