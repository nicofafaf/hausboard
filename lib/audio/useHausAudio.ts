"use client";

import { useCallback, useEffect, useState } from "react";
import {
  armHausAudio,
  hoereTon,
  istTonAn,
  setzeTonAn,
  spieleHausTon,
  type HausTon,
} from "./toene";

/**
 * Kleiner Klang-Hook für Handy und TV: liest den Schalter „Töne“ aus
 * localStorage, entsperrt Audio bei der ersten Geste und spielt jeden Ton
 * über lib/audio/toene.ts. prefers-reduced-motion wird hier absichtlich
 * nicht geprüft: Ton hat einen eigenen Schalter.
 */
export function useHausAudio(): {
  an: boolean;
  bereit: boolean;
  setAn: (wert: boolean) => void;
  spiele: (name: HausTon, optionen?: { volume?: number }) => boolean;
} {
  const [an, setAnState] = useState(true);
  const [bereit, setBereit] = useState(false);

  useEffect(() => {
    armHausAudio();
    setAnState(istTonAn());
    const stop = hoereTon((wert) => setAnState(wert));
    const tick = () => setBereit(true);
    window.addEventListener("pointerdown", tick, { once: true, passive: true });
    window.addEventListener("keydown", tick, { once: true });
    return () => {
      stop();
      window.removeEventListener("pointerdown", tick);
      window.removeEventListener("keydown", tick);
    };
  }, []);

  const setAn = useCallback((wert: boolean) => {
    setzeTonAn(wert);
    setAnState(wert);
  }, []);

  const spiele = useCallback(
    (name: HausTon, optionen?: { volume?: number }) => spieleHausTon(name, optionen),
    [],
  );

  return { an, bereit, setAn, spiele };
}
