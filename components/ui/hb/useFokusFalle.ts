"use client";

import { useEffect, type RefObject } from "react";

const FOKUSSIERBAR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * W9 P3: Hält die Tabulatortaste im offenen Dialog. Am Ende springt der Fokus
 * auf das erste Ziel, am Anfang auf das letzte. So geht der Fokus nicht
 * verloren und läuft nicht in die Seite dahinter.
 */
export function useFokusFalle<T extends HTMLElement>(ref: RefObject<T | null>, aktiv = true): void {
  useEffect(() => {
    if (!aktiv) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const root = ref.current;
      if (!root) return;
      const ziele = Array.from(root.querySelectorAll<HTMLElement>(FOKUSSIERBAR)).filter(
        (el) => el.getClientRects().length > 0 && !el.closest('[aria-hidden="true"]'),
      );
      if (ziele.length === 0) {
        event.preventDefault();
        root.focus({ preventScroll: true });
        return;
      }
      const erstes = ziele[0];
      const letztes = ziele[ziele.length - 1];
      const aktivEl = document.activeElement as HTMLElement | null;
      if (event.shiftKey) {
        if (!aktivEl || aktivEl === erstes || !root.contains(aktivEl)) {
          event.preventDefault();
          letztes.focus();
        }
      } else if (aktivEl === letztes || !root.contains(aktivEl)) {
        event.preventDefault();
        erstes.focus();
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [ref, aktiv]);
}
