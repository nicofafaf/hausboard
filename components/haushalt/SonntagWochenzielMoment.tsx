"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RueckblickPerson } from "@/lib/haushalt/wochenzielRueckblick";
import { useFokusFalle } from "@/components/ui/hb/useFokusFalle";
import "./wochenziel-rueckblick.css";

/**
 * W6 P4: Leiser Sonntagsmoment mit den erreichten Wochenzielen. Erscheint nur
 * sonntags ab 17 Uhr, einmal je Woche auf diesem Gerät. Kein Leuchten, kein
 * Ton, Schließen per Knopf oder Escape. Bei reduzierter Bewegung ohne Einblendung.
 */
export default function SonntagWochenzielMoment({
  weekKey,
  faellig,
  zeilen,
  satz,
  schluessel,
}: {
  weekKey: string;
  faellig: boolean;
  zeilen: RueckblickPerson[];
  satz: string;
  schluessel: string;
}) {
  const [offen, setOffen] = useState(false);
  const knopfRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  // W9 P3: Tabulator bleibt im Moment.
  useFokusFalle(panelRef, offen);

  useEffect(() => {
    if (!faellig || zeilen.length === 0) return;
    try {
      if (window.localStorage.getItem(schluessel) === "1") return;
    } catch {
      // Ohne Speicher bleibt der Moment einmal sichtbar.
    }
    setOffen(true);
  }, [faellig, schluessel, zeilen.length]);

  const schliessen = useCallback(() => {
    setOffen(false);
    try {
      window.localStorage.setItem(schluessel, "1");
    } catch {
      // Ohne Speicher erscheint der Moment beim nächsten Laden wieder.
    }
  }, [schluessel]);

  useEffect(() => {
    if (!offen) return;
    knopfRef.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        schliessen();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [offen, schliessen]);

  if (!offen) return null;

  return (
    <div className="wzmom" role="presentation" data-wochenziel-moment data-wochenziel-moment-woche={weekKey}>
      <section ref={panelRef} className="wzmom__panel" role="dialog" aria-modal="true" aria-labelledby="wzmom-titel">
        <p className="wzmom__kicker">Sonntag</p>
        <h2 className="wzmom__titel" id="wzmom-titel">
          Eure Woche
        </h2>
        <ul className="wzmom__liste">
          {zeilen.map((zeile) => (
            <li key={zeile.id} className="wzmom__zeile" data-wochenziel-person={zeile.id}>
              <div className="wzmom__kopf">
                <span className="wzmom__name">{zeile.name}</span>
                <span className={zeile.erreicht ? "wzmom__wert is-erreicht" : "wzmom__wert"}>
                  {zeile.text}
                  {zeile.erreicht ? " · erreicht" : ""}
                </span>
              </div>
              <div
                className="wzmom__balken"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={zeile.prozent}
                aria-label={`${zeile.name}: ${zeile.text}`}
              >
                <span
                  className={zeile.erreicht ? "wzmom__fuell is-erreicht" : "wzmom__fuell"}
                  style={{ width: `${zeile.prozent}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
        <p className="wzmom__satz" data-wochenziel-moment-satz>
          {satz}
        </p>
        <button ref={knopfRef} type="button" className="wzmom__knopf" onClick={schliessen} data-wochenziel-moment-close>
          Weiter
        </button>
      </section>
    </div>
  );
}
