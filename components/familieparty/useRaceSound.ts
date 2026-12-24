"use client";

import { useEffect, useRef } from "react";
import { spieleHausTon } from "@/lib/audio/toene";

/**
 * Runde 47: Renn-Töne aus dem HausBoard-Klang-Satz.
 * Countdown tickt nur in den letzten drei Sekunden, richtig/falsch und Sieg
 * kommen aus lib/audio/toene.ts – keine eigenen Oszillatoren mehr.
 */
export function useRaceSound(input: {
  countdown: number | null;
  checkpoint: number;
  finished: boolean;
}): void {
  const lastCountdown = useRef<number | null>(null);
  const lastCheckpoint = useRef(0);
  const lastFinished = useRef(false);

  useEffect(() => {
    if (input.countdown === null) return;
    if (input.countdown !== lastCountdown.current) {
      lastCountdown.current = input.countdown;
      if (input.countdown >= 1 && input.countdown <= 3) {
        spieleHausTon("ticken");
      }
    }
  }, [input.countdown]);

  useEffect(() => {
    if (input.checkpoint > lastCheckpoint.current) {
      lastCheckpoint.current = input.checkpoint;
      spieleHausTon("richtig");
    }
  }, [input.checkpoint]);

  useEffect(() => {
    if (input.finished && !lastFinished.current) {
      lastFinished.current = true;
      spieleHausTon("sieg");
    }
  }, [input.finished]);
}
