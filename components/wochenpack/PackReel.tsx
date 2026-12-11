"use client";

import { useEffect, useRef } from "react";
import { STAGE_BY_ID, type ReelEntry } from "@/lib/wochenpack/stages";
import { shortenDishName } from "@/lib/wochenpack/format";

export default function PackReel({
  entries,
  stopIndex,
  duration,
  onDone,
  variant = "phone",
}: {
  entries: ReelEntry[];
  stopIndex: number;
  duration: number;
  onDone: () => void;
  variant?: "phone" | "tv";
}) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const cell = track.firstElementChild as HTMLElement | null;
    if (!cell) return;
    const gap = Number.parseFloat(getComputedStyle(track).columnGap || "8") || 8;
    const step = cell.getBoundingClientRect().width + gap;
    const leadCells = 3;
    const x = (leadCells - stopIndex) * step;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduced) {
      track.style.transform = `translate3d(${x}px, 0, 0)`;
      doneRef.current();
      return;
    }

    const animation = track.animate(
      [
        { transform: "translate3d(0, 0, 0)" },
        { transform: `translate3d(${x}px, 0, 0)` },
      ],
      {
        duration,
        easing: "cubic-bezier(0.12, 0.72, 0.06, 1)",
        fill: "forwards",
      },
    );
    animation.onfinish = () => doneRef.current();
    return () => animation.cancel();
  }, [duration, entries, stopIndex]);

  return (
    <div className={`reel reel--${variant}`} aria-hidden>
      <div className="reel__track" ref={trackRef}>
        {entries.map((entry, index) => {
          const stage = STAGE_BY_ID[entry.stage];
          return (
            <div
              key={`${entry.id}-${index}`}
              className={`reel__cell${index === stopIndex ? " is-target" : ""}`}
              style={{ "--stage": stage.color } as React.CSSProperties}
            >
              <span className="reel__stage">{stage.word}</span>
              <strong className="reel__name">
                {variant === "tv" ? shortenDishName(entry.name, 24, 9) : entry.name}
              </strong>
              <span className="reel__time">
                {entry.timeMinutes === null ? "Zeit offen" : `${entry.timeMinutes} Min.`}
              </span>
            </div>
          );
        })}
      </div>
      <span className="reel__pointer" />
      <span className="reel__fade reel__fade--left" />
      <span className="reel__fade reel__fade--right" />
    </div>
  );
}
