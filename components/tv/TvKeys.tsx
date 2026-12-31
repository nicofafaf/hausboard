"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { nextFocusIndex, pageScrollDelta, tvKeyAction } from "@/lib/tv/keys";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function isVisible(element: HTMLElement): boolean {
  if (element.hasAttribute("hidden") || element.getAttribute("aria-hidden") === "true") return false;
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function scrollTarget(): HTMLElement | null {
  const root = (document.scrollingElement as HTMLElement | null) ?? document.documentElement;
  if (root.scrollHeight > root.clientHeight + 2) return root;
  // Sonst die größte innere Scrollfläche (etwa die Chronik-Liste).
  const candidates = Array.from(
    document.querySelectorAll<HTMLElement>("[data-tv-scroll], .chrontv__list, main *"),
  ).filter((el) => {
    if (el.scrollHeight <= el.clientHeight + 2) return false;
    const overflowY = getComputedStyle(el).overflowY;
    return overflowY === "auto" || overflowY === "scroll";
  });
  candidates.sort(
    (a, b) => b.scrollHeight - b.clientHeight - (a.scrollHeight - a.clientHeight),
  );
  return candidates[0] ?? null;
}

function scrollByStep(step: number): boolean {
  const target = scrollTarget();
  if (!target) return false;
  target.scrollBy({ top: step, behavior: "smooth" });
  return true;
}

/**
 * Tasten am TV für alle Seiten ohne eigenes Steuerkreuz: Pfeile bewegen den
 * Fokus sinnvoll durch die sichtbaren Ziele, PageUp/PageDown scrollen lange
 * Seiten, Zurück führt zur Bühne. Karussells, Wisch-Bereiche und Eingaben
 * behalten ihre Tasten.
 */
export default function TvKeys() {
  const router = useRouter();
  const pathname = usePathname() ?? "/tv";

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // Hat eine andere Tastenlogik (etwa TvScroll oder ein Karussell) die
      // Taste schon behandelt, bleibt sie unberührt – nichts doppelt auslösen.
      if (event.defaultPrevented) return;
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      // Bei Tastendrücken ohne Elementziel (etwa window oder document) nicht
      // abstürzen: dann gelten die allgemeinen Pfeiltasten.
      const target = event.target instanceof HTMLElement ? event.target : null;
      const inField =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        Boolean(target?.isContentEditable);
      // Bühne, Haus, Zug und Sonntagsritual haben eigene Pfeiltasten-Logik.
      const ownKeys = Boolean(document.querySelector(".tv-root, .tvb, .tvzug, .stv, .tvh"));
      const inCarousel = Boolean(
        target?.closest(".stage__track, .tvzug__room, .stage, [data-tv-carousel]"),
      );
      const action = tvKeyAction(event.key, { ownKeys, inCarousel, inField });
      if (action === "none") return;

      if (action === "back") {
        event.preventDefault();
        router.push("/tv/buehne");
        return;
      }

      if (action === "pageDown" || action === "pageUp") {
        event.preventDefault();
        const delta = pageScrollDelta(window.innerHeight, action === "pageDown");
        scrollByStep(delta);
        return;
      }

      event.preventDefault();
      const all = Array.from(document.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(isVisible);
      if (all.length === 0) {
        scrollByStep(Math.round(window.innerHeight * 0.15) * (action === "next" ? 1 : -1));
        return;
      }
      const active = document.activeElement as HTMLElement | null;
      const current = active ? all.indexOf(active) : -1;
      const next = all[nextFocusIndex(current, all.length, action === "next")];
      next?.focus({ preventScroll: false });
      next?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, pathname]);

  return null;
}
