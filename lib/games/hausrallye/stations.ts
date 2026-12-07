/**
 * Die sechs echten Stationen der Hausrallye. Jede Station hat genau eine
 * Aufgabe, ein Beispiel und eine einfache Eingabe – kein Zusatzgerät.
 *
 * Die Lösung ist absichtlich nicht hier hinterlegt: Bei Zahlen- und
 * Farbfragen entscheidet die Hausmehrheit, damit die Rallye in jedem Haus
 * funktioniert. Das Handy sieht die Auflösung erst nach Ablauf der Station.
 */

export type HausrallyeTaskKind = "number" | "choice" | "action";

export interface HausrallyeOption {
  id: string;
  label: string;
}

export interface HausrallyeStation {
  id: string;
  /** Ort, wie er im Haus heißt. */
  name: string;
  /** Die eine Aufgabe. */
  prompt: string;
  /** Kurzes Beispiel, damit niemand ratlos dasteht. */
  example: string;
  kind: HausrallyeTaskKind;
  /** Nur bei choice. */
  options?: readonly HausrallyeOption[];
  /** Nur bei action: Beschriftung des einen Knopfs. */
  actionLabel?: string;
}

export const HAUSRALLYE_STATIONS: readonly HausrallyeStation[] = [
  {
    id: "kueche",
    name: "Küche",
    prompt: "Zähle alle Türen, die du von hier aus siehst.",
    example: "Zum Beispiel die Küchentür und die Tür zum Flur.",
    kind: "number",
  },
  {
    id: "wohnen",
    name: "Wohn-/Esszimmer",
    prompt: "Finde die Farbe, die im Raum am häufigsten vorkommt.",
    example: "Zum Beispiel das Holzbraun der Möbel oder das Weiß der Wand.",
    kind: "choice",
    options: [
      { id: "holz", label: "Holzbraun" },
      { id: "weiss", label: "Weiß" },
      { id: "grau", label: "Grau" },
      { id: "gruen", label: "Grün" },
    ],
  },
  {
    id: "flur",
    name: "Flur/Treppenhaus",
    prompt: "Stelle dich auf die Stelle mit dem kältesten Boden.",
    example: "Zum Beispiel direkt an der Haustür oder vor der Treppe.",
    kind: "action",
    actionLabel: "Hier ist es am kältesten",
  },
  {
    id: "wc",
    name: "Gäste-WC",
    prompt: "Finde das Objekt mit dem größten Schatten.",
    example: "Zum Beispiel die Tür, der Spiegel oder das Handtuch.",
    kind: "choice",
    options: [
      { id: "tuer", label: "Tür" },
      { id: "spiegel", label: "Spiegel" },
      { id: "handtuch", label: "Handtuch" },
      { id: "becken", label: "Waschbecken" },
    ],
  },
  {
    id: "waschkueche",
    name: "Waschküche",
    prompt: "Zähle die Türen von Waschmaschine und Trockner.",
    example: "Zum Beispiel die runde Tür der Waschmaschine.",
    kind: "number",
  },
  {
    id: "garten",
    name: "Garten",
    prompt: "Finde etwas, das größer ist als du.",
    example: "Zum Beispiel der Baum, die Hecke oder das Gartenhaus.",
    kind: "choice",
    options: [
      { id: "baum", label: "Baum" },
      { id: "hecke", label: "Hecke" },
      { id: "haus", label: "Gartenhaus" },
      { id: "moebel", label: "Gartenmöbel" },
    ],
  },
];

export const HAUSRALLYE_ROUNDS = HAUSRALLYE_STATIONS.length;
export const HAUSRALLYE_DEFAULT_SECONDS = 45;
export const HAUSRALLYE_SECONDS = [20, 45, 90] as const;
export const HAUSRALLYE_RESULT_MS = 8_000;
export const HAUSRALLYE_MIN_PLAYERS = 2;
export const HAUSRALLYE_MAX_PLAYERS = 8;

export function stationById(id: string): HausrallyeStation | undefined {
  return HAUSRALLYE_STATIONS.find((station) => station.id === id);
}

export function isHausrallyeSeconds(value: number): boolean {
  return HAUSRALLYE_SECONDS.includes(value as (typeof HAUSRALLYE_SECONDS)[number]);
}

export function answerLabel(station: HausrallyeStation, value: string): string {
  if (station.kind === "choice") {
    return station.options?.find((option) => option.id === value)?.label ?? value;
  }
  if (station.kind === "action") return "Erledigt";
  return value;
}
