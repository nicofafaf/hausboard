import type { KlangArt } from "./klang";

/**
 * Audio-Matrix der Welle L: 12 echte CC0-Tondateien unter
 * `public/assets/familieparty/audio/` (OGG + MP3, je ≤ 50 KB).
 *
 * Die Tabelle ist rein und ohne DOM: sie sagt, welcher Clip zu welchem
 * Ereignis gehört, wie lang er ist und welche Varianten es gibt. Abgespielt
 * wird in `components/familieparty/klang-spiel.ts`; Quellen, Lizenzen und
 * Lautheit stehen in `AUDIO_CREDITS.md` und `audio/messung.json`.
 */

export const AUDIO_BASIS = "/assets/familieparty/audio";

export type AudioClipId =
  | "wuerfel-01"
  | "schritt-01"
  | "schritt-02"
  | "taler-01"
  | "schluessel-01"
  | "schluessel-02"
  | "schluessel-03"
  | "karte-01"
  | "duell-alarm-01"
  | "shop-kauf-01"
  | "schleuse-tor-01"
  | "schleuse-wasser-01"
  | "ui-klick-01"
  | "ui-klick-02"
  | "sieges-fanfare-01"
  | "trost-01"
  | "trost-02"
  | "trost-03"
  | "trost-04"
  | "trost-05"
  | "trost-06"
  | "rhythmus-loop-01";

export interface AudioClip {
  id: AudioClipId;
  /** Matrix-Zeile A-01 bis A-12. */
  matrix: string;
  name: string;
  ogg: string;
  mp3: string;
  durationSec: number;
  loop?: boolean;
}

function clip(
  id: AudioClipId,
  matrix: string,
  name: string,
  durationSec: number,
  loop = false,
): AudioClip {
  return {
    id,
    matrix,
    name,
    ogg: `${AUDIO_BASIS}/${id}.ogg`,
    mp3: `${AUDIO_BASIS}/${id}.mp3`,
    durationSec,
    loop,
  };
}

export const AUDIO_CLIPS: Readonly<Record<AudioClipId, AudioClip>> = {
  "wuerfel-01": clip("wuerfel-01", "A-01", "Würfel-Klackern mit Aufprall-Stopp", 0.9),
  "schritt-01": clip("schritt-01", "A-02", "Schritt Variante 1", 0.15),
  "schritt-02": clip("schritt-02", "A-02", "Schritt Variante 2", 0.15),
  "taler-01": clip("taler-01", "A-03", "Taler mit Münzring", 0.6),
  "schluessel-01": clip("schluessel-01", "A-04", "Schlüssel tief", 1.0),
  "schluessel-02": clip("schluessel-02", "A-04", "Schlüssel mittel", 1.0),
  "schluessel-03": clip("schluessel-03", "A-04", "Schlüssel hoch", 1.0),
  "karte-01": clip("karte-01", "A-05", "Karten-Zug / Papier-Zupf", 0.25),
  "duell-alarm-01": clip("duell-alarm-01", "A-06", "Duell-Alarm-Signal", 0.8),
  "shop-kauf-01": clip("shop-kauf-01", "A-07", "Shop-Kauf / Kassen-Ton", 0.5),
  "schleuse-tor-01": clip("schleuse-tor-01", "A-08", "Schleusentor schabt und stoppt", 0.93),
  "schleuse-wasser-01": clip("schleuse-wasser-01", "A-08", "Wasser an der Schleuse", 1.8),
  "ui-klick-01": clip("ui-klick-01", "A-09", "UI-Klick Fokus", 0.08),
  "ui-klick-02": clip("ui-klick-02", "A-09", "UI-Klick Bestätigen", 0.08),
  "sieges-fanfare-01": clip("sieges-fanfare-01", "A-10", "Sieges-Fanfare Podest", 2.5),
  "trost-01": clip("trost-01", "A-11", "Trost-Punkt 1", 0.45),
  "trost-02": clip("trost-02", "A-11", "Trost-Punkt 2", 0.45),
  "trost-03": clip("trost-03", "A-11", "Trost-Punkt 3", 0.45),
  "trost-04": clip("trost-04", "A-11", "Trost-Punkt 4", 0.45),
  "trost-05": clip("trost-05", "A-11", "Trost-Punkt 5", 0.45),
  "trost-06": clip("trost-06", "A-11", "Trost-Punkt 6", 0.45),
  "rhythmus-loop-01": clip("rhythmus-loop-01", "A-12", "Minispiel-Rhythmus 10-s-Loop", 10, true),
};

export interface AudioMatrixZeile {
  id: `A-${number}`;
  ausloeser: string;
  soll: string;
  clips: AudioClipId[];
}

