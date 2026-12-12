"use client";

import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import type { StartStrip } from "@/lib/shell/start";

/**
 * Ein wischbarer Streifen: eine Karte pro Bild, Punkte darunter. Die Punkte
 * sind 44 px hoch, damit sie als Ziel taugen.
 */
export default function StartCarousel({ strip }: { strip: StartStrip }) {
  const [index, setIndex] = useState(0);
  const track = useRef<HTMLDivElement | null>(null);

  const onScroll = useCallback(() => {
    const el = track.current;
    if (!el || el.clientWidth === 0) return;
    const next = Math.round(el.scrollLeft / el.clientWidth);
    setIndex(Math.max(0, Math.min(strip.cards.length - 1, next)));
  }, [strip.cards.length]);

  const go = (target: number) => {
    const el = track.current;
    if (!el) return;
    el.scrollTo({ left: target * el.clientWidth, behavior: "smooth" });
  };

  return (
    <section className="strip" aria-labelledby={`strip-${strip.id}`}>
      <h2 className="strip__title" id={`strip-${strip.id}`}>
        {strip.title}
      </h2>
      <div
        className="strip__track"
        ref={track}
        onScroll={onScroll}
        role="group"
        aria-label={strip.title}
      >
        {strip.cards.map((card) => (
          <Link
            key={card.id}
            className="strip__card"
            href={card.href}
            data-anim="papier"
          >
            <span className="strip__cardtitle">{card.title}</span>
            <span className="strip__cardmeta">{card.meta}</span>
          </Link>
        ))}
      </div>
      <div className="strip__dots">
        {strip.cards.length > 1
          ? strip.cards.map((card, dot) => (
              <button
                key={card.id}
                type="button"
                className={`strip__dot${dot === index ? " is-on" : ""}`}
                aria-label={`${strip.title}: ${card.title}`}
                aria-current={dot === index}
                onClick={() => go(dot)}
              >
                <span />
              </button>
            ))
          : null}
      </div>
    </section>
  );
}
