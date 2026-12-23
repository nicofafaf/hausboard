"use client";

import { useEffect, useState } from "react";

/**
 * Kleine Uhr für den festen Kopfbereich aller TV-Flächen.
 * Zeigt vor dem ersten Tick ein ruhiges Platzhalterformat, damit das Layout
 * schon beim ersten Bild steht und nicht springt.
 */
export default function TvClock({ className = "" }: { className?: string }) {
  const [time, setTime] = useState("--:--");

  useEffect(() => {
    const tick = () => {
      const next = new Date().toLocaleTimeString("de-DE", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Europe/Berlin",
      });
      setTime((current) => (current === next ? current : next));
    };
    tick();
    const id = window.setInterval(tick, 15_000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <span className={`tvclock${className ? ` ${className}` : ""}`} aria-label="Uhrzeit">
      {time}
    </span>
  );
}
