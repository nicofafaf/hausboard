"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import DishCard from "./DishCard";
import type { PackCardView } from "@/lib/packs/cards";
import {
  BAND_CARD_GAP,
  BAND_CARD_WIDTH_PHONE,
  BAND_CARD_WIDTH_TV,
  BAND_DURATION_MS,
  BAND_HOLD_MS,
  BAND_STEP_MS,
  bandDistance,
  bandEase,
  bandSnapOffset,
  bandTargetIndex,
  bandTickIndex,
} from "@/lib/packs/band";

interface RevealBandProps {
  target: PackCardView;
  fillers: PackCardView[];
  variant: "phone" | "tv";
  runKey: string;
  holdMs?: number;
  onTick?: (card: PackCardView) => void;
  onSnap?: (card: PackCardView) => void;
  onDone?: () => void;
}

/**
 * Das Band: startet mit 1400 px/s, bremst über 3,2 s kubisch aus und rastet
 * die Zielkarte in der Mitte ein. Der letzte Rest wird in 120 ms gezogen,
 * damit die Karte genau sitzt. Weißblitz 90 ms, Karte wächst auf 1,06.
 */
export default function RevealBand({
  target,
  fillers,
  variant,
  runKey,
  holdMs = BAND_HOLD_MS,
  onTick,
  onSnap,
  onDone,
}: RevealBandProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const stripRef = useRef<HTMLDivElement | null>(null);
  const [layout, setLayout] = useState({
    width: variant === "tv" ? 1280 : 390,
    cardWidth: variant === "tv" ? BAND_CARD_WIDTH_TV : BAND_CARD_WIDTH_PHONE,
  });
  const [snapped, setSnapped] = useState(false);
  const [flash, setFlash] = useState(false);
  const doneRef = useRef(false);
  const tickRef = useRef(-1);

  const targetIndex = useMemo(
    () =>
      bandTargetIndex({
        distance: bandDistance(),
        cardWidth: layout.cardWidth,
        gap: BAND_CARD_GAP,
        viewportWidth: layout.width,
      }),
    [layout],
  );

  const cards = useMemo(() => {
    const source = fillers.length > 0 ? fillers : [target];
    const list = [...source];
    while (list.length < targetIndex + 10) list.push(...source);
    list.splice(targetIndex, 0, target);
    return list;
  }, [fillers, target, targetIndex]);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const strip = stripRef.current;
    if (!viewport || !strip) return;
    const width = viewport.clientWidth;
    const first = strip.firstElementChild as HTMLElement | null;
    const cardWidth = first?.getBoundingClientRect().width || layout.cardWidth;
    if (Math.abs(width - layout.width) > 1 || Math.abs(cardWidth - layout.cardWidth) > 1) {
      setLayout({ width, cardWidth });
    }
  }, [layout.cardWidth, layout.width, runKey]);

  useEffect(() => {
    const viewport = viewportRef.current;
    const strip = stripRef.current;
    if (!viewport || !strip) return;
    const width = viewport.clientWidth || layout.width;
    const cardWidth = layout.cardWidth;
    const distance = bandDistance();
    const snapOffset = bandSnapOffset({
      targetIndex,
      cardWidth,
      gap: BAND_CARD_GAP,
      viewportWidth: width,
    });
    const start = performance.now();
    let frame = 0;
    let finished = false;
    let flashTimer = 0;
    let doneTimer = 0;

    setSnapped(false);
    setFlash(false);
    tickRef.current = -1;
    doneRef.current = false;
    strip.style.transition = "none";
    strip.style.transform = "translate3d(0,0,0)";
    void strip.offsetWidth;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / BAND_DURATION_MS);
      const offset = distance * bandEase(t);
      strip.style.transform = `translate3d(${-offset}px,0,0)`;
      const index = bandTickIndex(offset, cardWidth, BAND_CARD_GAP, width);
      if (index !== tickRef.current) {
        tickRef.current = index;
        const card = cards[index];
        if (card) onTick?.(card);
      }
      if (t < 1) {
        frame = requestAnimationFrame(tick);
        return;
      }
      if (finished) return;
      finished = true;
      strip.style.transition = "transform 120ms cubic-bezier(.2,.8,.2,1)";
      strip.style.transform = `translate3d(${-snapOffset}px,0,0)`;
      setSnapped(true);
      setFlash(true);
      flashTimer = window.setTimeout(() => setFlash(false), 90);
      onSnap?.(target);
      doneTimer = window.setTimeout(() => {
        if (doneRef.current) return;
        doneRef.current = true;
        onDone?.();
      }, holdMs);
    };

    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(flashTimer);
      window.clearTimeout(doneTimer);
      strip.style.transition = "";
    };
  }, [cards, holdMs, layout.cardWidth, layout.width, onDone, onSnap, onTick, runKey, target, targetIndex]);

  return (
    <div
      className={`band band--${variant}`}
      data-band-start={BAND_DURATION_MS}
      data-band-snap={BAND_DURATION_MS}
      data-band-step={BAND_STEP_MS}
      data-band-hold={holdMs}
    >
      <div className="band__viewport" ref={viewportRef}>
        <div className="band__strip" ref={stripRef}>
          {cards.map((card, index) => (
            <div
              key={`${card.recipeId}-${index}`}
              className={`band__slot${index === targetIndex ? " is-target" : ""}${
                index === targetIndex && snapped ? " is-snapped" : ""
              }`}
            >
              <DishCard card={card} variant="band" />
            </div>
          ))}
        </div>
        <div className="band__center" aria-hidden />
        <div className={`band__flash${flash ? " is-on" : ""}`} aria-hidden />
      </div>
      <p className="band__live" aria-live="polite">
        {target.name}, {target.category}, {target.isNew ? "neu" : "Duplikat"}
      </p>
    </div>
  );
}
