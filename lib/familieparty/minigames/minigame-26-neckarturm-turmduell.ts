/**
 * Karte 26 · Neckarturm: Turmduell (Heilbronn Mitte, 12 s, Muster E).
 *
 * Zwei Kletterer an zwölf Griffen. Die Griffe leuchten kurz am TV auf, immer
 * im Wechsel links und rechts. Wer den Griff im Fenster mit der richtigen
 * Seite tippt, steigt; wer ihn verpasst, rutscht eine Sprosse zurück.
 * Gewertet wird die Höhe nach Ablauf.
 */
import type {
  FamilyMinigameEvaluation,
  FamilyMinigameModule,
  FamilyMinigamePlayer,
  FamilyMinigameRow,
} from "./types";
import { cardPhone, cardTv, copy, kartenMotiv, scoreCard, teamSetup } from "./karten-common";

export const TURM_GRIFFE = 12;
export const TURM_GRIFF_MS = 900;
export const TURM_FENSTER_MS = 700;
export const TURM_ERSTER_MS = 600;

export type TurmSeite = "links" | "rechts";

interface Griff {
  at: number;
  bis: number;
  seite: TurmSeite;
}

interface TurmState {
  mode: ReturnType<typeof teamSetup>["mode"];
  teams: Record<string, string>;
  playAt: number;
  endsAt: number;
  griffe: Griff[];
  tipps: { playerId: string; at: number; seite: TurmSeite }[];
}

/** Der Griff, der zum Zeitpunkt `at` offen ist, sonst null. */
export function offenerGriff(state: { griffe: Griff[] }, at: number): number | null {
  const index = state.griffe.findIndex((griff) => griff.at <= at && at < griff.bis);
  return index >= 0 ? index : null;
}

export interface TurmStand {
  hoehe: number;
  griffe: number;
  gerutscht: number;
}

/**
 * Höhe je Person: richtiger Griff im Fenster steigt, alles andere rutscht.
 * Mit `now` zählen nur die Griffe, die schon vorbei sind – mitten im Spiel
 * darf die Zukunft niemanden nach unten ziehen.
 */
export function turmStand(state: TurmState, playerId: string, now = Number.POSITIVE_INFINITY): TurmStand {
  const eigene = state.tipps
    .filter((tipp) => tipp.playerId === playerId)
    .sort((a, b) => a.at - b.at);
  let hoehe = 0;
  let getroffen = 0;
  let gerutscht = 0;
  let verbraucht = 0;
  for (const griff of state.griffe) {
    if (griff.bis > now) break;
    const tipp = eigene.find(
      (entry) => entry.at >= griff.at && entry.at < griff.bis && entry.at > verbraucht,
    );
    if (tipp && tipp.seite === griff.seite) {
      verbraucht = tipp.at;
      hoehe += 1;
      getroffen += 1;
    } else if (tipp) {
      verbraucht = tipp.at;
      hoehe = Math.max(0, hoehe - 1);
      gerutscht += 1;
    } else {
      // Griff verpasst: eine Sprosse zurück.
      hoehe = Math.max(0, hoehe - 1);
      gerutscht += 1;
    }
  }
  return { hoehe, griffe: getroffen, gerutscht };
}

