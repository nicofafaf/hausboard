"use client";

import { memo } from "react";
import { Icon } from "@/components/ui/hb";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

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
  const s = sFuer(useSprache());
  return (
    <div
      className={["fp-schalter", kompakt ? "fp-schalter--kompakt" : "", className ?? ""]
        .filter(Boolean)
        .join(" ")}
      role="group"
      aria-label={s("Ton und Bewegung")}
    >
      <button
        type="button"
        className="fp-schalter__knopf"
        aria-pressed={ton}
        onClick={() => setTon(!ton)}
      >
        <span className="fp-schalter__zeichen" aria-hidden>
          <Icon name={ton ? "check" : "close"} size={18} />
        </span>
        <span className="fp-schalter__text">{s(ton ? "Ton an" : "Ton aus")}</span>
      </button>
      <button
        type="button"
        className="fp-schalter__knopf"
        aria-pressed={bewegung}
        onClick={() => setBewegung(!bewegung)}
      >
        <span className="fp-schalter__zeichen" aria-hidden>
          <Icon name={bewegung ? "play" : "pause"} size={18} />
        </span>
        <span className="fp-schalter__text">{s(bewegung ? "Bewegung an" : "Bewegung aus")}</span>
      </button>
    </div>
  );
});
