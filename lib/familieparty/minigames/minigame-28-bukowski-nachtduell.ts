/**
 * Karte 28 · Bukowski: Nachtduell (Böckingen & draußen, 14 s, Muster B + E).
 *
 * Im flackernden Licht des Bukowski zeigen sich vier Formen als Folge; beide
 * Duell-Handys tippen die Folge gleichzeitig nach. Jede geschaffte Runde ist
 * einen Schritt länger, ein Fehler nimmt nur die eigene Folge aus dem Spiel.
 *
 * Sicherheit: Die Folge taktet mit 700 ms je Schritt (350 ms an, 350 ms aus),
 * also mit 1,4 Hz – deutlich unter der 3-Hz-Grenze. Es wird nichts schnell
 * ein- und ausgeschaltet, und bei `prefers-reduced-motion` blendet das TV die
 * Felder weich über (siehe `app/familieparty.css`) statt hart zu schalten.
 *
 * Wertung: längste fehlerfreie Folge; bei gleicher Länge entscheidet die
 * schnellere Zeit (wer die Folge früher geschafft hat).
 */
import type {
  FamilyMinigameEvaluation,
  FamilyMinigameModule,
  FamilyMinigameRow,
} from "./types";
import { cardPhone, cardTv, copy, kartenMotiv, scoreCard, teamSetup } from "./karten-common";

export const NACHT_FORMEN = ["◯ Kreis", "✚ Kreuz", "★ Stern", "≋ Welle"] as const;
/** Ein Schritt: 350 ms sichtbar, 350 ms Pause – 1,4 Hz, nie über 3 Hz. */
export const NACHT_SCHRITT_MS = 700;
export const NACHT_LEUCHTEN_MS = 350;
export const NACHT_EBENEN = 6;
const NACHT_EINGABE_MS = 600;
const NACHT_LUFT_MS = 250;

interface NachtEbene {
  folge: number[];
  zeigeAb: number;
  zeigeBis: number;
  schliesstAt: number;
}

interface NachtFortschritt {
  ebene: number;
  index: number;
  best: number;
  bestAt: number | null;
  raus: boolean;
}

interface NachtState {
  mode: ReturnType<typeof teamSetup>["mode"];
  teams: Record<string, string>;
  playAt: number;
  endsAt: number;
  ebenen: NachtEbene[];
  fortschritt: Record<string, NachtFortschritt>;
}

function leererFortschritt(): NachtFortschritt {
  return { ebene: 0, index: 0, best: 0, bestAt: null, raus: false };
}

/** Längste geschaffte Folge einer Person – auch für TV-Anzeige und Tests. */
export function nachtFortschritt(
  state: { fortschritt: Record<string, NachtFortschritt> },
  playerId: string,
): number {
  return state.fortschritt[playerId]?.best ?? 0;
}

