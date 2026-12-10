import { FAMILY_MINIGAME_IDS, familyMinigameTitle } from "./minigames/framework";

/**
 * Ereigniskarten für die zwei Ereignisfelder.
 *
 * Die Karten sind die 30 Katalogkarten; jede trägt genau eine einfache,
 * prüfbare Wirkung. Der Stapel läuft der Reihe nach durch und beginnt nach
 * 30 Karten wieder von vorn. Kein Feld bleibt ohne Folge.
 */
export type EreignisWirkung =
  | "taler"
  | "bonus"
  | "strafe"
  | "schluessel"
  | "vor"
  | "aussetzen";

export interface EreignisKarte {
  /** Eine der 30 Katalogkarten. */
  id: string;
  title: string;
  wirkung: EreignisWirkung;
  betrag: number;
  text: string;
}

const WIRKUNGEN: readonly EreignisWirkung[] = [
  "taler",
  "schluessel",
  "vor",
  "strafe",
  "bonus",
  "aussetzen",
];

function text(wirkung: EreignisWirkung, betrag: number): string {
  switch (wirkung) {
    case "taler":
      return `+${betrag} Taler aus dem Kartenstapel.`;
    case "bonus":
      return `+${betrag} Taler: die Karte zahlt doppelt.`;
    case "strafe":
      return `−${betrag} Taler: die Karte kostet.`;
    case "schluessel":
      return "+1 rostiger Schlüssel.";
    case "vor":
      return "Ein Feld vor, ohne neue Feldaktion.";
    case "aussetzen":
      return "Eine Runde aussetzen: der nächste eigene Zug fällt aus.";
  }
}

/** Die 30 Katalogkarten; die Legacy-Module gehören nicht zum Stapel. */
export const EREIGNIS_KARTEN_IDS: readonly string[] = FAMILY_MINIGAME_IDS.filter((id) =>
  id.startsWith("karte-"),
);

/** 30 Karten, je Katalogkarte eine; die Wirkung wechselt der Reihe nach. */
export const EREIGNIS_KARTEN: readonly EreignisKarte[] = EREIGNIS_KARTEN_IDS.map((id, index) => {
  const wirkung = WIRKUNGEN[index % WIRKUNGEN.length];
  const betrag =
    wirkung === "taler"
      ? 3
      : wirkung === "bonus"
        ? 5
        : wirkung === "strafe"
          ? 2
          : 1;
  return {
    id,
    title: familyMinigameTitle(id as Parameters<typeof familyMinigameTitle>[0]),
    wirkung,
    betrag,
    text: text(wirkung, betrag),
  };
});

/** Karte an einer Stapelposition; die Position läuft im Kreis. */
export function ereignisKarte(index: number): EreignisKarte {
  const size = EREIGNIS_KARTEN.length;
  return EREIGNIS_KARTEN[((index % size) + size) % size];
}

/** Wie stark hilft eine Karte? Positive Werte helfen, negative kosten. */
export function ereignisStaerke(karte: EreignisKarte): number {
  switch (karte.wirkung) {
    case "bonus":
      return 6;
    case "taler":
      return 3;
    case "schluessel":
      return 2;
    case "vor":
      return 1;
    case "strafe":
      return -2;
    case "aussetzen":
      return -3;
  }
}

/**
 * Rang-Gewicht: Wer hinten liegt, zieht aus den nächsten sechs Karten die
 * stärkste. Wer nicht hinten liegt, zieht der Reihe nach. So bleibt der
 * Stapel nachvollziehbar und die Aufholhilfe gedeckelt.
 */
export function ereignisKarteGewichtet(index: number, hinten: boolean): EreignisKarte {
  if (!hinten) return ereignisKarte(index);
  let beste = ereignisKarte(index);
  for (let offset = 1; offset < 6; offset += 1) {
    const kandidat = ereignisKarte(index + offset);
    if (ereignisStaerke(kandidat) > ereignisStaerke(beste)) beste = kandidat;
  }
  return beste;
}
