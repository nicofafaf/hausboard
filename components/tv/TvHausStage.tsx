"use client";

import { useEffect, useState } from "react";
import TvHouse from "@/components/tv/TvHouse";
import type { TvHouse as TvHouseView } from "@/lib/haushalt/tvHouse";
import { TV_EMPTY } from "@/lib/tv/welleF";
import TvClock from "@/components/tv/TvClock";
import { Icon } from "@/components/ui/hb";

/** So lange steht eine Etage am TV, dann kommt die nächste. */
const FLOOR_MS = 15_000;

/**
 * Haus mit Etagen am TV: derselbe Grundriss wie in /tv, eine Etage groß.
 * Alle 15 Sekunden rückt die Etage ruhig weiter; die Fernbedienung öffnet
 * den Bereich sofort.
 */
export default function TvHausStage({ house }: { house: TvHouseView }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (house.floors.length < 2) return;
    const id = window.setInterval(
      () => setIndex((value) => (value + 1) % house.floors.length),
      FLOOR_MS,
    );
    return () => window.clearInterval(id);
  }, [house.floors.length]);

  const safeIndex = index % Math.max(1, house.floors.length);
  const floor = house.floors[safeIndex] ?? house.floors[0];
  if (!floor) {
    return (
      <section className="tvb__view">
        <div className="tvf-stagehead">
          <p className="tvb__kicker"><Icon name="home" size={26} variant="filled" /> Haus</p>
          <TvClock />
        </div>
        <div className="tvb__main">
          <h1 className="tvb__title"><Icon name="home" size={44} variant="filled" /> Keine Räume</h1>
        </div>
        <p className="tvb__hint">{TV_EMPTY.haus}</p>
      </section>
    );
  }

  return (
    <section className="tvb__view tvhaus" aria-label={`Haus, ${floor.label}`}>
      <div className="tvf-stagehead">
        <p className="tvb__kicker"><Icon name="home" size={26} variant="filled" /> Haus · {floor.label}</p>
        <TvClock />
      </div>
      <div className="tvb__main tvhaus__main">
        <TvHouse floor={floor} active />
      </div>
      <p className="tvb__hint">
        Etage {safeIndex + 1} von {house.floors.length} · {floor.openCount} offen
      </p>
    </section>
  );
}
