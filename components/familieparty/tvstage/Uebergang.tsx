"use client";

/**
 * Runde BF: sichtbare Übergänge am TV.
 *
 * Der Server bleibt die Wahrheit. Diese Bausteine zeigen nur, was schon
 * passiert ist: eine kurze Runden-Zusammenfassung und ein gemeinsamer
 * Minispiel-Start. Jede Folge endet nach spätestens 2 s; bei reduzierter
 * Bewegung erscheint sofort das Ergebnis.
 */

import { useEffect, useRef, useState } from "react";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";
import type { PublicFamiliePartyState } from "@/lib/games/engine";

type Messung = { name: string; start: number; end: number };

function messen(name: string, start: number, end: number) {
  const g = globalThis as unknown as { __bf?: Messung[] };
  g.__bf = g.__bf ?? [];
  g.__bf.push({ name, start, end });
}

function ruhig(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Kurze Zusammenfassung am Rundenwechsel: wer vorn liegt, was sich änderte. */
export function RundenUebergang({ fp }: { fp: PublicFamiliePartyState }) {
  const s = sFuer(useSprache());
  const [stand, setStand] = useState<{ runde: number; leader: string } | null>(null);
  const letzte = useRef(fp.round);

  // Nur auf den Rundensprung hören. Andere Neuzeichnungen ändern nichts.
  useEffect(() => {
    if (fp.round <= letzte.current) return;
    const alt = letzte.current;
    letzte.current = fp.round;
    if (ruhig()) return;
    const start = performance.now();
    setStand({ runde: alt, leader: fp.leaderNames?.[0] ?? s("Niemand") });
    const timer = window.setTimeout(() => {
      setStand(null);
      messen("runde", start, performance.now());
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [fp.round, fp.leaderNames]);

  if (!stand) return null;
  return (
    <div className="fp-uebergang fp-uebergang--runde" role="status" aria-live="polite">
      <p className="fp-uebergang__kicker">{s("Runde {n} vorbei", { n: stand.runde })}</p>
      <p className="fp-uebergang__leader">{s("Vorn: {name}", { name: stand.leader })}</p>
      <p className="fp-uebergang__change">{s("Die nächste Runde beginnt.")}</p>
    </div>
  );
}

/** Gemeinsamer Start für jedes Minispiel: Titel, wer spielt, Countdown. */
export function MinispielStart({
  titel,
  spieler,
  zahl,
  kategorie,
  aktiv,
}: {
  titel: string;
  spieler: string[];
  zahl: number;
  kategorie?: string;
  aktiv: boolean;
}) {
  const s = sFuer(useSprache());
  const start = useRef(0);
  const [sichtbar, setSichtbar] = useState(aktiv);
  useEffect(() => {
    if (!aktiv) { setSichtbar(false); return; }
    start.current = performance.now();
    setSichtbar(true);
    // Höchstens 2,2 s: danach steht die Bühne, der Countdown läuft am TV weiter.
    const timer = window.setTimeout(() => {
      setSichtbar(false);
      if (start.current) messen("minispiel-start", start.current, performance.now());
      start.current = 0;
    }, 2200);
    return () => {
      window.clearTimeout(timer);
      if (start.current) {
        messen("minispiel-start", start.current, performance.now());
        start.current = 0;
      }
    };
  }, [aktiv]);

  if (!aktiv || !sichtbar) return null;
  return (
    <div className="fp-uebergang fp-uebergang--start" role="status" aria-live="assertive">
      <p className="fp-uebergang__kicker">{kategorie ? s("Minispiel · {m}", { m: s(kategorie) }) : s("Minispiel")}</p>
      <p className="fp-uebergang__titel">{s(titel)}</p>
      <p className="fp-uebergang__spieler">{spieler.join(" · ")}</p>
      <p className="fp-uebergang__change">{s("Am Handy steuern. Der Countdown startet.")}</p>
      <p className="fp-uebergang__zahl" key={zahl}>
        {zahl}
      </p>
    </div>
  );
}
