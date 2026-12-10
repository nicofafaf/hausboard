"use client";

import { memo } from "react";

/**
 * Zwei Schalter für alle: „Ton" und „Bewegung".
 *
 * Jeder Knopf zeigt Text und Symbol, nicht nur Farbe oder Ton. `aria-pressed`
 * sagt Vorlesehilfen den Zustand. Die Wahl bleibt im Gerät gespeichert.
 */
export default memo(function FeedbackSchalter({
  ton,
  bewegung,
  bereit,
  setTon,
  setBewegung,
  className,
  kompakt = false,
}: {
  ton: boolean;
  bewegung: boolean;
  bereit: boolean;
  setTon: (an: boolean) => void;
  setBewegung: (an: boolean) => void;
  className?: string;
  kompakt?: boolean;
}) {
  return (
    <div
      className={["fp-schalter", kompakt ? "fp-schalter--kompakt" : "", className ?? ""]
        .filter(Boolean)
        .join(" ")}
      role="group"
      aria-label="Ton und Bewegung"
    >
      <button
        type="button"
        className="fp-schalter__knopf"
        aria-pressed={ton}
        onClick={() => setTon(!ton)}
      >
        <span className="fp-schalter__zeichen" aria-hidden>
          {ton ? "♪" : "∅"}
        </span>
        <span className="fp-schalter__text">Ton {ton ? "an" : "aus"}</span>
        {ton && !bereit ? <span className="fp-schalter__wartet">Klick startet den Ton</span> : null}
      </button>
      <button
        type="button"
        className="fp-schalter__knopf"
        aria-pressed={bewegung}
        onClick={() => setBewegung(!bewegung)}
      >
        <span className="fp-schalter__zeichen" aria-hidden>
          {bewegung ? "→" : "⊘"}
        </span>
        <span className="fp-schalter__text">Bewegung {bewegung ? "an" : "aus"}</span>
      </button>
    </div>
  );
});
