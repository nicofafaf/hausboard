"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Zählt beim Laden von 0 auf den Wert: 600 ms, ease-out. Bei reduzierter
 * Bewegung steht die Zahl sofort. Die gemessene Dauer landet in
 * `data-count-ms`, damit der Beleg sie ablesen kann.
 */
export default function CountUp({
  value,
  duration = 600,
}: {
  value: number;
  duration?: number;
}) {
  const [shown, setShown] = useState(0);
  const ref = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const node = ref.current;
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduce || value === 0) {
      setShown(value);
      node?.setAttribute("data-count-ms", "0");
      return;
    }

    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(Math.round(value * eased));
      if (t < 1) {
        frame = requestAnimationFrame(tick);
        return;
      }
      setShown(value);
      node?.setAttribute("data-count-ms", String(Math.round(performance.now() - start)));
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, duration]);

  return (
    <span className="start__num" ref={ref} data-count-target={value}>
      {shown}
    </span>
  );
}
