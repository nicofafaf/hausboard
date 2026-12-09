/**
 * Karte 12 · Schleuse: Torpuzzle (Neckar, 12 s, Muster B).
 *
 * Drei Ringe im Tor laufen unterschiedlich schnell an ihren Markierungen
 * vorbei. Jede Person rastet sie am Handy mit drei Tasten ein: ein Tipp, wenn
 * der Ring auf der Marke steht. Sitzen alle drei gleichzeitig, ist das Tor
 * offen; gewertet wird die Zeit bis dahin.
 *
 * Ein Tipp daneben kostet 300 ms Sperre. Am TV laufen Tor, Marken und die
 * Stellung aller drei Ringe als Text im DOM.
 */
import type {
  FamilyMinigameEvaluation,
  FamilyMinigameModule,
  FamilyMinigameRow,
} from "./types";
import { scoreRows } from "./scoring";
import { cardPhone, cardTv, copy } from "./karten-common";

export const TOR_PERIODEN_MS = [1_100, 1_500, 1_900] as const;
export const TOR_MARKEN = [0.25, 0.5, 0.75] as const;
export const TOR_TOLERANZ = 0.06;
export const TOR_SPERRE_MS = 300;

interface TorState {
  playAt: number;
  endsAt: number;
  versatz: number[];
  /** Je Person und Ring: eingerastet oder nicht. */
  latched: Record<string, boolean[]>;
  lockedUntil: Record<string, number>;
  /** Zeitpunkt, zu dem alle drei Ringe saßen. */
  finishedAt: Record<string, number | null>;
}

/** Stellung eines Rings zur Serverzeit, 0 bis 1. */
export function torRing(state: { playAt: number; versatz: number[] }, index: number, at: number): number {
  const periode = TOR_PERIODEN_MS[index] ?? TOR_PERIODEN_MS[0];
  const phase = ((at - state.playAt) / periode + (state.versatz[index] ?? 0)) % 1;
  return (phase + 1) % 1;
}

function ringAbstand(position: number, marke: number): number {
  const roh = Math.abs(position - marke);
  return Math.min(roh, 1 - roh);
}

