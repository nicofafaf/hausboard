"use client";

import { useEffect, type RefObject } from "react";
import { focusStep } from "@/lib/familieparty/tv-focus";
import { spieleUiKlick } from "./klang-spiel";

const FOCUSABLE =
  'button:not([disabled]), a[href], select:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Hält die TV-Bühne ohne Maus bedienbar: Pfeiltasten wandern durch die
 * sichtbaren Bedienelemente, Enter aktiviert, Escape gibt den Fokus frei.
 * Die Reihenfolge ist die sichtbare Reihenfolge des jeweiligen Bildschirms.
 */
export function useTvFocus(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const onKey = (event: KeyboardEvent) => {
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
      // A-09: Bestätigen mit Enter klickt hörbar, sofern Ton läuft.
      if (event.key === "Enter" && active && root.contains(active)) {
        if (/^(BUTTON|A)$/.test(active.tagName)) spieleUiKlick("bestaetigen");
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
      spieleUiKlick("fokus");
      event.preventDefault();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [ref]);
}
