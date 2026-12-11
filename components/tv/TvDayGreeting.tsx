"use client";

import { useEffect, useState } from "react";
import { speak, stopSpeaking } from "@/lib/tv/speech";

/**
 * Am Tag selbst: einmal am Tag, morgens oder im Abendfenster. Kein Wiederholen,
 * kein Konfetti – derselbe ruhige Streifen wie die Abendansagen, ohne Knöpfe.
 */
export default function TvDayGreeting({
  text,
  dayKey,
  allowed,
  volume,
}: {
  text: string | null;
  dayKey: string;
  allowed: boolean;
  volume: number;
}) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!text || !allowed) return;
    const key = `hb-tv-day:${dayKey}`;
    try {
      if (window.localStorage.getItem(key)) return;
    } catch {
      // Ohne Speicher gilt die Meldung nur für diese Seite – kein Fehler.
    }
    setVisible(true);
    speak(text, volume);
    const timer = setTimeout(() => {
      setVisible(false);
      // Erst nach dem Zeigen merken: ein zweiter Aufbau (Dev-Modus) zeigt
      // die Meldung sonst gar nicht mehr.
      try {
        window.localStorage.setItem(key, "1");
      } catch {
        // Kein Speicher, kein Fehler.
      }
      stopSpeaking();
    }, 5000);
    return () => {
      clearTimeout(timer);
      stopSpeaking();
    };
  }, [text, allowed, dayKey, volume]);

  if (!visible || !text) return null;

  return (
    <section
      className="tv-announce tv-announce--day"
      aria-live="polite"
      aria-label="Heute"
      data-day-greeting={dayKey}
    >
      <p className="tv-announce__text">{text}</p>
    </section>
  );
}
