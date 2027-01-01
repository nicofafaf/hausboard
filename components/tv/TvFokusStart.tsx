"use client";

/**
 * W6 P5: Sichtbarer Fokusstart für TV-Seiten, die selbst keinen setzen.
 * Läuft nur, wenn nach dem Laden noch der Body den Fokus hat, und setzt den
 * Fokus auf das erste sinnvolle Ziel (Zurück-Knopf, sonst erstes Ziel der
 * Seite). Die Dia-Show und Seiten mit eigenem Fokusstart bleiben unberührt.
 */
import { usePathname } from "next/navigation";
import { useEffect } from "react";

const AUSNAHME = ["/tv"];

function erstesZiel(root: HTMLElement): HTMLElement | null {
  const bereiche = Array.from(root.querySelectorAll<HTMLElement>(".tv-shell__main, main"));
  const kandidaten: HTMLElement[] = [];
  for (const bereich of bereiche) {
    for (const el of Array.from(
      bereich.querySelectorAll<HTMLElement>('a[href], button, [tabindex]:not([tabindex="-1"])'),
    )) {
      if (!kandidaten.includes(el)) kandidaten.push(el);
    }
  }
  if (kandidaten.length === 0) {
    for (const el of Array.from(
      root.querySelectorAll<HTMLElement>('a[href], button, [tabindex]:not([tabindex="-1"])'),
    )) {
      if (kandidaten.includes(el)) continue;
      if (el.closest(".tvd__leiste, [data-tvh-nav], .tva, .tvt--rest")) continue;
      kandidaten.push(el);
    }
  }
  for (const el of kandidaten) {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    const style = getComputedStyle(el);
    if (style.visibility === "hidden" || style.display === "none" || style.pointerEvents === "none") continue;
    return el;
  }
  return null;
}

export default function TvFokusStart() {
  const pfad = usePathname();

  useEffect(() => {
    if (!pfad || AUSNAHME.includes(pfad)) return;
    let abgebrochen = false;
    const versuche = [60, 260, 600];
    const timer = versuche.map((ms) =>
      window.setTimeout(() => {
        if (abgebrochen) return;
        const aktiv = document.activeElement;
        if (aktiv && aktiv !== document.body && aktiv !== document.documentElement) {
          abgebrochen = true;
          return;
        }
        const ziel = erstesZiel(document.body);
        if (ziel) {
          ziel.focus({ preventScroll: true });
          if (document.activeElement === ziel) abgebrochen = true;
        }
      }, ms),
    );
    return () => {
      abgebrochen = true;
      for (const id of timer) window.clearTimeout(id);
    };
  }, [pfad]);

  return null;
}
