"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { PublicFamiliePartyState } from "@/lib/games/engine";
import { baueZugSequenz, zugFrame, type ZugFrame, type ZugSequenz } from "@/lib/familieparty/zug-sequenz";
import { zugTaktNoetig, type ZugTaktStand } from "@/lib/familieparty/zug-takt";

/**
 * Der eine Takt der Zug-Sequenz für TV-Band und 3D-Brett.
 *
 * Startzeit und Abbruch liegen im Modul, nicht in der Komponente: Band und
 * Brett hängen gleichzeitig am selben Zug und dürfen nicht auseinanderlaufen.
 * Ein Zug läuft einmal je Tab; ein zweiter Montage-Lauf setzt fort.
 *
 * Die Uhr läuft je Frame, React bekommt aber nur dann ein neues Bild, wenn
 * man den Unterschied sieht (Schritt, Phase, Würfel, Zählwerk). Den vollen
 * Takt ohne React-Umlauf liest `msLive`; so bleiben die Klänge genau.
 */
const gestartet = new Map<string, number>();
const abgebrochen = new Set<string>();

export interface ZugLauf {
  seq: ZugSequenz | null;
  frame: ZugFrame | null;
  ms: number;
  laeuft: boolean;
  /** Uhr des Laufs je Frame, ohne React-Bild. Nur zum Lesen gedacht. */
  msLive: { current: number };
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

  const [stand, setStand] = useState<ZugTaktStand | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  const live = useRef(0);

  useEffect(() => {
    const aktiv = seqRef.current;
    live.current = 0;
    if (!seqKey || !aktiv) {
      setLaeuft(false);
      setStand(null);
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
        setStand(null);
        return;
      }
      if (gestartet.size > 60) gestartet.clear();
      start = performance.now();
      gestartet.set(storeKey, start);
    }
    if (abgebrochen.has(storeKey) || performance.now() - start >= aktiv.dauerMs) {
      setLaeuft(false);
      setStand(null);
      return;
    }
    const beginn = start;
    setLaeuft(true);
    let raf = 0;
    const tick = () => {
      if (abgebrochen.has(storeKey)) {
        setLaeuft(false);
        return;
      }
      const time = performance.now() - beginn;
      live.current = time;
      const next: ZugTaktStand = { seqKey: aktiv.key, frame: zugFrame(aktiv, time), ms: time };
      setStand((prev) => (zugTaktNoetig(prev, next) ? next : prev));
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

  // Ein Stand von einem früheren Zug gilt nicht für diesen Zug.
  const gueltig = laeuft && stand !== null && seq !== null && stand.seqKey === seq.key;
  const frame = gueltig && stand ? stand.frame : null;
  const ms = gueltig && stand ? stand.ms : 0;

  return {
    seq,
    frame,
    ms,
    laeuft,
    msLive: live,
    skip: () => {
      if (seqKey) abgebrochen.add(`fp-zug:${code}:${seqKey}`);
      live.current = seq?.dauerMs ?? 0;
      setLaeuft(false);
      setStand(null);
    },
  };
}
