/**
 * Spielwoche (M4): ein ruhiges Wochenziel für Spiele, nur aus Chronik-Einträgen
 * berechnet. Kein Countdown, kein „läuft ab“, keine Restzeit, kein Druck.
 * Am Montag beginnt die neue Woche (ISO-Woche, Haushaltszeit).
 */
import { isoWeekNumber, todayKey, weekKeyOf, type DayKey } from "@/lib/date";
import type { ChronikEintrag, SpielArt } from "./chronik";

export type SpielwocheZielId = "vier-personen" | "zwei-partien" | "drei-spiele" | "zwei-karten";

export interface SpielwocheFortschritt {
  weekKey: string;
  zielId: SpielwocheZielId;
  /** Kurzes Ziel für die Anzeige am Hub, ohne Restzeit. */
  kurz: string;
  /** Ruhiger ganzer Satz zum Ziel. */
  zielText: string;
  stand: number;
  ziel: number;
  /** „1 von 2“ – nur der Stand, nie eine Frist. */
  anzeige: string;
  erfuellt: boolean;
}

interface ZielRegel {
  id: SpielwocheZielId;
  kurz: string;
  zielText: string;
  ziel: number;
  stand: (eintraege: readonly ChronikEintrag[]) => number;
}

/** Karten aus dem FamilieParty-Album in der Chronik (rohe Kennungen). */
function albumKarten(eintraege: readonly ChronikEintrag[]): Set<string> {
  const karten = new Set<string>();
  for (const e of eintraege) {
    const album = e.summary?.album;
    if (!Array.isArray(album)) continue;
    for (const posten of album) {
      if (!posten || typeof posten !== "object") continue;
      const gameId = (posten as { gameId?: unknown }).gameId;
      if (typeof gameId === "string" && gameId.length > 0) karten.add(gameId);
    }
  }
  return karten;
}

function zaehleBis(wert: number, ziel: number): number {
  return Math.max(0, Math.min(ziel, Math.round(wert)));
}

const ZIELE: readonly ZielRegel[] = [
  {
    id: "vier-personen",
    kurz: "Eine Partie mit vier Personen",
    zielText: "Spielt diese Woche eine Partie mit mindestens vier Personen.",
    ziel: 1,
    stand: (eintraege) => (eintraege.some((e) => e.participants.length >= 4) ? 1 : 0),
  },
  {
    id: "zwei-partien",
    kurz: "Zwei Partien",
    zielText: "Spielt diese Woche zwei Partien.",
    ziel: 2,
    stand: (eintraege) => zaehleBis(eintraege.length, 2),
  },
  {
    id: "drei-spiele",
    kurz: "Drei verschiedene Spiele",
    zielText: "Spielt diese Woche drei verschiedene Spiele.",
    ziel: 3,
    stand: (eintraege) => zaehleBis(new Set<SpielArt>(eintraege.map((e) => e.game)).size, 3),
  },
  {
    id: "zwei-karten",
    kurz: "Zwei neue Karten",
    zielText: "Entdeckt diese Woche zwei neue Karten.",
    ziel: 2,
    stand: (eintraege) => zaehleBis(albumKarten(eintraege).size, 2),
  },
];

/** Ziel der ISO-Woche: fest je Woche, wechselt am Montag. */
export function spielwocheZielId(at: Date = new Date()): SpielwocheZielId {
  const tag = todayKey(at);
  const index = (isoWeekNumber(tag) - 1 + ZIELE.length) % ZIELE.length;
  return ZIELE[index]!.id;
}

/**
 * Fortschritt der Spielwoche aus Chronik-Einträgen. Zählt nur Einträge aus
 * derselben ISO-Woche wie `at`.
 */
export function spielwocheFuer(at: Date, eintraege: readonly ChronikEintrag[]): SpielwocheFortschritt {
  const tag: DayKey = todayKey(at);
  const weekKey = weekKeyOf(tag);
  const derWoche = eintraege.filter((e) => weekKeyOf(todayKey(e.playedAt)) === weekKey);
  const regel = ZIELE.find((z) => z.id === spielwocheZielId(at)) ?? ZIELE[0]!;
  const stand = regel.stand(derWoche);
  return {
    weekKey,
    zielId: regel.id,
    kurz: regel.kurz,
    zielText: regel.zielText,
    stand,
    ziel: regel.ziel,
    anzeige: `${stand} von ${regel.ziel}`,
    erfuellt: stand >= regel.ziel,
  };
}
