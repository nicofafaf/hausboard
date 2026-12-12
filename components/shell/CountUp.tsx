"use client";

import { useEffect, useRef, useState } from "react";
import { COUNT_MS, countValue } from "@/lib/haushalt/feel";

/**
 * Zählt beim Öffnen einmal von 0 auf den Wert: höchstens 600 ms, ease-out.
 * Danach steht die Zahl still, auch wenn sie sich später ändert. Bei
 * reduzierter Bewegung steht sie sofort. Die gemessene Dauer landet in
 * `data-count-ms`, damit der Beleg sie ablesen kann.
 */
export default function CountUp({
  value,
  duration = COUNT_MS,
  className = "start__num",
}: {
  value: number;
  duration?: number;
  className?: string;
}) {
  const [shown, setShown] = useState(0);
  const started = useRef(false);
  const ref = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const node = ref.current;

    // Nur beim ersten Mal zählen; spätere Werte springen direkt.
    if (started.current) {
      setShown(value);
      return;
    }
    started.current = true;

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
      setShown(countValue(value, t));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    // Der letzte Schritt hängt am Timer, nicht am nächsten Bild: so endet die
    // Zählung sicher innerhalb der Dauer, auch wenn ein Bild fehlt.
    const end = window.setTimeout(() => {
      cancelAnimationFrame(frame);
      setShown(value);
      node?.setAttribute("data-count-ms", String(Math.round(performance.now() - start)));
    }, duration);

    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(end);
    };
  }, [value, duration]);

  return (
    <span className={className} ref={ref} data-count-target={value}>
      {shown}
    </span>
  );
}
