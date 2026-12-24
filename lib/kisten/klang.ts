/**
 * Klang der Kistenstaffel aus dem HausBoard-Klang-Satz (Runde 47).
 * Kein eigenes Audio mehr: Kiste öffnen/stoppen klingt über lib/audio,
 * der Schalter „Töne“ und die 120-ms-Sperre gelten damit auch hier.
 */
import type { ChestId, ChestSound } from "./staffel";
import type { StageId } from "../wochenpack/stages";
import { armHausAudio, istAudioBereit, spieleHausTon } from "../audio/toene";

export function unlockKistenTone(): void {
  armHausAudio();
}

export function playChestSound(_chestId: ChestId, phase: "open" | "stop", enabled: boolean): void {
  if (!enabled || !istAudioBereit()) {
    armHausAudio();
    return;
  }
  if (phase === "open") spieleHausTon("kiste");
  else spieleHausTon("ticken", { volume: 0.8 });
}

export function playReelPulse(stage: StageId, enabled: boolean): void {
  if (!enabled) return;
  spieleHausTon("ticken", { volume: stage === "gold" ? 0.9 : 0.6 });
}

export function vibrateStop(enabled = true): void {
  if (!enabled || typeof navigator === "undefined") return;
  if (typeof navigator.vibrate !== "function") return;
  try {
    navigator.vibrate(60);
  } catch {
    // Kein Vibrationsmotor: egal.
  }
}

/** Alte Signatur bleibt für Aufrufer, die nur die Kiste kennen. */
export type { ChestSound };
