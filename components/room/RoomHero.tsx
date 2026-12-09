"use client";

import { useEffect, useRef, useState } from "react";
import type { Archetype } from "@/lib/haushalt/house";

type Status = "loading" | "ready" | "fallback";

/** 3D-Hero einer Raumseite. Lädt three.js erst im Browser, mit statischem Fallback. */
export default function RoomHero({
  archetype,
  name,
  floor,
  archetypeLabel,
}: {
  archetype: Archetype;
  name: string;
  floor: string;
  archetypeLabel: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<Status>("loading");

  useEffect(() => {
    const node = host.current;
    if (!node) return;

    let dispose: (() => void) | null = null;
    let cancelled = false;

    // Ohne WebGL gar nicht erst laden – dann bleibt die ruhige Fläche stehen.
    const probe = document.createElement("canvas");
    const context = probe.getContext("webgl2") ?? probe.getContext("webgl");
    if (!context) {
      setStatus("fallback");
      return;
    }

    import("./roomScene")
      .then(({ mountRoomScene }) => {
        if (cancelled) return;
        dispose = mountRoomScene(node, archetype);
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("fallback");
      });

    return () => {
      cancelled = true;
      dispose?.();
    };
  }, [archetype]);

  return (
    <section className={`room-hero room-hero--${archetype}`} aria-label={`3D-Ansicht: ${name}`}>
      <div ref={host} className="room-hero__canvas" aria-hidden />
      <div className="room-hero__veil" aria-hidden />
      <div className="room-hero__overlay">
        <p className="room-hero__eyebrow">
          {floor} · {archetypeLabel}
        </p>
        <h2 className="room-hero__title">{name}</h2>
      </div>
      <p className="room-hero__status" role="status">
        {status === "loading"
          ? "3D-Ansicht wird geladen"
          : status === "fallback"
            ? "3D-Ansicht nicht verfügbar – Werte stehen unten"
            : "Ziehen zum Drehen"}
      </p>
    </section>
  );
}
