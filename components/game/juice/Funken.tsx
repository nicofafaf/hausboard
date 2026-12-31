"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { JUICE, reduzierteBewegung } from "@/lib/game/juice";

export type FunkenArt = "funken" | "goldstaub" | "staub";

interface Teilchen {
  id: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  delay: number;
  dauer: number;
  dreh: number;
  groesse: number;
}

function zufall(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function erzeuge(art: FunkenArt, anzahl: number, seed: number): Teilchen[] {
  const r = zufall(seed);
  const liste: Teilchen[] = [];
  for (let i = 0; i < anzahl; i += 1) {
    if (art === "funken") {
      const winkel = (Math.PI * 2 * (i + r())) / anzahl;
      const laenge = JUICE.funken.minLaenge + r() * (JUICE.funken.maxLaenge - JUICE.funken.minLaenge);
      liste.push({
        id: i,
        x: 50 + (r() - 0.5) * 10,
        y: 52 + (r() - 0.5) * 10,
        dx: Math.cos(winkel) * laenge,
        dy: Math.sin(winkel) * laenge * 0.8 - 6,
        delay: Math.round(r() * 80),
        dauer: JUICE.funken.dauer - Math.round(r() * 160),
        dreh: Math.round(r() * 180),
        groesse: 3 + Math.round(r() * 2),
      });
    } else if (art === "goldstaub") {
      liste.push({
        id: i,
        x: 12 + r() * 76,
        y: 64 + r() * 26,
        dx: (r() - 0.5) * 28,
        dy: -(32 + r() * 32),
        delay: Math.round(r() * 220),
        dauer: JUICE.goldstaub.dauer - Math.round(r() * 220),
        dreh: Math.round(r() * 360),
        groesse: 4 + Math.round(r() * 4),
      });
    } else {
      liste.push({
        id: i,
        x: 50 + (r() - 0.5) * 16,
        y: 94,
        dx: (r() - 0.5) * 36,
        dy: -(4 + r() * 10),
        delay: Math.round(r() * 40),
        dauer: JUICE.staub.dauer - Math.round(r() * 60),
        dreh: 0,
        groesse: 3 + Math.round(r() * 3),
      });
    }
  }
  return liste;
}

/**
 * Einmalige Partikel (höchstens 24 Teilchen, kein Dauerlauf, kein Canvas):
 * Messing-Funken beim Einrasten, warmer Goldstaub beim Sieg, feiner Staub
 * beim Landen. Startet erst mit `ausloeser > 0` und räumt sich selbst auf.
 * Bei prefers-reduced-motion bleibt die Fläche leer.
 */
export default function Funken({
  art = "funken",
  ausloeser = 0,
  anzahl,
  seed = 7,
  className,
}: {
  art?: FunkenArt;
  ausloeser?: number;
  anzahl?: number;
  seed?: number;
  className?: string;
}) {
  const [teilchen, setTeilchen] = useState<Teilchen[]>([]);
  const [runde, setRunde] = useState(0);

  useEffect(() => {
    if (!ausloeser) return;
    if (reduzierteBewegung()) {
      setTeilchen([]);
      return;
    }
    const max =
      art === "funken" ? JUICE.funken.maxStriche : art === "goldstaub" ? JUICE.goldstaub.max : JUICE.staub.max;
    const min = art === "funken" ? JUICE.funken.minStriche : 6;
    const n = Math.max(min, Math.min(anzahl ?? max, max));
    const dauer = art === "funken" ? JUICE.funken.dauer : art === "goldstaub" ? JUICE.goldstaub.dauer : JUICE.staub.dauer;
    setTeilchen(erzeuge(art, n, seed + ausloeser * 31));
    setRunde((r) => r + 1);
    const timer = window.setTimeout(() => setTeilchen([]), dauer + 200);
    return () => window.clearTimeout(timer);
  }, [ausloeser, art, anzahl, seed]);

  if (teilchen.length === 0) return null;

  return (
    <span
      className={className ? `jfunken jfunken--${art} ${className}` : `jfunken jfunken--${art}`}
      data-funken={art}
      data-funken-anzahl={teilchen.length}
      aria-hidden="true"
    >
      {teilchen.map((t) => (
        <span
          key={`${runde}-${t.id}`}
          className="jfunken__t"
          style={
            {
              "--fx": `${t.x}%`,
              "--fy": `${t.y}%`,
              "--fdx": `${t.dx.toFixed(1)}px`,
              "--fdy": `${t.dy.toFixed(1)}px`,
              "--fdelay": `${t.delay}ms`,
              "--fdauer": `${t.dauer}ms`,
              "--frot": `${t.dreh}deg`,
              "--fgroesse": `${t.groesse}px`,
            } as CSSProperties
          }
        />
      ))}
    </span>
  );
}
