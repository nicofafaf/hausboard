"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { PublicFamiliePartyState } from "@/lib/games/engine";
import { baueZugSequenz, zugFrame, type ZugFrame, type ZugSequenz } from "@/lib/familieparty/zug-sequenz";

/**
 * Der eine Takt der Zug-Sequenz für TV-Band und 3D-Brett.
 *
 * Startzeit und Abbruch liegen im Modul, nicht in der Komponente: Band und
 * Brett hängen gleichzeitig am selben Zug und dürfen nicht auseinanderlaufen.
 * Ein Zug läuft einmal je Tab; ein zweiter Montage-Lauf setzt fort.
 */
const gestartet = new Map<string, number>();
const abgebrochen = new Set<string>();

export interface ZugLauf {
  seq: ZugSequenz | null;
  frame: ZugFrame | null;
  ms: number;
  laeuft: boolean;
  /** Klick bricht ab und springt zum Ergebnis. Gilt für Band und Brett. */
  skip: () => void;
}

export function useZugLauf(fp: PublicFamiliePartyState, code: string): ZugLauf {
  const move = fp.lastMove;
  const roll = fp.lastRoll;
  const seq = useMemo(
    () =>
      move && roll && move.playerId === roll.playerId
        ? baueZugSequenz({
            playerId: move.playerId,
            die: roll.die,
            from: move.from,
            path: move.path,
          })
        : null,
    [move, roll],
  );

  const seqKey = seq?.key ?? null;
  const seqRef = useRef(seq);
  seqRef.current = seq;

  const [ms, setMs] = useState(0);
  const [laeuft, setLaeuft] = useState(false);

  useEffect(() => {
    const aktiv = seqRef.current;
    if (!seqKey || !aktiv) {
      setLaeuft(false);
      return;
    }
    const storeKey = `fp-zug:${code}:${seqKey}`;
    let start = gestartet.get(storeKey);
    if (start === undefined) {
      let schonGesehen = false;
      if (!abgebrochen.has(storeKey)) {
        try {
          schonGesehen = window.sessionStorage.getItem(storeKey) === "1";
        } catch {
          // Ohne Speicher zählt nur der Modulstart.
        }
      }
      if (schonGesehen) {
        setLaeuft(false);
        return;
      }
      if (gestartet.size > 60) gestartet.clear();
      start = performance.now();
      gestartet.set(storeKey, start);
    }
    if (abgebrochen.has(storeKey) || performance.now() - start >= aktiv.dauerMs) {
      setLaeuft(false);
      return;
    }
    setLaeuft(true);
    let raf = 0;
    const tick = () => {
      if (abgebrochen.has(storeKey)) {
        setLaeuft(false);
        return;
      }
      const time = performance.now() - start!;
      setMs(time);
      if (time < aktiv.dauerMs) {
        raf = requestAnimationFrame(tick);
      } else {
        try {
          window.sessionStorage.setItem(storeKey, "1");
        } catch {
          // Ohne Speicher läuft die Folge beim nächsten Laden noch einmal.
        }
        setLaeuft(false);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [seqKey, code]);

  const frame = seq && laeuft ? zugFrame(seq, ms) : null;

  return {
    seq,
    frame,
    ms,
    laeuft,
    skip: () => {
      if (seqKey) abgebrochen.add(`fp-zug:${code}:${seqKey}`);
      setLaeuft(false);
    },
  };
}
