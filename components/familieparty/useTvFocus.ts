"use client";

import { useEffect, type RefObject } from "react";
import { focusStep } from "@/lib/familieparty/tv-focus";

const FOCUSABLE =
  'button:not([disabled]), a[href], select:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Hält die TV-Bühne ohne Maus bedienbar: Pfeiltasten wandern durch die
 * sichtbaren Bedienelemente, Enter aktiviert, Escape gibt den Fokus frei.
 * Die Reihenfolge ist die sichtbare Reihenfolge des jeweiligen Bildschirms.
 */
export function useTvFocus(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // Die Wurzel erst bei der Taste auflösen: Kinder können nach dem Effekt
      // eingehängt werden (etwa Keyart-Hüllen mit verzögertem Inhalt).
      const root = ref.current;
      if (!root) return;
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const active = document.activeElement as HTMLElement | null;
      const inside = Boolean(active && root.contains(active));

      if (event.key === "Escape") {
        if (!inside) return;
        active?.blur();
        root.focus();
        event.preventDefault();
        return;
      }
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) {
        return;
      }
      if (active && /^(INPUT|SELECT|TEXTAREA)$/.test(active.tagName)) return;
      if (!inside && active !== document.body) return;

      const items = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (element) => element.getClientRects().length > 0,
      );
      if (items.length === 0) return;
      const current = active ? items.indexOf(active) : -1;
      const next = focusStep(items.length, current, event.key);
      if (next === null) return;
      items[next]?.focus();
      event.preventDefault();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [ref]);
}
