"use client";

import { useEffect, useRef, useState } from "react";
import { designTokens } from "@/app/design/tokens";

/** Zahlenanzeige: große Zahl mit Einheit und ruhigem Label, zählt in 500 ms hoch. */
export function Zahlenanzeige({
  value,
  label,
  unit,
  size = "mobile",
  animateKey,
  startFrom = 0,
  className,
}: {
  value: number;
  label?: string;
  unit?: string;
  size?: "tv" | "section" | "mobile";
  animateKey?: string | number;
  /** Startwert beim ersten Einzählen; Standard 0. */
  startFrom?: number;
  className?: string;
}) {
  const [display, setDisplay] = useState(value);
  const [counting, setCounting] = useState(false);
  const previous = useRef(startFrom);

  useEffect(() => {
    const duration = designTokens.motion.durations.number;
    const reduce =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setDisplay(value);
      setCounting(false);
      previous.current = value;
      return;
    }
    const from = previous.current;
    previous.current = value;
    if (from === value) {
      setDisplay(value);
      setCounting(false);
      return;
    }
    let frame = 0;
    const startedAt = performance.now();
    setDisplay(from);
    setCounting(true);
    const tick = (now: number) => {
      const progress = Math.min(1, Math.max(0, (now - startedAt) / duration));
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(from + (value - from) * eased));
      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        setDisplay(value);
        setCounting(false);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      setCounting(false);
    };
  }, [value, animateKey]);

  return (
    <div className={["hb-number", `hb-number--${size}`, className].filter(Boolean).join(" ")}>
      {label ? <span className="hb-number__label">{label}</span> : null}
      <span className="hb-number__line">
        <span
          key={animateKey}
          className="hb-number__value"
          data-count-target={value}
          data-count-value={display}
          data-count-active={counting ? "true" : "false"}
        >
          {display}
        </span>
        {unit ? <span className="hb-number__unit">{unit}</span> : null}
      </span>
    </div>
  );
}
