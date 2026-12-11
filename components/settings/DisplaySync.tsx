"use client";

import { useEffect } from "react";
import { SOUND_KEY } from "@/lib/shell/tone";

/** Hält die Gerätewahl für Ton mit der gespeicherten Einstellung zusammen. */
export default function DisplaySync({
  sound,
  reduceMotion,
}: {
  sound: boolean;
  reduceMotion: boolean;
}) {
  useEffect(() => {
    try {
      window.localStorage.setItem(SOUND_KEY, sound ? "on" : "off");
    } catch {
      // Privater Modus: die Einstellung bleibt trotzdem auf dem Server.
    }
    document.documentElement.dataset.motion = reduceMotion ? "reduce" : "on";
  }, [sound, reduceMotion]);

  return null;
}
