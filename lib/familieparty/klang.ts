import { ZUG_SCHRITT_MS, ZUG_WURF_MS, type ZugSequenz } from "./zug-sequenz";

/**
 * Klangplan eines Zuges – reine Zahlen, gleiche Uhr wie Band und Brett.
 *
 * Der Plan sagt nur, welcher Klang wann fällt. Wie er klingt, macht der
 * Browser (WebAudio in `klang-spiel.ts`); hier gibt es kein DOM und keinen Ton.
 */

export type KlangArt =
  | "wurf"
  | "schritt"
  | "taler"
  | "schluessel"
  | "karte"
  | "aussetzen"
  | "zoll"
  | "duell"
  | "schleuse";

export const KLANG_ARTEN: readonly KlangArt[] = [
  "wurf",
  "schritt",
  "taler",
  "schluessel",
  "karte",
  "aussetzen",
  "zoll",
  "duell",
  "schleuse",
];

/** Kurzes Wort je Klang – für den Beweis im Bericht und für Vorlesehilfen. */
export const KLANG_LABEL: Readonly<Record<KlangArt, string>> = {
  wurf: "Würfel",
  schritt: "Schritt",
  taler: "Taler",
  schluessel: "Schlüssel",
  karte: "Ereigniskarte",
  aussetzen: "Aussetzen",
  zoll: "Zoll",
  duell: "Duell",
  schleuse: "Schleuse",
};

export interface FeldKlang {
  /** Feldart aus dem Kern (`key`, `event`, `night`, `zoll` …). */
  kind: string;
  coinDelta: number;
  keyDelta: number;
  /** Titel der Ereigniskarte, falls eine gezogen wurde. */
  cardTitle?: string | null;
}

export interface KlangEreignis {
  art: KlangArt;
  /** Startzeit im Zug, gleiche Uhr wie die Zug-Sequenz. */
  bei: number;
  /** Staffelung: Taler steigen, Schritte bleiben leise gleich. */
  stufe: number;
}

/** Feldart zu Klang; `null` heißt: kein eigener Feldklang. */
export function feldKlangArt(kind: string): KlangArt | null {
  // Das Brett kennt beide Wörter: die Feldart (`key`, `event` …) aus dem
  // Spielstand und den Effekt (`schluessel`, `ereignis` …) aus dem Graphen.
  if (kind === "key" || kind === "schluessel") return "schluessel";
  if (kind === "event" || kind === "ereignis") return "karte";
  if (kind === "night" || kind === "nacht") return "aussetzen";
  if (kind === "encounter" || kind === "duell") return "duell";
  if (kind === "sluice" || kind === "finale") return "schleuse";
  if (kind === "zoll") return "zoll";
  if (kind === "taler") return "taler";
  // Eigene Klänge für Shop und Gabelung folgen in Paket 10; bis dahin
  // klingen sie wie Münze und Schritt, aber nie still.
  if (kind === "shop") return "taler";
  if (kind === "gabelung") return "schritt";
  return null;
}

/** Höchstens so viele Talerklaenge je Zahlung; mehr klingt nur laut. */
export const KLANG_TALER_MAX = 5;

export function klangPlan({
  seq,
  feld,
}: {
  seq: ZugSequenz;
  feld: FeldKlang | null;
}): KlangEreignis[] {
  const plan: KlangEreignis[] = [];
  plan.push({ art: "wurf", bei: 0, stufe: 0 });
  for (let index = 0; index < seq.schritte; index += 1) {
    plan.push({
      art: "schritt",
      bei: ZUG_WURF_MS + index * ZUG_SCHRITT_MS,
      stufe: index,
    });
  }
  if (feld) {
    const art = feldKlangArt(feld.kind);
    // Taler klingen unten einzeln und steigend; kein zweiter Sammelton.
    if (art && art !== "taler") plan.push({ art, bei: seq.laufEnde + 120, stufe: 0 });
    if (feld.coinDelta > 0) {
      const anzahl = Math.min(KLANG_TALER_MAX, Math.round(feld.coinDelta));
      for (let index = 0; index < anzahl; index += 1) {
        plan.push({
          art: "taler",
          bei: seq.laufEnde + index * 90,
          stufe: index,
        });
      }
    }
    if (feld.keyDelta > 0 && art !== "schluessel") {
      plan.push({ art: "schluessel", bei: seq.laufEnde + 260, stufe: feld.keyDelta });
    }
  }
  return plan.sort((a, b) => a.bei - b.bei || a.art.localeCompare(b.art));
}

/** Wie viele Klänge je Art im Plan liegen – Beweis im Test und im Bericht. */
export function klangZaehlung(plan: readonly KlangEreignis[]): Record<KlangArt, number> {
  const zaehlung = Object.fromEntries(KLANG_ARTEN.map((art) => [art, 0])) as Record<
    KlangArt,
    number
  >;
  for (const ereignis of plan) zaehlung[ereignis.art] += 1;
  return zaehlung;
}
