"use client";

import { useEffect, useState } from "react";
import type { FamiliePartyHandReveal } from "@/lib/games/types";
import { handkarte, handkartenBild } from "@/lib/familieparty/handkarten";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

/**
 * TV-Reveal einer gespielten Karte: 2,6 Sekunden sichtbar, dann zurück ins
 * Spiel. Vor dem Ausspielen gibt es nichts zu sehen – der Zustand ist leer.
 */
export default function HandkartenReveal({
  reveal,
}: {
  reveal: FamiliePartyHandReveal | null;
}) {
  const s = sFuer(useSprache());
  const [sichtbar, setSichtbar] = useState(false);

  useEffect(() => {
    if (!reveal) {
      setSichtbar(false);
      return;
    }
    // Nur eine frische Karte ist eine Bühne; ein alter Zustand bleibt still.
    const alter = Math.max(0, Date.now() - reveal.at);
    if (alter > 3000) {
      setSichtbar(false);
      return;
    }
    setSichtbar(true);
    const timer = window.setTimeout(
      () => setSichtbar(false),
      Math.max(300, 2600 - alter),
    );
    return () => window.clearTimeout(timer);
  }, [reveal?.at, reveal?.cardId]);

  if (!reveal || !sichtbar) return null;
  const karte = handkarte(reveal.cardId);
  const folge = reveal.text.includes(": ")
    ? reveal.text.slice(reveal.text.indexOf(": ") + 2)
    : reveal.text;

  return (
    <section
      className="fp-hand-reveal"
      role="status"
      aria-live="polite"
      aria-label={s("{name} spielt {card}", { name: reveal.name, card: s(reveal.cardName) })}
    >
      <div className="fp-hand-reveal__karte">
        <img
          className="fp-hand-reveal__bild"
          src={handkartenBild(reveal.cardId)}
          alt=""
          width={150}
          height={200}
        />
        <div className="fp-hand-reveal__inhalt">
          <p className="fp-hand-reveal__kicker">{s("{name} spielt", { name: reveal.name })}</p>
          <h2>{s(reveal.cardName)}</h2>
          {karte ? <p className="fp-hand-reveal__wirkung">{s(karte.effect)}</p> : null}
          <p className="fp-hand-reveal__folge">{s(folge)}</p>
        </div>
      </div>
    </section>
  );
}
