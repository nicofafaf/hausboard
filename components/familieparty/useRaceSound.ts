"use client";

import { useEffect, useRef } from "react";

type RaceTone = "countdown" | "checkpoint" | "finish";

function playTone(kind: RaceTone): void {
  if (typeof window === "undefined") return;
  const AudioContextClass =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return;
  try {
    const context = new AudioContextClass();
    const now = context.currentTime;
    const frequencies = kind === "countdown" ? [440] : kind === "checkpoint" ? [760] : [660, 880, 1320];
    frequencies.forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = kind === "finish" ? "triangle" : "sine";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0, now + index * 0.08);
      gain.gain.linearRampToValueAtTime(0.06, now + index * 0.08 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + index * 0.08 + 0.16);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(now + index * 0.08);
      oscillator.stop(now + index * 0.08 + 0.18);
    });
    window.setTimeout(() => void context.close(), 900);
  } catch {
    // Ton ist nie Voraussetzung; stumme Geräte spielen weiter.
  }
}

export function useRaceSound(input: {
  countdown: number | null;
  checkpoint: number;
  finished: boolean;
}): void {
  const lastCountdown = useRef<number | null>(null);
  const lastCheckpoint = useRef(0);
  const lastFinished = useRef(false);

  useEffect(() => {
    if (input.countdown === null) return;
    if (input.countdown > 0 && input.countdown !== lastCountdown.current) {
      lastCountdown.current = input.countdown;
      playTone("countdown");
    }
  }, [input.countdown]);

  useEffect(() => {
    if (input.checkpoint > lastCheckpoint.current) {
      lastCheckpoint.current = input.checkpoint;
      playTone("checkpoint");
    }
  }, [input.checkpoint]);

  useEffect(() => {
    if (input.finished && !lastFinished.current) {
      lastFinished.current = true;
      playTone("finish");
    }
  }, [input.finished]);
}
