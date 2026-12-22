/**
 * Klang der Kistenstaffel: eigene Töne je Kiste über die vorhandene
 * Web-Audio-Logik (kein Paket, keine Datei). Der Ton ist sichtbar schaltbar
 * („Ton an“/„Ton aus“) und spielt nur nach einer echten Berührung.
 */
import { CHEST_SOUNDS, isRareStage, type ChestId, type ChestSound } from "./staffel";
import type { StageId } from "../wochenpack/stages";

type AudioCtor = typeof AudioContext;

let shared: AudioContext | null = null;

function audioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (shared) return shared;
  const Ctx =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext;
  if (!Ctx) return null;
  try {
    shared = new Ctx();
    return shared;
  } catch {
    return null;
  }
}

/** Im echten Tipp aufrufen: entsperrt den Ton für den danach laufenden Zug. */
export function unlockKistenTone(): void {
  const context = audioContext();
  if (!context) return;
  if (context.state === "suspended") void context.resume();
}

function playSound(sound: ChestSound, enabled: boolean, pitch = 1): void {
  if (!enabled) return;
  const context = audioContext();
  if (!context) return;
  if (context.state === "suspended") void context.resume();
  try {
    const start = context.currentTime + 0.01;
    for (const note of sound.notes) {
      const at = start + note.at;
      const end = at + note.ms / 1000;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = sound.type;
      oscillator.frequency.setValueAtTime(note.freq * pitch, at);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, sound.gain), at + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(at);
      oscillator.stop(end + 0.02);
    }
  } catch {
    // Kein Audio in diesem Browser: der Zug läuft trotzdem.
  }
}

/** Öffnen oder Stopp: der Klang gehört zur Kiste, nicht zur Stufe. */
export function playChestSound(chestId: ChestId, phase: "open" | "stop", enabled: boolean): void {
  playSound(CHEST_SOUNDS[chestId][phase], enabled);
}

/** Während des Bands: ein tiefer Puls. Seltene Treffer klingen tiefer. */
export function playReelPulse(stage: StageId, enabled: boolean): void {
  const rare = isRareStage(stage);
  playSound(
    {
      type: "sine",
      gain: rare ? 0.05 : 0.035,
      notes: [{ freq: rare ? 110 : 196, at: 0, ms: rare ? 420 : 220 }],
    },
    enabled,
  );
}

/** Kurzes Vibrieren beim Stopp auf dem Handy, wenn das Gerät es unterstützt. */
export function vibrateStop(enabled = true): void {
  if (!enabled || typeof navigator === "undefined") return;
  if (typeof navigator.vibrate !== "function") return;
  try {
    navigator.vibrate(60);
  } catch {
    // Kein Vibrationsmotor: egal.
  }
}
