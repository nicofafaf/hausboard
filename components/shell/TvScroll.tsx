"use client";

import { useEffect } from "react";
import {
  isTvBrowser,
  pickFocusIndex,
  staysInView,
  tvScrollIntent,
  tvScrollStep,
  tvScrollTarget,
  type TvScrollDirection,
} from "@/lib/shell/tvScroll";

/** Bedienbare Ziele, die der Fokus am Bildrand anlaufen darf. */
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

function isScrollableY(element: HTMLElement): boolean {
  const style = window.getComputedStyle(element);
  if (style.overflowY !== "auto" && style.overflowY !== "scroll") return false;
  return element.scrollHeight - element.clientHeight > 1;
}

function scrollableAncestor(element: HTMLElement | null): HTMLElement | null {
  let node: HTMLElement | null = element;
  while (node && node !== document.body && node !== document.documentElement) {
    if (isScrollableY(node)) return node;
    node = node.parentElement;
  }
  return null;
}

/**
 * Die Fläche, die am TV wirklich scrollt: die Detailseite (`.detail__main`),
 * der Bereich, in dem der Fokus steht, oder das Fenster (etwa Kisten-Staffel).
 */
function findScroller(): HTMLElement {
  const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const fromFocus = scrollableAncestor(active);
  if (fromFocus) return fromFocus;
  const detail = document.querySelector<HTMLElement>(".detail__main");
  if (detail) {
    const overflow = window.getComputedStyle(detail).overflowY;
    if (overflow === "auto" || overflow === "scroll") return detail;
  }
  return (document.scrollingElement as HTMLElement | null) ?? document.documentElement;
}

function isWindowScroller(scroller: HTMLElement): boolean {
  return scroller === document.scrollingElement || scroller === document.documentElement || scroller === document.body;
}

function viewportBounds(scroller: HTMLElement): { top: number; bottom: number; height: number } {
  if (isWindowScroller(scroller)) {
    return { top: 0, bottom: window.innerHeight, height: window.innerHeight };
  }
  const rect = scroller.getBoundingClientRect();
  return {
    top: Math.max(0, rect.top),
    bottom: Math.min(window.innerHeight, rect.bottom),
    height: window.innerHeight,
  };
}

/**
 * Alle sichtbaren, bedienbaren Ziele im aktuellen Bild – in DOM-Reihenfolge.
 * Bevorzugt werden Ziele, die ganz im Bild stehen; nur wenn es keines gibt,
 * zählen angeschnittene Ziele (dann holt der Fokus sie ins Bild).
 */
function visibleFocusables(bounds: { top: number; bottom: number }, fullOnly: boolean): HTMLElement[] {
  const nodes = Array.from(document.querySelectorAll<HTMLElement>(FOCUSABLE));
  return nodes.filter((element) => {
    if (element.tabIndex < 0) return false;
    if (element.closest('[aria-hidden="true"], .moreband:not(.is-open)')) return false;
    if (element.hasAttribute("disabled") || element.getAttribute("aria-disabled") === "true") return false;
    if (element.getClientRects().length === 0) return false;
    const style = window.getComputedStyle(element);
    if (style.visibility === "hidden" || style.display === "none") return false;
    const rect = element.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    if (rect.right <= 1 || rect.left >= window.innerWidth - 1) return false;
    if (fullOnly) {
      return rect.top >= bounds.top + 1 && rect.bottom <= bounds.bottom - 1;
    }
    return rect.bottom > bounds.top + 1 && rect.top < bounds.bottom - 1;
  });
}

function focusWithRing(element: HTMLElement, keepScroll: boolean): void {
  element.classList.add("tv-fokus");
  element.addEventListener("blur", () => element.classList.remove("tv-fokus"), { once: true });
  element.focus(keepScroll ? { preventScroll: true } : undefined);
}

function moveFocus(direction: TvScrollDirection, bounds: { top: number; bottom: number }): void {
  let items = visibleFocusables(bounds, true);
  let keepScroll = true;
  if (items.length === 0) {
    items = visibleFocusables(bounds, false);
    keepScroll = false;
  }
  const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const current = active ? items.indexOf(active) : -1;
  const nextIndex = pickFocusIndex(items.length, current, direction);
  if (nextIndex < 0) return;
  const next = items[nextIndex];
  if (next) focusWithRing(next, keepScroll);
}

/**
 * Fernbedienung am TV für alle Bühnen- und Detailseiten: Pfeil runter/hoch
 * scrollt weich um 60 % der Bildschirmhöhe, Bild runter/hoch um volle Höhe.
 * Am oberen oder unteren Ende bleibt die Seite stehen; der Fokus wandert zum
 * nächsten sichtbaren Bedienziel, damit OK immer wirkt. Läuft nur am TV
 * (Kennzeichen oder großer Bildschirm ohne feinen Zeiger) und nie doppelt:
 * hat das Karussell auf `stage__track` die Taste schon behandelt, bleibt sie
 * unberührt.
 */
export default function TvScroll() {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (isEditable(event.target)) return;
      if (document.querySelector(".moreband.is-open")) return;
      const direction = tvScrollIntent(event.key);
      if (!direction) return;

      const finePointer = window.matchMedia("(any-pointer: fine)").matches;
      if (
        !isTvBrowser({
          userAgent: navigator.userAgent,
          width: window.innerWidth,
          finePointer,
        })
      ) {
        return;
      }

      const scroller = findScroller();
      const bounds = viewportBounds(scroller);
      const step = tvScrollStep(event.key, bounds.height);
      const maxScroll = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
      const result = tvScrollTarget(scroller.scrollTop, step, maxScroll, direction);

      if (result.moved) {
        event.preventDefault();
        const delta = result.top - scroller.scrollTop;
        const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        if (active && active !== document.body && scroller.contains(active)) {
          const style = window.getComputedStyle(active);
          if (style.position !== "sticky" && style.position !== "fixed") {
            const rect = active.getBoundingClientRect();
            const keepsFocus = staysInView({
              top: rect.top,
              bottom: rect.bottom,
              viewTop: bounds.top,
              viewBottom: bounds.bottom,
              delta,
            });
            if (!keepsFocus) active.blur();
          }
        }
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        scroller.scrollTo({ top: result.top, behavior: reduce ? "auto" : "smooth" });
        return;
      }

      // Rand erreicht: Seite bleibt stehen, der Fokus geht zum nächsten Ziel.
      event.preventDefault();
      moveFocus(direction, bounds);
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return null;
}
