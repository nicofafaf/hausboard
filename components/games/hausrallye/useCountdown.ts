"use client";

import { useEffect, useState } from "react";

/** Countdown aus dem Server-Zeitpunkt; die Handy-Uhr entscheidet nie allein. */
export function useCountdown(nextAt: number | null): number | null {
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    if (nextAt === null) {
      setLeft(null);
      return;
    }
    const update = () => setLeft(Math.max(0, Math.ceil((nextAt - Date.now()) / 1000)));
    update();
    const timer = window.setInterval(update, 500);
    return () => window.clearInterval(timer);
  }, [nextAt]);

  return left;
}