export const AUDIO_MATRIX: readonly AudioMatrixZeile[] = [
  {
    id: "A-01",
    ausloeser: "Würfel-Klackern (Wurf)",
    soll: "1 Clip, 0,9 s, mit Aufprall-Stopp",
    clips: ["wuerfel-01"],
  },
  {
    id: "A-02",
    ausloeser: "Schritt (Figurenzug)",
    soll: "2 Varianten, 0,15 s",
    clips: ["schritt-01", "schritt-02"],
  },
  {
    id: "A-03",
    ausloeser: "Taler (Ein-/Auszahlung)",
    soll: "0,6 s, mit Münzring",
    clips: ["taler-01"],
  },
  {
    id: "A-04",
    ausloeser: "Schlüssel (Ereignis)",
    soll: "1,0 s, 3 Tonlagen",
    clips: ["schluessel-01", "schluessel-02", "schluessel-03"],
  },
  {
    id: "A-05",
    ausloeser: "Karten-Zug (Handkarte)",
    soll: "Papier-Zupf 0,25 s",
    clips: ["karte-01"],
  },
  {
    id: "A-06",
    ausloeser: "Duell-Alarm (Duellstart)",
    soll: "Signal 0,8 s, auch als Vibrationsmuster",
    clips: ["duell-alarm-01"],
  },
  {
    id: "A-07",
    ausloeser: "Shop-Kauf (Kauf)",
    soll: "Kassen-Ton 0,5 s",
    clips: ["shop-kauf-01"],
  },
  {
    id: "A-08",
    ausloeser: "Schleuse/Finale (Tor, Finale)",
    soll: "Tor-Schaben, Wasser, Fanfare",
    clips: ["schleuse-tor-01", "schleuse-wasser-01", "sieges-fanfare-01"],
  },
  {
    id: "A-09",
    ausloeser: "UI-Klick (Fokus, Bestätigen)",
    soll: "2 Clips 0,08 s",
    clips: ["ui-klick-01", "ui-klick-02"],
  },
  {
    id: "A-10",
    ausloeser: "Sieges-Fanfare (Podest)",
    soll: "2,5 s",
    clips: ["sieges-fanfare-01"],
  },
  {
    id: "A-11",
    ausloeser: "Verlierer-Trost (Nicht-Sieger)",
    soll: "6 Punkte, zwei Schritte",
    clips: ["trost-01", "trost-02", "trost-03", "trost-04", "trost-05", "trost-06"],
  },
  {
    id: "A-12",
    ausloeser: "Laufender Minispiel-Rhythmus (Start)",
    soll: "10-s-Loop aus 3–5-s-Phrase, keine Melodie",
    clips: ["rhythmus-loop-01"],
  },
];

/** A-06: Vibrationsmuster zum Duell-Alarm (Summe 800 ms wie das Signal). */
export const DUELL_VIBRATION: readonly number[] = [180, 90, 180, 90, 260];

/** A-11: sechs Trost-Punkte, in zwei Schritten zu je drei Tönen. */
export const TROST_SCHRITTE: readonly (readonly AudioClipId[])[] = [
  ["trost-01", "trost-02", "trost-03"],
  ["trost-04", "trost-05", "trost-06"],
];

/** Abstand der Trost-Punkte innerhalb eines Schritts und zwischen den Schritten (ms). */
export const TROST_TAKT_MS = { punkt: 110, schritt: 330 } as const;

/**
 * Welcher Clip gehört zu einem Klang der Zug-Sequenz?
 *
 * Die zwölf bestehenden Klangarten bleiben unverändert; jede zeigt auf einen
 * echten Clip. Die Tonlage (`stufe`) wählt Variante oder Tonlage.
 */
export function klangDatei(art: KlangArt, stufe = 0): AudioClipId {
  const s = Number.isFinite(stufe) ? Math.abs(Math.round(stufe)) : 0;
  switch (art) {
    case "wurf":
      return "wuerfel-01";
    case "schritt":
      return s % 2 === 0 ? "schritt-01" : "schritt-02";
    case "taler":
      return "taler-01";
    case "schluessel":
      return (["schluessel-01", "schluessel-02", "schluessel-03"] as const)[s % 3];
    case "karte":
    case "handkarte":
      return "karte-01";
    case "aussetzen":
      return "trost-01";
    case "zoll":
      return "taler-01";
    case "duell":
      return "duell-alarm-01";
    case "schleuse":
      if (stufe >= 3) return "sieges-fanfare-01";
      return stufe === 1 ? "schleuse-wasser-01" : "schleuse-tor-01";
    case "shop":
      return "shop-kauf-01";
    case "gabelung":
      return "ui-klick-02";
    default:
      return "ui-klick-01";
  }
}
