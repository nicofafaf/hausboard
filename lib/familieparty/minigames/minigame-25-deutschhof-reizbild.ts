/**
 * Karte 25 · Deutschhof: Reizbild (Bildung, 7 s, Muster E).
 *
 * Fünf Motive und ein Schatten: Der Schatten beschreibt ein Motiv, das am TV
 * als dunkle Silhouette steht. Wer zuerst das passende Motiv tippt, holt die
 * Runde; ein Fehltipp sperrt 300 ms. Best-of-five – wer zuerst drei Runden hat,
 * gewinnt das Duell.
 *
 * Die Motive sind echte Bauwerke und Orte aus Heilbronn (wie Karte 09 als Text,
 * keine Platzhalterbilder). Der Schatten nennt nur sichtbare Merkmale.
 */
import type {
  FamilyMinigameEvaluation,
  FamilyMinigameModule,
  FamilyMinigamePlayer,
  FamilyMinigameRow,
} from "./types";
import { cardPhone, cardTv, copy, kartenMotiv, scoreCard, teamSetup } from "./karten-common";

interface Schatten {
  motiv: string;
  /** Was man von der Silhouette sieht – ohne den Namen zu nennen. */
  schatten: string;
}

/** Neun Motive, je mit einer erkennbaren Silhouette. */
export const REIZ_SCHATTEN: Schatten[] = [
  { motiv: "Kilianskirche", schatten: "zwei Türme, der höhere mit spitzem Helm" },
  { motiv: "Rathaus", schatten: "breiter Bau mit Uhr und offenen Arkaden" },
  { motiv: "Bollwerksturm", schatten: "runder Wehrturm mit dicker Mauer" },
  { motiv: "Wartbergturm", schatten: "schlanker Aussichtsturm auf einer Kuppe" },
  { motiv: "Käthchenhaus", schatten: "schmales Haus mit prächtiger Steinfassade" },
  { motiv: "Neckarsteg", schatten: "flache Brücke über dem Fluss" },
  { motiv: "experimenta", schatten: "hoher Glasbau mit schräger Kante" },
  { motiv: "Deutschhof", schatten: "Klosterhof mit rundem Treppenturm" },
  { motiv: "Stadtgalerie", schatten: "lange Glasfront mit Passarelle" },
];

export const REIZ_RUNDEN = 5;
export const REIZ_RUNDEN_MS = 1_300;
export const REIZ_SPERRE_MS = 300;
export const REIZ_SIEGE_ZUM_SIEG = 3;
export const REIZ_OPTIONEN = 5;

interface ReizRunde {
  motiv: string;
  schatten: string;
  optionen: string[];
}

interface ReizState {
  mode: ReturnType<typeof teamSetup>["mode"];
  teams: Record<string, string>;
  playAt: number;
  endsAt: number;
  runden: ReizRunde[];
  sieger: (string | null)[];
  sperre: Record<string, number>;
  tipps: { playerId: string; at: number; runde: number; motiv: string; richtig: boolean }[];
}

export function reizRundeAt(state: { playAt: number; runden: ReizRunde[] }, at: number): number {
  const index = Math.floor(Math.max(0, at - state.playAt) / REIZ_RUNDEN_MS);
  return Math.max(0, Math.min(state.runden.length - 1, index));
}

export function reizSiege(state: { sieger: (string | null)[] }): Record<string, number> {
  const siege: Record<string, number> = {};
  for (const id of state.sieger) if (id) siege[id] = (siege[id] ?? 0) + 1;
  return siege;
}

