"use client";

import { spieleHausTon } from "@/lib/audio/toene";

/** Kurzer Messingklang für das Brett aus dem gemeinsamen Klang-Satz. */
export function playBrassSound(): void {
  spieleHausTon("punkte");
}
