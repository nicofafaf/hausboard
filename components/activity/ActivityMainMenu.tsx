"use client";

/**
 * Hauptmenü von Activity am TV: Keyart mit warmem Licht, großer Titel und vier
 * klare Einträge. Bedienung nur mit Pfeiltasten und OK; die aktive Zeile trägt
 * einen Messingbalken. „So geht's“ und „Figuren“ öffnen eine ruhige Tafel im
 * selben Rahmen, „Spiele“ führt zur Spieleübersicht.
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import TvKeyart from "@/components/tv/TvKeyart";
import { useTvFocus } from "@/components/familieparty/useTvFocus";
import { ACTIVITY_FARBEN } from "@/lib/activity/figuren";
import "./activity-menu.css";

const BG = "/art/keyart/start/activity-detail.jpg";
type Panel = "so" | "figuren" | null;

const STEPS = [
  "Jede Person wählt am Handy Figur und Farbe.",
  "Gewürfelt wird am Handy. Die Figur läuft Feld für Feld über das Brett.",
  "Die Karte erscheint nur am Handy: zeichnen, Pantomime oder beschreiben.",
  "Die Partie läuft ohne Limit, bis eine Figur das Ziel erreicht. Wer das Ziel erreicht oder darüber hinauswürfelt, gewinnt sofort.",
] as const;

export default function ActivityMainMenu({
  onStart,
  busy,
  error,
}: {
  onStart: () => void;
  busy: boolean;
  error: string | null;
}) {
  const [panel, setPanel] = useState<Panel>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const backRef = useRef<HTMLButtonElement | null>(null);
  const returnRef = useRef<"so" | "figuren" | null>(null);
  useTvFocus(rootRef);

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
        rootRef.current?.contains(active) &&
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
      status="Das Spielbrett für den Tisch."
      feld="Hauptmenü"
      aktiv="menue"
      ariaLabel="Activity am TV"
      stageLabel="Hauptmenü"
      footer={<p className="act-menu__foot">Pfeiltasten wählen, OK drückt.</p>}
    >
      <div className="act-menu" ref={rootRef} data-act-tv-phase="menue">
        {panel === null ? (
          <>
            <div className="act-menu__info">
              <p className="act-menu__kicker">Partyspiel für den Abend</p>
              <p className="act-menu__lead">
                Zeichnen, Pantomime, Beschreiben. Jede Person spielt ihre eigene Figur.
              </p>
              <p className="act-menu__phone">
                Am Handy mitspielen: <strong>verbinden</strong>
              </p>
            </div>

            <nav className="act-menu__nav" aria-label="Activity Hauptmenü">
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
                <span className="act-menu__itemlabel">{busy ? "Öffne …" : "Neue Partie"}</span>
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
                <span className="act-menu__itemlabel">So geht&apos;s</span>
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
                <span className="act-menu__itemlabel">Figuren</span>
              </button>
              <Link className="act-menu__item" data-act-menu="spiele" href="/tv/spiele">
                <span className="act-menu__num" aria-hidden="true">
                  04
                </span>
                <span className="act-menu__itemlabel">Spiele</span>
              </Link>
            </nav>
          </>
        ) : (
          <section className="act-menu__panel" aria-live="polite">
            {panel === "so" ? (
              <>
                <h2 className="act-menu__panelhead">So geht&apos;s</h2>
                <ol className="act-menu__steps">
                  {STEPS.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </>
            ) : (
              <>
                <h2 className="act-menu__panelhead">Sechs Farben, sechs Figuren</h2>
                <p className="act-menu__paneltext">
                  Jede Person wählt am Handy Figur und Farbe. Die Farbe steht immer mit Name und
                  Figur.
                </p>
                <ul className="act-menu__farben" aria-label="Farben der Figuren">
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
              </>
            )}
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
        )}

        {error ? (
          <p className="act-menu__error" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </TvKeyart>
  );
}
