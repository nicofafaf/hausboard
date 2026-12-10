"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { PublicFamiliePartyState } from "@/lib/games/engine";
import { baueZugSequenz, zugFrame, type ZugFrame, type ZugSequenz } from "@/lib/familieparty/zug-sequenz";
import { zugTaktNoetig, type ZugTaktStand } from "@/lib/familieparty/zug-takt";

/**
 * Der eine Takt der Zug-Sequenz für TV-Band und 3D-Brett.
 *
 * Start und Dauer kommen vom Server (`turnStartedAt`, `turnEndsAt`). Der
 * Client startet keine Phase selbst und verlängert sie nicht; ist die
 * Serverfrist vorbei, zeigt er kein Bild mehr. Ein zweiter Montage-Lauf
 * setzt an derselben Serverzeit fort.
 *
 * Die Uhr läuft je Frame, React bekommt aber nur dann ein neues Bild, wenn
 * man den Unterschied sieht (Schritt, Phase, Würfel, Zählwerk). Den vollen
 * Takt ohne React-Umlauf liest `msLive`; so bleiben die Klänge genau.
 */
const gestartet = new Map<string, number>();

export interface ZugLauf {
  seq: ZugSequenz | null;
  frame: ZugFrame | null;
  ms: number;
  laeuft: boolean;
  /** Uhr des Laufs je Frame, ohne React-Bild. Nur zum Lesen gedacht. */
  msLive: { current: number };
}

export function useZugLauf(fp: PublicFamiliePartyState, code: string): ZugLauf {
  const move = fp.lastMove;
  const roll = fp.lastRoll;
  const seq = useMemo(
    () =>
      move && roll && move.playerId === roll.playerId
        ? baueZugSequenz(
            {
              playerId: move.playerId,
              die: roll.die,
              from: move.from,
              path: move.path,
            },
            fp.tempo,
          )
        : null,
    [move, roll, fp.tempo],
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
    // Nur für Screenshots in der Entwicklung: ein festes Bild der echten
    // Sequenz. Produktion und Server-Takt bleiben unberührt.
    if (process.env.NODE_ENV !== "production" && typeof window !== "undefined") {
      const roh = new URLSearchParams(window.location.search).get("takt");
      const fest = roh === null ? Number.NaN : Number(roh);
      if (Number.isFinite(fest) && fest >= 0) {
        const time = Math.min(fest, aktiv.dauerMs - 1);
        live.current = time;
        setLaeuft(true);
        setStand({ seqKey: aktiv.key, frame: zugFrame(aktiv, time), ms: time });
        return;
      }
    }
    // Der Server bestimmt Start und Ende. Alte Räume ohne Takt fallen auf
    // die reine Sequenzdauer zurück.
    const serverDauer =
      fp.turnEndsAt > 0 ? Math.max(0, fp.turnEndsAt - fp.turnStartedAt) : aktiv.dauerMs;
    const vergangen = fp.turnStartedAt > 0 ? Math.max(0, Date.now() - fp.turnStartedAt) : 0;
    if (vergangen >= serverDauer) {
      setLaeuft(false);
      setStand(null);
      return;
    }
    const storeKey = `fp-zug:${code}:${seqKey}`;
    let start = gestartet.get(storeKey);
    if (start === undefined) {
      let schonGesehen = false;
      try {
        schonGesehen = window.sessionStorage.getItem(storeKey) === "1";
      } catch {
        // Ohne Speicher zählt nur der Modulstart.
      }
      if (schonGesehen) {
        setLaeuft(false);
        setStand(null);
        return;
      }
      if (gestartet.size > 60) gestartet.clear();
      start = performance.now() - vergangen;
      gestartet.set(storeKey, start);
    }
    if (performance.now() - start >= serverDauer) {
      setLaeuft(false);
      setStand(null);
      return;
    }
    const beginn = start;
    setLaeuft(true);
    let raf = 0;
    const tick = () => {
      const time = performance.now() - beginn;
      live.current = time;
      const next: ZugTaktStand = { seqKey: aktiv.key, frame: zugFrame(aktiv, time), ms: time };
      setStand((prev) => (zugTaktNoetig(prev, next) ? next : prev));
      if (time < serverDauer) {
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
  }, [seqKey, code, fp.turnStartedAt, fp.turnEndsAt]);

  // Ein Stand von einem früheren Zug gilt nicht für diesen Zug.
  const gueltig = laeuft && stand !== null && seq !== null && stand.seqKey === seq.key;
  const frame = gueltig && stand ? stand.frame : null;
  const ms = gueltig && stand ? stand.ms : 0;

  return { seq, frame, ms, laeuft, msLive: live };
}
