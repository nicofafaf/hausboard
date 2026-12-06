"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Würfelgefühl: maximal 700 ms huschen Zahlen durch, dann landet die Zahl mit
 * einem kleinen Aufsetzer. `onRollStart`/`onRollEnd` sind die vorbereiteten
 * Ton-Haken – es gibt noch keine Sounddateien. Bei reduzierter Bewegung steht
 * sofort die Endzahl.
 */
export interface DiceRollOptions {
  onRollStart?: () => void;
  onRollEnd?: () => void;
  reduced?: boolean;
}

export function useDiceRoll(
  key: string | null,
  finalValue: number | null,
  options: DiceRollOptions = {},
): { value: number | null; rolling: boolean; landed: boolean } {
  const [value, setValue] = useState<number | null>(finalValue);
  const [rolling, setRolling] = useState(false);
  const [landed, setLanded] = useState(false);
  const seen = useRef<string | null>(null);
  const hooks = useRef(options);
  hooks.current = options;

  useEffect(() => {
    if (key === null || finalValue === null) {
      setValue(finalValue);
      return;
    }
    if (seen.current === key) {
      setValue(finalValue);
      return;
    }
    seen.current = key;

    if (options.reduced) {
      setValue(finalValue);
      hooks.current.onRollStart?.();
      hooks.current.onRollEnd?.();
      return;
    }

    setRolling(true);
    setLanded(false);
    hooks.current.onRollStart?.();
    const spin = window.setInterval(() => {
      setValue(1 + Math.floor(Math.random() * 6));
    }, 70);

    const land = window.setTimeout(() => {
      window.clearInterval(spin);
      setValue(finalValue);
      setRolling(false);
      setLanded(true);
      hooks.current.onRollEnd?.();
      window.setTimeout(() => setLanded(false), 260);
    }, 700);

    return () => {
      window.clearInterval(spin);
      window.clearTimeout(land);
    };
  }, [key, finalValue, options.reduced]);

  return { value, rolling, landed };
}
