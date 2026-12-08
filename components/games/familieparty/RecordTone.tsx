"use client";

import { useEffect } from "react";

/** Ein kurzer eigener Klang für „Neuer Rekord!“, ohne Audiodatei. */
export default function RecordTone({ active }: { active: boolean }) {
  useEffect(() => {
    if (!active || typeof window === "undefined") return;
    const AudioCtor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;
    let context: AudioContext | null = null;
    try {
      context = new AudioCtor();
      const now = context.currentTime;
      [660, 880].forEach((frequency, index) => {
        const oscillator = context!.createOscillator();
        const gain = context!.createGain();
        oscillator.type = "sine";
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0.0001, now + index * 0.12);
        gain.gain.exponentialRampToValueAtTime(0.08, now + index * 0.12 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + index * 0.12 + 0.16);
        oscillator.connect(gain);
        gain.connect(context!.destination);
        oscillator.start(now + index * 0.12);
        oscillator.stop(now + index * 0.12 + 0.18);
      });
    } catch {
      // Browser ohne Audio oder blockierte Wiedergabe: visuell bleibt es sichtbar.
    }
    return () => {
      void context?.close();
    };
  }, [active]);
  return null;
}
