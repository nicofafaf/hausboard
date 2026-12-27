/**
 * Keyart, Status und Rundfeld für den ruhenden TV-Start (/tv).
 * Die Schlüssel sind die fünf Bereiche aus lib/shell/areas.ts.
 */
import type { StartCardId } from "./startCards";

export interface StartArt {
  /** Hintergrund und Kartenbild, Keyart 16:9. */
  art: string;
  /** Ein Satz Status unter dem Titel. */
  status: string;
  /** Text im runden Feld unter dem Status. */
  feld: string;
}

export const START_ART: Record<StartCardId, StartArt> = {
  heute: {
    art: "/art/keyart/start/heute.jpg",
    status: "Der Tag ist geordnet.",
    feld: "2 Aufgaben offen",
  },
  alltag: {
    art: "/art/keyart/start/haus.jpg",
    status: "Woche, Müll und Einkauf.",
    feld: "Müll ansteht",
  },
  kueche: {
    art: "/art/keyart/start/essen.jpg",
    status: "Wochenplan und Einkauf.",
    feld: "Einkauf offen",
  },
  haus: {
    art: "/art/keyart/start/haus.jpg",
    status: "Räume, Figuren und Chronik.",
    feld: "Haus bereit",
  },
  spiele: {
    art: "/art/keyart/start/spiele.jpg",
    status: "Eine Runde ist offen.",
    feld: "Runde offen",
  },
};

export function startArt(slug: string): StartArt {
  return START_ART[slug as StartCardId] ?? START_ART.heute;
}
