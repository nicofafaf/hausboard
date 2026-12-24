"use client";

import { useEffect } from "react";
import {
  baueHausReaktion,
  merkeHausReaktion,
  REAKTION_EVENT,
  type HausReaktion,
  type HausReaktionMeldung,
} from "@/lib/haus3d/reaktion";

/**
 * Runde 55: lauscht einmal pro Tab am vorhandenen SSE-Stream und reicht die
 * einmalige Haus-Reaktion an das 3D-Haus weiter. Kein Timer, keine Schleife,
 * im Leerlauf keine Arbeit. Ohne 3D-Haus auf der Seite wartet die Reaktion
 * kurz in der Warteschlange, bis das Haus geöffnet wird.
 */
export default function HausReaktionBridge() {
  useEffect(() => {
    let source: EventSource | null = null;
    try {
      source = new EventSource("/api/events");
    } catch {
      return;
    }

    source.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data) as {
          type?: string;
          at?: number;
          reaction?: HausReaktionMeldung;
        };
        if (payload.type !== "change" || !payload.reaction) return;
        const meldung = payload.reaction;
        if (
          (meldung.art !== "erledigt" && meldung.art !== "angelegt") ||
          typeof meldung.areaId !== "string" ||
          !meldung.areaId
        ) {
          return;
        }
        const reaktion: HausReaktion = baueHausReaktion(meldung, payload.at ?? Date.now());
        merkeHausReaktion(reaktion);
        window.dispatchEvent(new CustomEvent<HausReaktion>(REAKTION_EVENT, { detail: reaktion }));
      } catch {
        // Heartbeat oder kaputte Nachricht ignorieren.
      }
    };

    return () => {
      source?.close();
    };
  }, []);

  return null;
}
