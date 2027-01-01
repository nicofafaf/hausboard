"use client";

/**
 * W8 P1: Sprache im Browser für Client-Komponenten (Leisten, Hülle).
 * Liest den eigenen Cookie nach dem Laden; der erste Bild ist Deutsch,
 * danach gilt die gewählte Sprache. Kein Server-Import, kein Flackern
 * beim Wechsel, weil die Wahl nur beim Umschalten neu geladen wird.
 */
import { useEffect, useState } from "react";
import { spracheImBrowser } from "@/lib/i18n/sprache";
import type { Sprache } from "@/lib/i18n/texte";

export function useSprache(fest?: Sprache): Sprache {
  const [sprache, setSprache] = useState<Sprache>(fest ?? "de");
  useEffect(() => {
    if (fest) {
      setSprache(fest);
      return;
    }
    setSprache(spracheImBrowser());
  }, [fest]);
  return fest ?? sprache;
}
