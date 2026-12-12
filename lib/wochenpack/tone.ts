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

/**
 * Öffnet den Audio-Kontext im echten Klick. Der Zug läuft danach mit
 * Verzögerung; ein erst dort erzeugter Kontext wäre auf vielen Handys stumm.
 */
export function unlockStageTone(): void {
  const context = audioContext();
  if (!context) return;
  if (context.state === "suspended") void context.resume();
}

/** Spielt den Stufenton nur, wenn der Schalter in den Einstellungen an ist. */
export function playStageTone(stage: StageId, enabled: boolean): void {
  if (!enabled) return;
  const context = audioContext();
  if (!context) return;
  if (context.state === "suspended") void context.resume();

  const tone = STAGE_TONES[stage];
  try {
    const now = context.currentTime;
    const duration = tone.durationMs / 1000;
    const oscillator = context.createOscillator();
    const gain = context.createGain();

    oscillator.type = tone.type;
    oscillator.frequency.setValueAtTime(tone.frequency, now);
    if (stage === "gold") {
      oscillator.frequency.exponentialRampToValueAtTime(tone.frequency * 1.5, now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.055, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    oscillator.connect(gain).connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.01);
  } catch {
    // Kein Audio in diesem Browser: der Zug läuft trotzdem.
  }
}
