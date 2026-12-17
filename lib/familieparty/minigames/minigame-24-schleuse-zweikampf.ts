/**
 * Karte 24 · Schleuse: Zweikampf (Neckar, 8 s, Muster E).
 *
 * Vier Torsignale, zwei Handys: Wer zuerst tippt, während das Tor offen ist,
 * holt das Signal. Ein Tipp bei geschlossenem Tor sperrt 300 ms.
 *
 * Das Signal ist auch ohne Ton erkennbar: Das Tor leuchtet am TV sichtbar auf
 * und bleibt 400 ms offen.
 */
import type {
  FamilyMinigameEvaluation,
  FamilyMinigameModule,
  FamilyMinigamePlayer,
  FamilyMinigameRow,
} from "./types";
import { cardPhone, cardTv, copy, kartenMotiv, scoreCard, teamSetup } from "./karten-common";

export const ZWEIKAMPF_SIGNALE = 4;
export const ZWEIKAMPF_SIGNAL_MS = 400;
export const ZWEIKAMPF_SPERRE_MS = 300;
/** Erster Signalabstand 1,7 s: genug Zeit, um sich wieder zu sammeln. */
export const ZWEIKAMPF_ABSTAND_MS = 1_700;
export const ZWEIKAMPF_ERSTES_MS = 900;

interface Signal {
  at: number;
  until: number;
  sieger: string | null;
}

interface ZweikampfState {
  mode: ReturnType<typeof teamSetup>["mode"];
  teams: Record<string, string>;
  playAt: number;
  endsAt: number;
  signale: Signal[];
  sperre: Record<string, number>;
  tipps: { playerId: string; at: number; signal: number | null }[];
}

/** Das offene Tor zum Zeitpunkt `at`, sonst null. */
export function offenesSignal(state: { signale: Signal[] }, at: number): number | null {
  const index = state.signale.findIndex((signal) => signal.at <= at && at < signal.until);
  return index >= 0 ? index : null;
}

export function zweikampfSiege(state: { signale: Signal[] }): Record<string, number> {
  const siege: Record<string, number> = {};
  for (const signal of state.signale) {
    if (signal.sieger) siege[signal.sieger] = (siege[signal.sieger] ?? 0) + 1;
  }
  return siege;
}

