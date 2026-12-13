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
 * Ohne Eingabe vom Handy läuft die Bühne von selbst weiter: erst nach einer
 * Minute Ruhe, dann alle 20 Sekunden ein anderes wichtiges Bild.
 */
const ROTATE_IDLE_MS = 60 * 1000;
const ROTATE_MS = 20 * 1000;
const ROTATION: TvStage[] = ["heute", "essen", "haushalt", "spiele"];

/**
 * Der TV liest den Zustand alle 250 ms. Jeder Wechsel bekommt einen neuen
 * Schlüssel; die Einblendung dauert 700 ms (siehe buehne.css).
 */
export default function TvBuehne({
  initial,
  initialAt = 0,
  views,
  sound = false,
}: {
  initial: TvStage;
  initialAt?: number;
  views: Record<TvStage, ReactNode>;
  /** Ton am TV: Vorgabe aus, je Person umstellbar. */
  sound?: boolean;
}) {
  const [stage, setStage] = useState<TvStage>(initial);
  const current = useRef<TvStage>(initial);
  const lastInput = useRef<number>(Date.now());
  const lastStamp = useRef<number>(initialAt);
  const router = useRouter();

  useEffect(() => {
    armAudio();
  }, []);

  // „Übersicht“ ist eine eigene Seite: die Bühne gibt den Bildschirm ab.
  useEffect(() => {
    if (stage === "uebersicht") router.push("/tv/uebersicht");
  }, [stage, router]);

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const res = await fetch("/api/tv/buehne", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { stage?: TvStage; updatedAt?: number };
        if (!alive) return;
        // Jede Eingabe vom Handy bringt einen neuen Zeitstempel: übernehmen
        // und die Ruhezeit neu starten.
        if (typeof data.updatedAt === "number" && data.updatedAt !== lastStamp.current) {
          lastStamp.current = data.updatedAt;
          lastInput.current = Date.now();
          if (data.stage && data.stage !== current.current) {
            current.current = data.stage;
            setStage(data.stage);
            playTone("tvSwitch", sound);
          }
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

  // Ruhezeit: läuft die Bühne von selbst weiter, zeigt sie die wichtigen Bilder.
  useEffect(() => {
    const reduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let zuletzt = Date.now();
    const id = window.setInterval(() => {
      const jetzt = Date.now();
      if (jetzt - lastInput.current < ROTATE_IDLE_MS) return;
      if (jetzt - zuletzt < ROTATE_MS) return;
      zuletzt = jetzt;
      const index = ROTATION.indexOf(current.current);
      const weiter = ROTATION[(index + 1) % ROTATION.length] ?? "heute";
      if (weiter === current.current) return;
      current.current = weiter;
      setStage(weiter);
      if (!reduced) playTone("tvSwitch", sound);
    }, 1000);
    return () => window.clearInterval(id);
  }, [sound]);

  return (
    <main className="tvb" data-stage={stage}>
      <div className="tvb__scene" key={stage}>
        {views[stage]}
      </div>
    </main>
  );
}
