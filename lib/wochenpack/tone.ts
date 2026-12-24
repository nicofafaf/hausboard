import type { StageId } from "./stages";

/**
 * Kurzer Ton je Stufe. Die Frequenz steigt mit der Stufe, die Dauer bleibt
 * unter 200 ms. Es wird kein Paket und keine Datei geladen.
 */
export const STAGE_TONES: Record<
  StageId,
  { frequency: number; durationMs: number; type: OscillatorType }
> = {
  alltag: { frequency: 392, durationMs: 90, type: "triangle" },
  beliebt: { frequency: 440, durationMs: 100, type: "triangle" },
  besonders: { frequency: 523.25, durationMs: 120, type: "sine" },
  festessen: { frequency: 659.25, durationMs: 150, type: "sine" },
  gold: { frequency: 783.99, durationMs: 190, type: "sine" },
};

import { armHausAudio, spieleHausTon } from "../audio/toene";

export function unlockStageTone(): void {
  armHausAudio();
}

/** Pack aufgedeckt: ein eigener Ton aus dem HausBoard-Klang-Satz. */
export function playStageTone(stage: StageId, enabled: boolean): void {
  if (!enabled) return;
  spieleHausTon("aufdecken", { volume: stage === "gold" ? 1 : 0.8 });
}
