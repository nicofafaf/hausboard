"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const KEY = "tv:zurueck";

/**
 * Merkt sich je Tab den vorherigen /tv-Ort bei Wechseln innerhalb der App,
 * damit „Zurück“ auf Keyart-Seiten wirklich zum vorherigen Ort führt und nicht
 * in eine leere Browserseite. Läuft unsichtbar im TV-Layout.
 *
 * Browser-Zurück schreibt keinen neuen Merker, sondern löscht ihn: landet der
 * Pfadwechsel genau auf dem gemerkten Ort, war es ein Schritt zurück in der
 * Geschichte. Ein erneutes Zurück führt danach ruhig zum Start statt in die
 * falsche Richtung. Das hängt nicht an der Reihenfolge der popstate-Hörer.
 */
export default function TvBackMemory() {
  const pathname = usePathname() ?? "";
  const vorher = useRef<string | null>(null);

  useEffect(() => {
    const alter = vorher.current;
    vorher.current = pathname;
    try {
      // Eigener Rückweg (Esc/Backspace): TvBackMemory überspringt ihn und räumt
      // auf, statt einen falschen Merker zu schreiben.
      if (sessionStorage.getItem(KEY + ":skip") === pathname) {
        sessionStorage.removeItem(KEY + ":skip");
        sessionStorage.removeItem(KEY);
        return;
      }
      const roh = sessionStorage.getItem(KEY);
      if (roh) {
        const gemerkt = JSON.parse(roh) as { pfad?: string; ts?: number };
        const frisch = typeof gemerkt.ts !== "number" || Date.now() - gemerkt.ts < 60_000;
        if (gemerkt.pfad === pathname && frisch) {
          sessionStorage.removeItem(KEY);
          return;
        }
      }
    } catch {
      // Ohne Speicher bleibt der ruhige Rückfall auf /tv.
    }
    if (alter && alter !== pathname) {
      try {
        sessionStorage.setItem(KEY, JSON.stringify({ pfad: alter, ts: Date.now() }));
      } catch {
        // Ohne Speicher bleibt der ruhige Rückfall auf /tv.
      }
    }
  }, [pathname]);

  return null;
}
