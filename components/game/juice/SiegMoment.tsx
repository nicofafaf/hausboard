"use client";

import Figur from "./Figur";
import Funken from "./Funken";
import type { FigurId, FigurZustand } from "@/lib/game/figuren";

/**
 * Kurzer Sieg-Moment: die Figur steht in `SIEG_FREUDE`, warmer Goldstaub
 * steigt auf, danach ist wieder Ruhe. Kein Text, keine Schleife; bei
 * reduzierter Bewegung bleibt nur die Figur im Endzustand, ohne Funken.
 */
export default function SiegMoment({
  figur,
  aktiv,
  groesse = 96,
  ausloeser = 1,
  zustand = "SIEG_FREUDE",
  className,
}: {
  figur: FigurId;
  aktiv: boolean;
  groesse?: number;
  ausloeser?: number;
  zustand?: FigurZustand;
  className?: string;
}) {
  return (
    <span className={className ? `jsieg ${className}` : "jsieg"} data-sieg-figur={figur} aria-hidden="true">
      <Figur figur={figur} zustand={aktiv ? zustand : "IDLE"} groesse={groesse} />
      {aktiv ? <Funken art="goldstaub" ausloeser={ausloeser} seed={figur.length} /> : null}
    </span>
  );
}
