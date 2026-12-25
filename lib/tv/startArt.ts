/**
 * Keyart, Status und Rundfeld für den ruhenden TV-Start (/tv).
 * Nur für den TV-Start; die allgemeinen Kartendaten in startCards.ts bleiben
 * unverändert, damit Fernbedienung und Handy dieselben Ziele behalten.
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
  essen: {
    art: "/art/keyart/start/essen.jpg",
    status: "Wochenplan und Einkauf.",
    feld: "Einkauf offen",
  },
  haus: {
    art: "/art/keyart/start/haus.jpg",
    status: "Räume, Müll und Aufgaben.",
    feld: "Müll ansteht",
  },
  tv: {
    art: "/art/keyart/start/tv.jpg",
    status: "Fernsehen und Bild spiegeln.",
    feld: "Fernseher bereit",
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