const zweikampf: FamilyMinigameModule<ZweikampfState> = {
  id: "karte-24-schleuse-zweikampf",
  title: "Schleuse: Zweikampf",
  description: "Vier Torsignale: Wer zuerst tippt, holt das Signal.",
  durationMs: 8_000,
  start(context) {
    const signale: Signal[] = Array.from({ length: ZWEIKAMPF_SIGNALE }, (_, index) => {
      const at = context.playAt + ZWEIKAMPF_ERSTES_MS + index * ZWEIKAMPF_ABSTAND_MS;
      return { at, until: at + ZWEIKAMPF_SIGNAL_MS, sieger: null };
    }).filter((signal) => signal.until < context.endsAt);
    return {
      ...teamSetup(context),
      playAt: context.playAt,
      endsAt: context.endsAt,
      signale,
      sperre: Object.fromEntries(context.players.map((player) => [player.id, 0])),
      tipps: [],
    };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "tap") return state;
    if (at < state.playAt || at > state.endsAt) return state;
    if (at < (state.sperre[playerId] ?? 0)) return state;
    const signal = offenesSignal(state, at);
    const next = copy(state);
    next.tipps.push({ playerId, at, signal });
    if (signal === null) {
      next.sperre[playerId] = at + ZWEIKAMPF_SPERRE_MS;
      return next;
    }
    if (next.signale[signal].sieger !== null) return next;
    next.signale[signal].sieger = playerId;
    return next;
  },
  evaluate(state, players) {
    const siege = zweikampfSiege(state);
    const rows: FamilyMinigameRow[] = players.map((player) => {
      const gewonnen = siege[player.id] ?? 0;
      const eigene = state.tipps.filter((tipp) => tipp.playerId === player.id);
      const fehltipps = eigene.filter((tipp) => tipp.signal === null).length;
      return {
        playerId: player.id,
        name: player.name,
        // Wer gar nicht tippt, bekommt keinen Bonus fürs Warten.
        score: gewonnen * 1_000 + (eigene.length > 0 ? Math.max(0, 100 - fehltipps) : 0),
        label: `${gewonnen} von ${state.signale.length} Signalen${fehltipps ? ` · ${fehltipps} Fehltipps` : ""}`,
        valid: gewonnen > 0,
      };
    });
    const evaluation: FamilyMinigameEvaluation = scoreCard(rows, players, state.mode, state.teams);
    const bester = [...rows].sort((a, b) => b.score - a.score)[0];
    evaluation.solution = bester?.valid
      ? `${bester.name} holt ${siege[bester.playerId] ?? 0} von ${state.signale.length} Signalen.`
      : "Kein Signal getroffen: Das Tor war nur kurz offen.";
    evaluation.coreValues = Object.fromEntries(
      rows.map((row) => [
        row.playerId,
        {
          value: siege[row.playerId] ?? 0,
          display: `${siege[row.playerId] ?? 0} Signale`,
          unit: "Signale",
          better: "higher" as const,
          recordEligible: row.valid,
        },
      ]),
    );
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const offen = offenesSignal(state, now);
    const naechstes = state.signale.find((signal) => signal.at > now);
    const cells = state.signale.map((signal, index) => {
      if (index === offen) return { label: "TOR OFFEN", tone: "good" as const };
      if (signal.sieger) {
        const name = players.find((player) => player.id === signal.sieger)?.name ?? "jemand";
        return { label: `Signal ${index + 1} · ${name}`, tone: "active" as const };
      }
      return {
        label: signal.at > now ? `Signal ${index + 1}` : `Signal ${index + 1} · vorbei`,
        tone: "idle" as const,
      };
    });
    const view = cardTv(
      "karte-24-schleuse-zweikampf",
      phase,
      "Schleuse: Zweikampf",
      phase === "result"
        ? "Vorbei. Die Signale entscheiden."
        : offen !== null
          ? "JETZT – das Tor ist offen!"
          : "Warten. Erst tippen, wenn das Tor leuchtet.",
      phase === "result"
        ? (evaluation?.solution ?? null)
        : offen !== null
          ? "Wer zuerst tippt, holt das Signal."
          : naechstes
            ? `Nächstes Signal in ${Math.max(0, Math.round((naechstes.at - now) / 100) / 10)} s`
            : "Kein weiteres Signal.",
      cells,
      2,
      players.map((player) => {
        const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
        const gesperrt = now < (state.sperre[player.id] ?? 0);
        return {
          playerId: player.id,
          name: player.name,
          status: phase === "result" ? row?.label ?? "–" : gesperrt ? "gesperrt" : "bereit",
          value: `${zweikampfSiege(state)[player.id] ?? 0} Signale`,
          tone: phase === "result" ? (row?.valid ? ("good" as const) : ("bad" as const)) : gesperrt ? ("bad" as const) : ("waiting" as const),
        };
      }),
    );
    view.kicker = state.mode === "duel" ? "FamilieParty · Duell" : "FamilieParty · Minispiel";
    view.image = kartenMotiv(24, "Eigenes Motiv: Schleusentor mit zwei Hebeln");
    return view;
  },
  phone(state, playerId, players, now, phase) {
    const gesperrt = now < (state.sperre[playerId] ?? 0);
    const siege = zweikampfSiege(state)[playerId] ?? 0;
    return cardPhone(
      "karte-24-schleuse-zweikampf",
      phase,
      "Schleuse: Zweikampf",
      "Tippe, sobald das Tor am TV leuchtet.",
      "tap",
      {
        detail: `${siege} von ${state.signale.length} Signalen · ein Tipp bei geschlossenem Tor sperrt 300 ms`,
        disabled: phase !== "task" || gesperrt,
        status: gesperrt
          ? "Gesperrt – 300 ms Pause."
          : phase === "task"
            ? "Das Tor siehst du am TV. Es leuchtet auf."
            : "",
        hand: "Ein großer Knopf. Nicht vor dem Signal tippen.",
      },
    );
  },
};

export default zweikampf;

/** Nur für Tests und die Anzeige: die vier Signale einer Runde. */
export function zweikampfSignale(state: ZweikampfState): Signal[] {
  return state.signale;
}
