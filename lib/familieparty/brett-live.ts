import { CITY_FIELDS } from "./board";
import type { BrettBoardView } from "./brett-layout";

/**
 * Brücke vom Serverstand zum 3D-Brett.
 *
 * Der Server führt Positionen als Feldindex. Das 3D-Brett braucht Knoten-IDs.
 * Diese Datei ist die einzige Stelle, die übersetzt; sie kennt keinen
 * Demo-Zustand. Während eines Zuges läuft die bewegte Figur über den
 * Frame-Feldindex, alle anderen stehen auf ihrem Serverfeld.
 */
export interface BrettLiveEingabe {
  players: readonly { id: string; name: string }[];
  /** Feldindex je Person aus dem Serverstand. */
  positions: Readonly<Record<string, number>>;
  /** Person, die gerade läuft; null außerhalb der Sequenz. */
  bewegend: string | null;
  /** Feldindex der laufenden Figur aus dem Zug-Frame. */
  position: number | null;
  die: number | null;
  aktivId: string | null;
}

/** Knoten-ID zu einem Feldindex; außerhalb der Karte bleibt das Startfeld. */
export function feldId(index: number | null | undefined): string {
  const safe = Math.max(0, Math.min(CITY_FIELDS.length - 1, Math.trunc(index ?? 0)));
  return CITY_FIELDS[safe]?.id ?? CITY_FIELDS[0].id;
}

export function zielFeldId(): string {
  return CITY_FIELDS[CITY_FIELDS.length - 1]?.id ?? "local-schleuse-horkheim";
}

export function brettBoardView(eingabe: BrettLiveEingabe): BrettBoardView {
  return {
    players: eingabe.players.map((player) => {
      const laeuft = eingabe.bewegend === player.id && eingabe.position !== null;
      const index = laeuft ? eingabe.position : (eingabe.positions[player.id] ?? 0);
      return { id: player.id, name: player.name, position: feldId(index) };
    }),
    goal: zielFeldId(),
    activeId: eingabe.aktivId,
    die: eingabe.die,
  };
}
