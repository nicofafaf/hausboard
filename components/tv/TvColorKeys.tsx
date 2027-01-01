"use client";

import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  TV_COLOR_KEY_LABEL,
  colorKeyFromEvent,
  colorTargetsForPath,
  type TvColorKey,
} from "@/lib/tv/welleF";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

const TV_ROOT_SELECTOR =
  ".tv-root, .tvb, .tvzug, .tvu, .chrontv, .budtv, .tvrev, .kkv, .etv, .tvfp, .mtv, .stv, .tvw, .tvhaus, .tvk, .tvgate, .tvh, .tvka, .act-salon, .act-stage, .tvof, .tvpair, .tvd, .lobbytv, .smtv, .kftv, .nstv";

function isVisible(element: Element): element is HTMLElement {
  if (!(element instanceof HTMLElement)) return false;
  const rect = element.getBoundingClientRect();
  const style = getComputedStyle(element);
  return (
    rect.width > 1 &&
    rect.height > 1 &&
    style.display !== "none" &&
    style.visibility !== "hidden" &&
    Number(style.opacity) > 0
  );
}

function findVisible(selector: string): HTMLElement | null {
  if (!selector) return null;
  const nodes = Array.from(document.querySelectorAll(selector));
  return nodes.find(isVisible) ?? null;
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
}

/**
 * Sichtbare Farbtasten-Leiste: Rot, Grün, Gelb und Blau springen direkt auf
 * vier wichtige Bereiche der aktuellen TV-Stufe. Nicht fokussierbare
 * Container bekommen dafür kurz tabindex="-1" und den Messing-Fokusring.
 */
export default function TvColorKeys() {
  const sprache = useSprache();
  const s = sFuer(sprache);
  const pathname = usePathname() ?? "/tv";
  const targets = useMemo(() => colorTargetsForPath(pathname), [pathname]);
  const [ready, setReady] = useState(false);
  const [activeKey, setActiveKey] = useState<TvColorKey | null>(null);
  const activeElementRef = useRef<HTMLElement | null>(null);
  const clearTimer = useRef<number | null>(null);

  useEffect(() => {
    const check = () => setReady(Boolean(document.querySelector(TV_ROOT_SELECTOR)));
    check();
    const observer = new MutationObserver(check);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [pathname]);

  useEffect(() => {
    const cleanup = () => {
      const previous = activeElementRef.current;
      if (previous) previous.classList.remove("tv-color-focus");
      activeElementRef.current = null;
    };
    cleanup();
    setActiveKey(null);
    if (clearTimer.current) window.clearTimeout(clearTimer.current);
    clearTimer.current = null;
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (isTypingTarget(event.target) || isTypingTarget(document.activeElement)) return;
      const color = colorKeyFromEvent({
        key: event.key,
        code: event.code,
        keyCode: event.keyCode,
      });
      if (!color) return;
      const target = targets.find((entry) => entry.key === color);
      if (!target) return;

      let element =
        findVisible(target.selector) ??
        (target.fallback ? findVisible(target.fallback) : null) ??
        findVisible(".tvb__view") ??
        findVisible("main");

      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();

      if (!element) return;
      cleanupActive();
      if (!element.hasAttribute("tabindex")) element.setAttribute("tabindex", "-1");
      element.classList.add("tv-color-focus");
      activeElementRef.current = element;
      element.focus({ preventScroll: true });
      setActiveKey(color);

      if (clearTimer.current) window.clearTimeout(clearTimer.current);
      clearTimer.current = window.setTimeout(() => {
        setActiveKey(null);
        clearTimer.current = null;
      }, 1400);
    };

    const cleanupActive = () => {
      const previous = activeElementRef.current;
      if (previous) previous.classList.remove("tv-color-focus");
      activeElementRef.current = null;
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      cleanupActive();
      if (clearTimer.current) window.clearTimeout(clearTimer.current);
    };
  }, [targets]);

  if (!ready) return null;

  return (
    <aside className="tvkeys" aria-label={s("Farbtasten der Fernbedienung")}>
      <span className="tvkeys__lead">{s("Farbtasten:")}</span>
      <span className="tvkeys__list">
        {targets.map((target) => (
          <span
            key={target.key}
            className={`tvkeys__item${activeKey === target.key ? " is-active" : ""}`}
            data-color={target.key}
          >
            <span className="tvkeys__key">{s(TV_COLOR_KEY_LABEL[target.key])}</span>
            <span className="tvkeys__label">{s(target.label)}</span>
          </span>
        ))}
      </span>
    </aside>
  );
}