const turmduell: FamilyMinigameModule<TurmState> = {
  id: "karte-26-neckarturm-turmduell",
  title: "Neckarturm: Turmduell",
  description: "Zwölf Griffe im Wechsel: links, rechts, links – wer oben ankommt, gewinnt.",
  durationMs: 12_000,
  start(context) {
    const griffe: Griff[] = Array.from({ length: TURM_GRIFFE }, (_, index) => {
      const at = context.playAt + TURM_ERSTER_MS + index * TURM_GRIFF_MS;
      const seite: TurmSeite = index % 2 === 0 ? "links" : "rechts";
      return { at, bis: Math.min(at + TURM_FENSTER_MS, context.endsAt), seite };
    }).filter((griff) => griff.bis > griff.at);
    return {
      ...teamSetup(context),
      playAt: context.playAt,
      endsAt: context.endsAt,
      griffe,
      tipps: [],
    };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "choice") return state;
    const seite = input.value === "links" || input.value === "rechts" ? input.value : null;
    if (!seite) return state;
    if (at < state.playAt || at > state.endsAt) return state;
    if (state.tipps.length > 400) return state;
    const next = copy(state);
    next.tipps.push({ playerId, at, seite });
    return next;
  },
  evaluate(state, players) {
    const rows: FamilyMinigameRow[] = players.map((player) => {
      const stand = turmStand(state, player.id);
      return {
        playerId: player.id,
        name: player.name,
        score: stand.hoehe * 1_000 + stand.griffe,
        label: `${stand.hoehe} hoch · ${stand.griffe} Griffe · ${stand.gerutscht} gerutscht`,
        valid: stand.griffe > 0,
      };
    });
    const evaluation: FamilyMinigameEvaluation = scoreCard(rows, players, state.mode, state.teams);
    const bester = [...rows].sort((a, b) => b.score - a.score)[0];
    evaluation.solution = bester?.valid
      ? `${bester.name} steht bei ${turmStand(state, bester.playerId).hoehe} von ${state.griffe.length} Griffen.`
      : "Niemand hat einen Griff erwischt.";
    evaluation.coreValues = Object.fromEntries(
      rows.map((row) => [
        row.playerId,
        {
          value: turmStand(state, row.playerId).hoehe,
          display: `${turmStand(state, row.playerId).hoehe} hoch`,
          unit: "Griffe",
          better: "higher" as const,
          recordEligible: row.valid,
        },
      ]),
    );
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const offen = offenerGriff(state, now);
    const cells = state.griffe.map((griff, index) => {
      if (index === offen) return { label: `${index + 1} · ${griff.seite}`, tone: "active" as const };
      return {
        label: `${index + 1} · ${griff.seite}`,
        tone: phase === "result" ? ("good" as const) : ("idle" as const),
      };
    });
    const view = cardTv(
      "karte-26-neckarturm-turmduell",
      phase,
      "Neckarturm: Turmduell",
      phase === "result"
        ? "Oben ist oben. Die Höhe entscheidet."
        : offen !== null
          ? `JETZT ${state.griffe[offen].seite} tippen!`
          : "Der nächste Griff leuchtet gleich auf.",
      phase === "result"
        ? (evaluation?.solution ?? null)
        : "Griffe leuchten im Wechsel: links, rechts, links …",
      cells,
      6,
      players.map((player) => {
        const stand = turmStand(state, player.id, now);
        const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
        return {
          playerId: player.id,
          name: player.name,
          status: phase === "result" ? row?.label ?? "–" : `${stand.hoehe} hoch`,
          value: `${stand.hoehe} / ${state.griffe.length}`,
          tone: phase === "result" ? (row?.valid ? ("good" as const) : ("bad" as const)) : ("waiting" as const),
        };
      }),
    );
    view.kicker = state.mode === "duel" ? "FamilieParty · Duell" : "FamilieParty · Minispiel";
    view.image = kartenMotiv(26, "Eigenes Motiv: Neckarturm mit Klettergriffen");
    return view;
  },
  phone(state, playerId, _players, now, phase) {
    const stand = turmStand(state, playerId, now);
    return cardPhone(
      "karte-26-neckarturm-turmduell",
      phase,
      "Neckarturm: Turmduell",
      "Tippe die Seite, die am TV aufleuchtet.",
      "choice",
      {
        layout: "zones",
        columns: 2,
        options: [
          { id: "links", label: "◀ links" },
          { id: "rechts", label: "rechts ▶" },
        ],
        detail: `Höhe ${stand.hoehe} · ${stand.griffe} Griffe · ${stand.gerutscht} gerutscht`,
        disabled: phase !== "task",
        status:
          phase === "task"
            ? now >= state.playAt
              ? "Immer im Wechsel: links, rechts, links."
              : "Gleich geht es los."
            : "",
        hand: "Zwei Flächen: links und rechts.",
      },
    );
  },
};

export default turmduell;
