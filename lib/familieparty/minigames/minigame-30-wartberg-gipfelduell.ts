/**
 * Karte 30 · Wartberg: Gipfelduell (Böckingen & draußen, 12 s, Muster E).
 *
 * Zwei Kletterer am Wartbergturm – aber schneller und härter als in Karte 26:
 * Ein Griff leuchtet 650 ms nach dem anderen auf (Karte 26: 900 ms), das
 * Trefferfenster ist nur 420 ms breit (26: 700 ms), und ab dem zwölften Griff
 * beschleunigt der Aufstieg auf 550 ms. Ein Fehlgriff kostet zwei Sprossen
 * statt einer.
 *
 * Wertung: Höhe nach Ablauf. Die Griffe wechseln wie am Turm zwischen links
 * und rechts.
 */
import type {
  FamilyMinigameEvaluation,
  FamilyMinigameModule,
  FamilyMinigamePlayer,
  FamilyMinigameRow,
} from "./types";
import { cardPhone, cardTv, copy, kartenMotiv, scoreCard, teamSetup } from "./karten-common";

export const GIPFEL_GRIFFE = 18;
export const GIPFEL_GRIFF_MS = 650;
export const GIPFEL_GRIFF_SCHNELL_MS = 550;
export const GIPFEL_FENSTER_MS = 420;
export const GIPFEL_ERSTER_MS = 400;
export const GIPFEL_TEMPOWECHSEL = 12;
/** Ein Fehlgriff kostet zwei Sprossen – doppelt so hart wie in Karte 26. */
export const GIPFEL_STRAFE = 2;

export type GipfelSeite = "links" | "rechts";

interface Griff {
  at: number;
  bis: number;
  seite: GipfelSeite;
}

interface GipfelState {
  mode: ReturnType<typeof teamSetup>["mode"];
  teams: Record<string, string>;
  playAt: number;
  endsAt: number;
  griffe: Griff[];
  tipps: { playerId: string; at: number; seite: GipfelSeite }[];
}

export interface GipfelStand {
  hoehe: number;
  griffe: number;
  gefehlt: number;
}

export function offenerGipfelgriff(state: { griffe: Griff[] }, at: number): number | null {
  const index = state.griffe.findIndex((griff) => griff.at <= at && at < griff.bis);
  return index >= 0 ? index : null;
}

/** Höhe je Person; `now` lässt die Zukunft unangetastet. */
export function gipfelStand(
  state: GipfelState,
  playerId: string,
  now = Number.POSITIVE_INFINITY,
): GipfelStand {
  const eigene = state.tipps
    .filter((tipp) => tipp.playerId === playerId)
    .sort((a, b) => a.at - b.at);
  let hoehe = 0;
  let getroffen = 0;
  let gefehlt = 0;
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
    } else {
      if (tipp) verbraucht = tipp.at;
      hoehe = Math.max(0, hoehe - GIPFEL_STRAFE);
      gefehlt += 1;
    }
  }
  return { hoehe, griffe: getroffen, gefehlt };
}

const gipfelduell: FamilyMinigameModule<GipfelState> = {
  id: "karte-30-wartberg-gipfelduell",
  title: "Wartberg: Gipfelduell",
  description: "Schnelle Griffe am Wartbergturm: links, rechts, links – ein Fehlgriff kostet zwei Sprossen.",
  durationMs: 12_000,
  start(context) {
    const griffe: Griff[] = [];
    let at = context.playAt + GIPFEL_ERSTER_MS;
    for (let index = 0; index < GIPFEL_GRIFFE; index += 1) {
      const bis = Math.min(at + GIPFEL_FENSTER_MS, context.endsAt);
      if (bis <= at) break;
      griffe.push({ at, bis, seite: index % 2 === 0 ? "links" : "rechts" });
      at += index + 1 >= GIPFEL_TEMPOWECHSEL ? GIPFEL_GRIFF_SCHNELL_MS : GIPFEL_GRIFF_MS;
    }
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
    if (state.tipps.length > 500) return state;
    const next = copy(state);
    next.tipps.push({ playerId, at, seite });
    return next;
  },
  evaluate(state, players: FamilyMinigamePlayer[]) {
    const rows: FamilyMinigameRow[] = players.map((player) => {
      const stand = gipfelStand(state, player.id);
      return {
        playerId: player.id,
        name: player.name,
        score: stand.hoehe * 1_000 + stand.griffe,
        label: `${stand.hoehe} hoch · ${stand.griffe} Griffe · ${stand.gefehlt} gefehlt`,
        valid: stand.griffe > 0,
      };
    });
    const evaluation: FamilyMinigameEvaluation = scoreCard(rows, players, state.mode, state.teams);
    const bester = [...rows].sort((a, b) => b.score - a.score)[0];
    evaluation.solution = bester?.valid
      ? `${bester.name} steht bei ${gipfelStand(state, bester.playerId).hoehe} von ${state.griffe.length} Griffen – 650 ms Takt, Fehlgriff −2.`
      : "Niemand hat einen Griff erwischt: 650 ms Takt, 420 ms Fenster.";
    evaluation.coreValues = Object.fromEntries(
      rows.map((row) => [
        row.playerId,
        {
          value: gipfelStand(state, row.playerId).hoehe,
          display: `${gipfelStand(state, row.playerId).hoehe} hoch`,
          unit: "Griffe",
          better: "higher" as const,
          recordEligible: row.valid,
        },
      ]),
    );
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const offen = offenerGipfelgriff(state, now);
    const cells = state.griffe.map((griff, index) => {
      if (index === offen) return { label: `${index + 1} · ${griff.seite}`, tone: "active" as const };
      return {
        label: `${index + 1} · ${griff.seite}`,
        tone: phase === "result" ? ("good" as const) : ("idle" as const),
      };
    });
    const view = cardTv(
      "karte-30-wartberg-gipfelduell",
      phase,
      "Wartberg: Gipfelduell",
      phase === "result"
        ? "Oben ist oben. Die Höhe entscheidet."
        : offen !== null
          ? `JETZT ${state.griffe[offen].seite} tippen!`
          : "Der nächste Griff kommt schneller als am Turm.",
      phase === "result"
        ? (evaluation?.solution ?? null)
        : `650 ms Takt · ab Griff ${GIPFEL_TEMPOWECHSEL} nur noch ${GIPFEL_GRIFF_SCHNELL_MS} ms · Fehlgriff −${GIPFEL_STRAFE}`,
      cells,
      6,
      players.map((player) => {
        const stand = gipfelStand(state, player.id, now);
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
    view.image = kartenMotiv(30, "Eigenes Motiv: Wartbergturm mit Gipfelfahne");
    return view;
  },
  phone(state, playerId, _players, now, phase) {
    const stand = gipfelStand(state, playerId, now);
    return cardPhone(
      "karte-30-wartberg-gipfelduell",
      phase,
      "Wartberg: Gipfelduell",
      "Tippe die Seite, die am TV aufleuchtet.",
      "choice",
      {
        layout: "zones",
        columns: 2,
        options: [
          { id: "links", label: "◀ links" },
          { id: "rechts", label: "rechts ▶" },
        ],
        detail: `Höhe ${stand.hoehe} · ${stand.griffe} Griffe · ${stand.gefehlt} gefehlt`,
        disabled: phase !== "task",
        status:
          phase === "task"
            ? "Schnell: 650 ms, ab Griff 12 nur 550 ms. Fehlgriff kostet zwei."
            : "",
        hand: "Zwei Flächen: links und rechts.",
      },
    );
  },
};

export default gipfelduell;
