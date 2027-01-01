/**
 * Ruhige Sieger-Fanfare der FamilieParty (W4.11): vier weiche Töne in
 * Dreiecksform, leise (Gain ≤ 0,04), ohne Dateien und ohne Fremdquelle.
 * Sie folgt demselben Tontschalter wie der HausBoard-Klangsatz
 * (`hb:audio:an`, Standard an) und bleibt still, wenn Töne aus sind.
 */
const STORAGE_KEY = "hb:audio:an";

export const SIEG_FANFARE_NOTEN: readonly { freq: number; at: number; ms: number }[] = [
  { freq: 392, at: 0, ms: 220 },
  { freq: 523, at: 0.18, ms: 240 },
  { freq: 659, at: 0.38, ms: 260 },
  { freq: 784, at: 0.62, ms: 420 },
];

export const SIEG_FANFARE_GAIN = 0.038;

type AudioCtor = typeof AudioContext;

function audioClass(): AudioCtor | null {
  if (typeof window === "undefined") return null;
  return (
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext ??
    null
  );
}

function tonAn(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== "aus";
  } catch {
    // Privater Modus: Standard an.
    return true;
  }
}

/** Spielt die Fanfare einmal. Gibt false zurück, wenn Töne aus sind. */
export function spieleSiegFanfare(): boolean {
  if (!tonAn()) return false;
  const Ctx = audioClass();
  if (!Ctx) return false;
  try {
    const ctx = new Ctx();
    if (ctx.state === "suspended") void ctx.resume();
    const start = ctx.currentTime + 0.02;
    for (const note of SIEG_FANFARE_NOTEN) {
      const at = start + note.at;
      const end = at + note.ms / 1000;
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = "triangle";
      oscillator.frequency.setValueAtTime(note.freq, at);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(SIEG_FANFARE_GAIN, at + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start(at);
      oscillator.stop(end + 0.03);
    }
    const dauer = (SIEG_FANFARE_NOTEN[SIEG_FANFARE_NOTEN.length - 1].at + 1.3) * 1000;
    window.setTimeout(() => void ctx.close().catch(() => undefined), dauer);
    return true;
  } catch {
    return false;
  }
}