// "Bukowski" steht im Katalog als Ort; die Formen sind reine Zeichen, keine Bilder.
const nachtduell: FamilyMinigameModule<NachtState> = {
  id: "karte-28-bukowski-nachtduell",
  title: "Bukowski: Nachtduell",
  description: "Vier Formen im flackernden Licht: merken und gleichzeitig nachtippen.",
  durationMs: 14_000,
  start(context) {
    const ebenen: NachtEbene[] = [];
    let cursor = context.playAt + 400;
    for (let index = 0; index < NACHT_EBENEN; index += 1) {
      const laenge = 2 + index;
      if (cursor + laenge * NACHT_SCHRITT_MS + laenge * NACHT_EINGABE_MS >= context.endsAt) break;
      const folge = Array.from({ length: laenge }, () => Math.floor(context.random() * NACHT_FORMEN.length));
      const zeigeBis = cursor + laenge * NACHT_SCHRITT_MS;
      const schliesstAt = Math.min(context.endsAt, zeigeBis + laenge * NACHT_EINGABE_MS + 400);
      ebenen.push({ folge, zeigeAb: cursor, zeigeBis, schliesstAt });
      cursor = schliesstAt + NACHT_LUFT_MS;
    }
    return {
      ...teamSetup(context),
      playAt: context.playAt,
      endsAt: context.endsAt,
      ebenen,
      fortschritt: Object.fromEntries(context.players.map((player) => [player.id, leererFortschritt()])),
    };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "choice") return state;
    const form = Number(input.value);
    if (!Number.isInteger(form) || form < 0 || form >= NACHT_FORMEN.length) return state;
    const fortschritt = state.fortschritt[playerId];
    if (!fortschritt || fortschritt.raus) return state;
    const ebene = state.ebenen[fortschritt.ebene];
    if (!ebene) return state;
    // Während des Vormachens und nach dem eigenen Fenster zählt nichts.
    if (at < ebene.zeigeBis || at > ebene.schliesstAt) return state;
    const next = copy(state);
    const meins = next.fortschritt[playerId];
    if (form === ebene.folge[meins.index]) {
      meins.index += 1;
      if (meins.index >= ebene.folge.length) {
        meins.best = Math.max(meins.best, ebene.folge.length);
        meins.bestAt = at;
        meins.ebene += 1;
        meins.index = 0;
      }
    } else {
      meins.raus = true;
    }
    return next;
  },
  evaluate(state, players) {
    const rows: FamilyMinigameRow[] = players.map((player) => {
      const fortschritt = state.fortschritt[player.id] ?? leererFortschritt();
      const ms = fortschritt.bestAt === null ? 0 : fortschritt.bestAt - state.playAt;
      return {
        playerId: player.id,
        name: player.name,
        // Längste Folge zählt; bei Gleichstand gewinnt die frühere Zeit.
        score: fortschritt.best * 1_000_000 - (fortschritt.bestAt === null ? 900_000 : ms),
        label: `${fortschritt.best} Schritte${ms > 0 ? ` · ${ms} ms` : ""}${fortschritt.raus ? " · Fehler" : ""}`,
        valid: fortschritt.best > 0,
      };
    });
    const evaluation: FamilyMinigameEvaluation = scoreCard(rows, players, state.mode, state.teams);
    const bester = [...rows].sort((a, b) => b.score - a.score)[0];
    evaluation.solution = bester?.valid
      ? `${bester.name} hält ${state.fortschritt[bester.playerId]?.best ?? 0} Schritte fehlerfrei.`
      : "Keine Folge geschafft: Das Licht zeigt die Formen im 700-ms-Takt.";
    evaluation.coreValues = Object.fromEntries(
      rows.map((row) => [
        row.playerId,
        {
          value: state.fortschritt[row.playerId]?.best ?? 0,
          display: `${state.fortschritt[row.playerId]?.best ?? 0} Schritte`,
          unit: "Schritte",
          better: "higher" as const,
          recordEligible: row.valid,
        },
      ]),
    );
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const ebene = state.ebenen.find((entry) => entry.zeigeAb <= now && now < entry.zeigeBis);
    const schrittIndex = ebene
      ? Math.min(ebene.folge.length - 1, Math.floor((now - ebene.zeigeAb) / NACHT_SCHRITT_MS))
      : -1;
    const aktiv = ebene && schrittIndex >= 0 ? ebene.folge[schrittIndex] : -1;
    const naechste = state.ebenen.find((entry) => entry.zeigeAb > now);
    const cells = NACHT_FORMEN.map((label, index) => ({
      label,
      tone:
        phase === "result"
          ? ((index === 0 ? "good" : "idle") as "good" | "idle")
          : ((index === aktiv ? "active" : "idle") as "active" | "idle"),
    }));
    const view = cardTv(
      "karte-28-bukowski-nachtduell",
      phase,
      "Bukowski: Nachtduell",
      phase === "result"
        ? "Vorbei. Die längste Folge entscheidet."
        : ebene
          ? `Merk dir die Folge · Schritt ${schrittIndex + 1} von ${ebene.folge.length}`
          : naechste
            ? "Gleich zeigt das Licht die nächste Folge."
            : "Jetzt tippt beide eure Folge nach.",
      phase === "result"
        ? (evaluation?.solution ?? null)
        : "700 ms je Schritt (1,4 Hz) · ruhiges Leuchten statt Blitzen",
      cells,
      4,
      players.map((player) => {
        const fortschritt = state.fortschritt[player.id] ?? leererFortschritt();
        const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
        return {
          playerId: player.id,
          name: player.name,
          status:
            phase === "result"
              ? row?.label ?? "–"
              : fortschritt.raus
                ? "Fehler – Folge vorbei"
                : `${fortschritt.best} Schritte · ${fortschritt.index} / ${state.ebenen[fortschritt.ebene]?.folge.length ?? 0}`,
          value: `${Math.min(fortschritt.ebene + 1, state.ebenen.length)} / ${state.ebenen.length}`,
          tone: phase === "result" ? (row?.valid ? ("good" as const) : ("bad" as const)) : fortschritt.raus ? ("bad" as const) : ("waiting" as const),
        };
      }),
    );
    view.kicker = state.mode === "duel" ? "FamilieParty · Duell" : "FamilieParty · Minispiel";
    view.image = kartenMotiv(28, "Eigenes Motiv: Mond und Nachtformen über Bukowski");
    return view;
  },
  phone(state, playerId, _players, now, phase) {
    const fortschritt = state.fortschritt[playerId] ?? leererFortschritt();
    const ebene = state.ebenen[fortschritt.ebene];
    const vormachen = ebene ? now < ebene.zeigeBis : false;
    return cardPhone(
      "karte-28-bukowski-nachtduell",
      phase,
      "Bukowski: Nachtduell",
      "Tippe die Folge der vier Formen nach.",
      "choice",
      {
        layout: "zones",
        columns: 2,
        options: NACHT_FORMEN.map((label, index) => ({ id: String(index), label })),
        detail: `Folge ${fortschritt.best} geschafft · ${ebene?.folge.length ?? 0} Schritte in dieser Runde`,
        disabled: phase !== "task" || fortschritt.raus || vormachen,
        submitted: fortschritt.raus,
        status: fortschritt.raus
          ? "Fehler – deine Folge ist vorbei."
          : vormachen
            ? "Merk dir die Folge am TV."
            : phase === "task"
              ? "Jetzt nachtippen."
              : "",
      },
    );
  },
};

export default nachtduell;
