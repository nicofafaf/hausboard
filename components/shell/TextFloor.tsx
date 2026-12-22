"use client";

import { useEffect } from "react";

/** Unter dieser Breite gilt die Untergrenze. */
const MAX_WIDTH = 700;

/** Die Untergrenze für Schrift am Handy. */
const FLOOR = 16;

/**
 * Runde AX: eine Regel statt Einzelfälle.
 *
 * Am Handy bekommt jedes Element, das Text direkt trägt und kleiner als
 * 16 px rechnet, genau 16 px. Größere Schriften bleiben, wie sie sind.
 * Neue Inhalte nach dem Laden werden über einen Beobachter nachgezogen.
 * Ausnahme: das „TV-Bild“ in der Fernbedienung ist ein maßstabsgetreues
 * Abbild des Fernsehers; dort bleiben die verkleinerten Schriften, wie sie
 * sind, sonst passt das Bild nicht mehr in 16:9.
 */
export default function TextFloor() {
  useEffect(() => {
    let frame = 0;

    const apply = () => {
      if (window.innerWidth > MAX_WIDTH) return;
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const seen = new Set<Element>();
      let node = walker.nextNode();
      while (node) {
        if (node.textContent?.trim()) {
          const el = node.parentElement;
          if (el && !seen.has(el) && !el.closest("svg") && !el.closest("select") && !el.closest(".tvm")) {
            seen.add(el);
            const size = parseFloat(getComputedStyle(el).fontSize);
            if (Number.isFinite(size) && size < FLOOR) {
              el.style.fontSize = `${FLOOR}px`;
            }
          }
        }
        node = walker.nextNode();
      }
    };

    const schedule = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(apply);
    };

    schedule();
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return null;
}