const schleuseTorpuzzle: FamilyMinigameModule<TorState> = {
  id: "karte-12-schleuse-torpuzzle",
  title: "Schleuse: Torpuzzle",
  description: "Drei Ringe, drei Tasten: Raste alle Ringe auf ihren Marken ein.",
  durationMs: 12_000,
  start(context) {
    return {
      playAt: context.playAt,
      endsAt: context.endsAt,
      versatz: TOR_PERIODEN_MS.map(() => Math.floor(context.random() * 7) / 7),
      latched: Object.fromEntries(context.players.map((player) => [player.id, [false, false, false]])),
      lockedUntil: Object.fromEntries(context.players.map((player) => [player.id, 0])),
      finishedAt: Object.fromEntries(context.players.map((player) => [player.id, null])),
    };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "choice") return state;
    if (at < state.playAt || at > state.endsAt) return state;
    if ((state.lockedUntil[playerId] ?? 0) > at) return state;
    const ring = Number(input.value);
    if (!Number.isInteger(ring) || ring < 0 || ring >= TOR_PERIODEN_MS.length) return state;
    const mine = state.latched[playerId];
    if (!mine) return state;
    if (mine[ring]) return state;
    if (state.finishedAt[playerId] !== null) return state;
    const position = torRing(state, ring, at);
    if (ringAbstand(position, TOR_MARKEN[ring]) > TOR_TOLERANZ) {
      // Daneben getippt: kurze Sperre, der Ring läuft weiter.
      return {
        ...copy(state),
        lockedUntil: { ...state.lockedUntil, [playerId]: at + TOR_SPERRE_MS },
      };
    }
    const next = copy(state);
    const latched = [...mine];
    latched[ring] = true;
    next.latched[playerId] = latched;
    if (latched.every(Boolean)) next.finishedAt[playerId] = at;
    return next;
  },
  evaluate(state, players) {
    const rows: FamilyMinigameRow[] = players.map((player) => {
      const latched = state.latched[player.id] ?? [false, false, false];
      const fertig = state.finishedAt[player.id];
      const sitzen = latched.filter(Boolean).length;
      return {
        playerId: player.id,
        name: player.name,
        // Offenes Tor: schneller ist besser; sonst zählt jeder eingerastete Ring.
        score: fertig !== null ? 1_000_000 - Math.max(0, fertig - state.playAt) : sitzen * 1_000,
        label:
          fertig !== null
            ? `Tor offen nach ${((fertig - state.playAt) / 1000).toFixed(1)} s`
            : `${sitzen} von 3 Ringen`,
        valid: fertig !== null || sitzen > 0,
      };
    });
    const evaluation: FamilyMinigameEvaluation = scoreRows(rows, players);
    evaluation.coreValues = Object.fromEntries(
      rows.map((row) => {
        const fertig = state.finishedAt[row.playerId];
        const sitzen = (state.latched[row.playerId] ?? []).filter(Boolean).length;
        const sekunden = fertig === null ? 0 : (fertig - state.playAt) / 1000;
        return [
          row.playerId,
          {
            value: fertig === null ? 999 : Math.round(sekunden * 1000) / 1000,
            display: fertig === null ? `nicht geschafft (${sitzen}/3)` : `${sekunden.toFixed(1)} s`,
            unit: "s",
            better: "lower" as const,
            recordEligible: fertig !== null,
          },
        ];
      }),
    );
    evaluation.solution = `Marken bei ${TOR_MARKEN.map((marke) => `${Math.round(marke * 100)} %`).join(", ")}`;
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const cells = TOR_PERIODEN_MS.map((_, index) => {
      const position = torRing(state, index, now);
      const sitzt = players.some((player) => (state.latched[player.id] ?? [])[index]);
      return {
        label: `Ring ${index + 1}: ${Math.round(position * 100)} % · Marke ${Math.round(TOR_MARKEN[index] * 100)} %`,
        tone: sitzt ? ("good" as const) : ("active" as const),
      };
    });
    return cardTv(
      "karte-12-schleuse-torpuzzle",
      phase,
      "Schleuse: Torpuzzle",
      phase === "result" ? "Tor auf, wenn alle drei Ringe sitzen." : "Raste alle drei Ringe auf ihren Marken ein.",
      `Ein Tipp daneben kostet ${TOR_SPERRE_MS} ms`,
      cells,
      1,
      players.map((player) => {
        const latched = state.latched[player.id] ?? [false, false, false];
        const fertig = state.finishedAt[player.id];
        const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
        return {
          playerId: player.id,
          name: player.name,
          status:
            phase === "result"
              ? row?.label ?? "–"
              : fertig !== null
                ? "Tor offen"
                : `${latched.filter(Boolean).length} von 3`,
          value: `${latched.filter(Boolean).length}/3`,
          tone: phase === "result"
            ? fertig !== null
              ? ("good" as const)
              : ("bad" as const)
            : fertig !== null
              ? ("done" as const)
              : ("waiting" as const),
        };
      }),
    );
  },
  phone(state, playerId, _players, now, phase) {
    const latched = state.latched[playerId] ?? [false, false, false];
    const fertig = state.finishedAt[playerId] ?? null;
    return cardPhone(
      "karte-12-schleuse-torpuzzle",
      phase,
      "Schleuse: Torpuzzle",
      "Tippe einen Ring, wenn er auf seiner Marke steht.",
      "choice",
      {
        options: TOR_PERIODEN_MS.map((_, index) => ({
          id: String(index),
          label: `Ring ${index + 1}${latched[index] ? " · sitzt" : ` · Marke ${Math.round(TOR_MARKEN[index] * 100)} %`}`,
        })),
        detail: "Drei Ringe, drei Tasten, kein vierter Weg.",
        submitted: fertig !== null,
        disabled: phase !== "task" || fertig !== null || now > state.endsAt,
        status:
          fertig !== null
            ? "Alle drei sitzen. Tor offen."
            : `${latched.filter(Boolean).length} von 3 Ringen eingerastet.`,
      },
    );
  },
};

export default schleuseTorpuzzle;
