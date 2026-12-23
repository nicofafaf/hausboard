/**
 * Ruhiger Hintergrund einer TV-Bühne (Welle 1).
 *
 * Kein Wasserzeichen hinter Text: nur der schwarze Grund mit einem weichen
 * warmen Lichtschein oben links. Alles rein dekorativ (aria-hidden) und ohne
 * KI-Bild oder Emoji. Die Themen-Typen bleiben für die Seiten erhalten.
 */

export type TvTopic =
  | "heute"
  | "buehne"
  | "haushalt"
  | "haus"
  | "haus3d"
  | "muell"
  | "essen"
  | "spiele"
  | "zug"
  | "kisten"
  | "chronik"
  | "budget"
  | "sonntag"
  | "koppeln"
  | "pause"
  | "uebersicht";

export default function TvFace({ topic }: { topic: TvTopic }) {
  return <div className="tvface" data-topic={topic} aria-hidden="true" />;
}
