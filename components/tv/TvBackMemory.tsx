"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Merkt sich je Tab den vorherigen /tv-Ort bei Wechseln innerhalb der App,
 * damit „Zurück“ auf der Bühne wirklich zum vorherigen Ort führt und nicht
 * in eine leere Browserseite. Läuft unsichtbar im TV-Layout.
 */
export default function TvBackMemory() {
  const pathname = usePathname() ?? "";
  const vorher = useRef<string | null>(null);

  useEffect(() => {
    const alter = vorher.current;
    vorher.current = pathname;
    if (alter && alter !== pathname) {
      try {
        sessionStorage.setItem("tv:zurueck", JSON.stringify({ pfad: alter, ts: Date.now() }));
      } catch {
        // Ohne Speicher bleibt der ruhige Rückfall auf /tv.
      }
    }
  }, [pathname]);

  return null;
}
