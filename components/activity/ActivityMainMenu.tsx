"use client";

/**
 * Hauptmenü von Activity am TV: Keyart mit warmem Licht, großer Titel und vier
 * klare Einträge. Bedienung nur mit Pfeiltasten und OK; die aktive Zeile trägt
 * einen Messingbalken. „So geht's“ und „Figuren“ öffnen eine ruhige Tafel im
 * selben Rahmen, „Spiele“ führt zur Spieleübersicht.
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import TvKeyart from "@/components/tv/TvKeyart";
import { useTvFocus } from "@/components/familieparty/useTvFocus";
import { ACTIVITY_FARBEN } from "@/lib/activity/figuren";
import { ACTIVITY_REGELN } from "@/lib/activity/regeln";
import "./activity-menu.css";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

const BG = "/assets/activity/mainmenu.jpg";
type Panel = "so" | "figuren" | null;

const STEPS = ACTIVITY_REGELN;

export default function ActivityMainMenu({
  onStart,
  busy,
  error,
}: {
  onStart: () => void;
  busy: boolean;
  error: string | null;
}) {
  const s = sFuer(useSprache());
  const [panel, setPanel] = useState<Panel>(null);
  const [montiert, setMontiert] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  const backRef = useRef<HTMLButtonElement | null>(null);
  const returnRef = useRef<"so" | "figuren" | null>(null);
  useTvFocus(rootRef);

  useEffect(() => {
    setMontiert(true);
  }, []);

  const openPanel = useCallback((next: Exclude<Panel, null>) => {
    returnRef.current = next;
    setPanel(next);
  }, []);

  const closePanel = useCallback(() => {
    setPanel(null);
  }, []);

  // Fokus: in der Tafel auf „Zurück“, zurück im Menü auf dem Eintrag, der sie öffnete.
  useEffect(() => {
    if (panel) {
      backRef.current?.focus({ preventScroll: true });
      return;
    }
    const target = returnRef.current;
    if (!target) return;
    returnRef.current = null;
    rootRef.current
      ?.querySelector<HTMLElement>(`[data-act-menu="${target}"]`)
      ?.focus({ preventScroll: true });
  }, [panel]);

  // OK auf der Fernbedienung ist Enter: löst das fokussierte Ziel genau einmal aus.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key !== "OK") return;
      const active = document.activeElement as HTMLElement | null;
      if (
        active &&
        (rootRef.current?.contains(active) || panelRef.current?.contains(active)) &&
        (active.tagName === "BUTTON" || active.tagName === "A")
      ) {
        event.preventDefault();
        active.click();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  return (
    <TvKeyart
      page="activity"
      klassisch
      bg={BG}
      titel="Activity"
      status=""
      feld=""
      aktiv="menue"
      ariaLabel="Activity am TV"
      stageLabel="Hauptmenü"
    >
      <div className="act-menu" ref={rootRef} data-act-tv-phase="menue">
        {panel === null ? (
          <>
            <nav className="act-menu__nav" aria-label={s("Activity Hauptmenü")}>
              <button
                type="button"
                className="act-menu__item"
                data-act-menu="neu"
                autoFocus
                disabled={busy}
                onClick={onStart}
              >
                <span className="act-menu__num" aria-hidden="true">
                  01
                </span>
                <span className="act-menu__itemlabel">{busy ? s("Öffne …") : s("Neue Partie")}</span>
              </button>
              <button
                type="button"
                className="act-menu__item"
                data-act-menu="so"
                onClick={() => openPanel("so")}
              >
                <span className="act-menu__num" aria-hidden="true">
                  02
                </span>
                <span className="act-menu__itemlabel">{s("So geht's")}</span>
              </button>
              <button
                type="button"
                className="act-menu__item"
                data-act-menu="figuren"
                onClick={() => openPanel("figuren")}
              >
                <span className="act-menu__num" aria-hidden="true">
                  03
                </span>
                <span className="act-menu__itemlabel">{s("Figuren")}</span>
              </button>
              <Link className="act-menu__item" data-act-menu="spiele" href="/tv/spiele">
                <span className="act-menu__num" aria-hidden="true">
                  04
                </span>
                <span className="act-menu__itemlabel">{s("Spiele")}</span>
              </Link>
            </nav>
          </>
        ) : panel === "figuren" ? (
          <section className="act-menu__panel" aria-live="polite">
            <h2 className="act-menu__panelhead">{s("Sechs Farben, sechs Figuren")}</h2>
            <p className="act-menu__paneltext">
              Jede Person wählt am Handy Figur und Farbe. Die Farbe steht immer mit Name und
              Figur.
            </p>
            <ul className="act-menu__farben" aria-label={s("Farben der Figuren")}>
              {ACTIVITY_FARBEN.map((farbe) => (
                <li key={farbe.key} className="act-menu__farbe">
                  <span
                    className="act-menu__swatch"
                    style={{ background: farbe.hex }}
                    aria-hidden="true"
                  />
                  <span>{farbe.label}</span>
                </li>
              ))}
            </ul>
            <button
              ref={backRef}
              type="button"
              className="tvka-btn act-menu__back"
              data-act-menu-back
              onClick={closePanel}
            >
              Zurück
            </button>
          </section>
        ) : null}
        {panel === "so" && montiert
          ? createPortal(
              <section
                ref={panelRef}
                className="act-menu__panel act-menu__panel--rules"
                aria-live="polite"
              >
                <h2 className="act-menu__panelhead">So geht&apos;s</h2>
                <div className="act-menu__rules">
                  {STEPS.map((regel) => (
                    <p key={regel.titel} className="act-menu__rule">
                      <strong>{regel.titel}:</strong> {regel.text}
                    </p>
                  ))}
                </div>
                <button
                  ref={backRef}
                  type="button"
                  className="tvka-btn act-menu__back"
                  data-act-menu-back
                  onClick={closePanel}
                >
                  Zurück
                </button>
              </section>,
              document.body,
            )
          : null}

        {error ? (
          <p className="act-menu__error" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </TvKeyart>
  );
}
