"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Merkt sich je Tab den vorherigen /tv-Ort bei Wechseln innerhalb der App,
 * damit „Zurück“ auf Keyart-Seiten wirklich zum vorherigen Ort führt und nicht
 * in eine leere Browserseite. Läuft unsichtbar im TV-Layout.
 *
 * Browser-Zurück (popstate) schreibt keinen neuen Merker, sondern löscht ihn:
 * so führt ein erneutes Zurück danach ruhig zum Start statt in die falsche
 * Richtung.
 */
export default function TvBackMemory() {
  const pathname = usePathname() ?? "";
  const vorher = useRef<string | null>(null);
  const zurueckGegangen = useRef(false);

  useEffect(() => {
    const onPop = () => {
      zurueckGegangen.current = true;
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    const alter = vorher.current;
    vorher.current = pathname;
    if (zurueckGegangen.current) {
      zurueckGegangen.current = false;
      try {
        sessionStorage.removeItem("tv:zurueck");
      } catch {
        // Ohne Speicher bleibt der ruhige Rückfall auf /tv.
      }
      return;
    }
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