const reizbild: FamilyMinigameModule<ReizState> = {
  id: "karte-25-deutschhof-reizbild",
  title: "Deutschhof: Reizbild",
  description: "Fünf Motive, ein Schatten: Wer erkennt das Motiv zuerst?",
  durationMs: 7_000,
  start(context) {
    const runden: ReizRunde[] = Array.from({ length: REIZ_RUNDEN }, (_, index) => {
      const treffer = REIZ_SCHATTEN[index % REIZ_SCHATTEN.length];
      const rest = REIZ_SCHATTEN.filter((entry) => entry.motiv !== treffer.motiv);
      const gezogen = [...rest]
        .map((entry) => ({ entry, wert: context.random() }))
        .sort((a, b) => a.wert - b.wert)
        .slice(0, REIZ_OPTIONEN - 1)
        .map((item) => item.entry.motiv);
      const optionen = [treffer.motiv, ...gezogen]
        .map((motiv) => ({ motiv, wert: context.random() }))
        .sort((a, b) => a.wert - b.wert)
        .map((item) => item.motiv);
      return { motiv: treffer.motiv, schatten: treffer.schatten, optionen };
    });
    return {
      ...teamSetup(context),
      playAt: context.playAt,
      endsAt: context.endsAt,
      runden,
      sieger: Array.from({ length: runden.length }, () => null),
      sperre: Object.fromEntries(context.players.map((player) => [player.id, 0])),
      tipps: [],
    };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "choice") return state;
    const motiv = String(input.value ?? "");
    if (at < state.playAt || at > state.endsAt) return state;
    if (at < (state.sperre[playerId] ?? 0)) return state;
    const runde = reizRundeAt(state, at);
    if (state.sieger[runde] !== null) return state;
    const richtig = state.runden[runde].motiv === motiv;
    const next = copy(state);
    next.tipps.push({ playerId, at, runde, motiv, richtig });
    if (richtig) next.sieger[runde] = playerId;
    else next.sperre[playerId] = at + REIZ_SPERRE_MS;
    return next;
  },
  endsAt(state, now) {
    const siege = reizSiege(state);
    const entschieden = Object.values(siege).some((wert) => wert >= REIZ_SIEGE_ZUM_SIEG);
    if (!entschieden) return null;
    const bis = state.playAt + state.runden.length * REIZ_RUNDEN_MS;
    return bis > now ? Math.min(state.endsAt, bis) : null;
  },
  evaluate(state, players) {
    const siege = reizSiege(state);
    const rows: FamilyMinigameRow[] = players.map((player) => {
      const eigene = state.tipps.filter((tipp) => tipp.playerId === player.id);
      const fehltipps = eigene.filter((tipp) => !tipp.richtig).length;
      return {
        playerId: player.id,
        name: player.name,
        // Wer nur wartet, sammelt keinen Bonuszähler.
        score:
          (siege[player.id] ?? 0) * 1_000 +
          (eigene.length > 0 ? Math.max(0, 100 - fehltipps) : 0),
        label: `${siege[player.id] ?? 0} von ${state.runden.length} Runden${fehltipps ? ` · ${fehltipps} Fehltipps` : ""}`,
        valid: (siege[player.id] ?? 0) > 0,
      };
    });
    const evaluation: FamilyMinigameEvaluation = scoreCard(rows, players, state.mode, state.teams);
    const bester = [...players].sort(
      (a, b) => (siege[b.id] ?? 0) - (siege[a.id] ?? 0) || a.name.localeCompare(b.name, "de"),
    )[0];
    evaluation.solution =
      bester && (siege[bester.id] ?? 0) > 0
        ? `${bester.name} erkennt ${siege[bester.id]} von ${state.runden.length} Schatten zuerst.`
        : "Kein Motiv erkannt: Der Schatten bleibt stehen.";
    evaluation.coreValues = Object.fromEntries(
      rows.map((row) => [
        row.playerId,
        {
          value: siege[row.playerId] ?? 0,
          display: `${siege[row.playerId] ?? 0} Runden`,
          unit: "Runden",
          better: "higher" as const,
          recordEligible: row.valid,
        },
      ]),
    );
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const runde = reizRundeAt(state, now);
    const aktuell = state.runden[runde];
    const cells = aktuell.optionen.map((motiv) => ({
      label: motiv,
      tone:
        phase === "result"
          ? ((motiv === aktuell.motiv ? "good" : "idle") as "good" | "idle")
          : ((state.sieger[runde] && motiv === aktuell.motiv ? "good" : "idle") as "good" | "idle"),
    }));
    const view = cardTv(
      "karte-25-deutschhof-reizbild",
      phase,
      "Deutschhof: Reizbild",
      phase === "result"
        ? "Vorbei. Die Runden entscheiden."
        : `Schatten: ${aktuell.schatten}.`,
      phase === "result"
        ? (evaluation?.solution ?? null)
        : `Runde ${runde + 1} von ${state.runden.length} · fünf Motive, ein Schatten`,
      cells,
      5,
      players.map((player) => {
        const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
        const eigen = state.tipps.find((tipp) => tipp.playerId === player.id && tipp.runde === runde);
        return {
          playerId: player.id,
          name: player.name,
          status:
            phase === "result"
              ? row?.label ?? "–"
              : state.sieger[runde] === player.id
                ? "zuerst erkannt"
                : eigen
                  ? "daneben"
                  : "sucht",
          value: `${reizSiege(state)[player.id] ?? 0} Runden`,
          tone: phase === "result" ? (row?.valid ? ("good" as const) : ("bad" as const)) : state.sieger[runde] === player.id ? ("good" as const) : ("waiting" as const),
        };
      }),
    );
    view.kicker = state.mode === "duel" ? "FamilieParty · Duell" : "FamilieParty · Minispiel";
    view.image = kartenMotiv(25, "Eigenes Motiv: Schattenriss am Deutschhof");
    return view;
  },
  phone(state, playerId, players, now, phase) {
    const runde = reizRundeAt(state, now);
    const aktuell = state.runden[runde];
    const gesperrt = now < (state.sperre[playerId] ?? 0);
    const siege = reizSiege(state)[playerId] ?? 0;
    return cardPhone(
      "karte-25-deutschhof-reizbild",
      phase,
      "Deutschhof: Reizbild",
      "Welches Motiv wirft diesen Schatten?",
      "choice",
      {
        layout: "zones",
        columns: 2,
        options: aktuell.optionen.map((motiv) => ({ id: motiv, label: motiv })),
        detail: `Runde ${runde + 1} von ${state.runden.length} · ${siege} Runden · Fehltipp sperrt 300 ms`,
        disabled: phase !== "task" || gesperrt || state.sieger[runde] !== null,
        submitted: state.sieger[runde] === playerId,
        status: gesperrt
          ? "Gesperrt – 300 ms Pause."
          : state.sieger[runde] === playerId
            ? "Runde geholt."
            : phase === "task"
              ? "Der Schatten steht am TV."
              : "",
      },
    );
  },
};

export default reizbild;
