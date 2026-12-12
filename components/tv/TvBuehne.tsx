"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { TvStage } from "@/lib/tv/buehne";
import { armAudio, playTone } from "@/lib/sound/tones";

/** So oft liest der TV den Stand aus der Datenbank. */
const POLL_MS = 100;

/** So oft holt der TV neue Inhalte (Gericht, Aufgaben, Partie). */
const REFRESH_MS = 5 * 60 * 1000;

/**
 * Der TV liest den Zustand alle 250 ms. Jeder Wechsel bekommt einen neuen
 * Schlüssel; die Einblendung dauert 700 ms (siehe buehne.css).
 */
export default function TvBuehne({
  initial,
  views,
  sound = false,
}: {
  initial: TvStage;
  views: Record<TvStage, ReactNode>;
  /** Ton am TV: Vorgabe aus, je Person umstellbar. */
  sound?: boolean;
}) {
  const [stage, setStage] = useState<TvStage>(initial);
  const current = useRef<TvStage>(initial);
  const router = useRouter();

  useEffect(() => {
    armAudio();
  }, []);

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const res = await fetch("/api/tv/buehne", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { stage?: TvStage };
        if (alive && data.stage && data.stage !== current.current) {
          current.current = data.stage;
          setStage(data.stage);
          playTone("tvSwitch", sound);
        }
      } catch {
        // Netz weg: nächster Versuch in 250 ms.
      }
    };
    const id = setInterval(() => void tick(), POLL_MS);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [sound]);

  useEffect(() => {
    const id = setInterval(() => router.refresh(), REFRESH_MS);
    return () => clearInterval(id);
  }, [router]);

  return (
    <main className="tvb" data-stage={stage}>
      <div className="tvb__scene" key={stage}>
        {views[stage]}
      </div>
    </main>
  );
}
