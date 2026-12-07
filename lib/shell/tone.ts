/**
 * Ein leiser Klick beim Einrasten – WebAudio ohne Paket, ohne Datei.
 * Abschaltbar über „hb-sound"; Standard ist leise an.
 */
export const SOUND_KEY = "hb-sound";
export const SNAP_MS = 36;

export function soundEnabled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(SOUND_KEY) !== "off";
  } catch {
    return false;
  }
}

export function setSoundEnabled(on: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SOUND_KEY, on ? "on" : "off");
  } catch {
    // Privater Modus: dann eben ohne Merken.
  }
}

type AudioCtor = typeof AudioContext;

/** Trockener Klick, kurz und leise; tut nichts, wenn Ton aus ist. */
export function playSnap(enabled = soundEnabled()): void {
  if (!enabled || typeof window === "undefined") return;
  const Ctx =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext;
  if (!Ctx) return;

  try {
    const context = new Ctx();
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();

    oscillator.type = "triangle";
    oscillator.frequency.setValueAtTime(880, now);
    oscillator.frequency.exponentialRampToValueAtTime(520, now + SNAP_MS / 1000);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.05, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + SNAP_MS / 1000);

    oscillator.connect(gain).connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + SNAP_MS / 1000 + 0.01);
    oscillator.onended = () => void context.close();
  } catch {
    // Kein Audio in diesem Browser: der Abend läuft weiter.
  }
}
