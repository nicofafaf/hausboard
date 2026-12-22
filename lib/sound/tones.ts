/**
 * Fünf kurze Töne, selbst erzeugt mit Web Audio. Keine Dateien, keine Lizenz.
 * Ein Ton spielt nur, wenn die Person ihn an hat und das Gerät schon einmal
 * berührt wurde – Browser erlauben Audio erst nach einer echten Geste.
 */

export type ToneName = "done" | "sheetOpen" | "sheetClose" | "error" | "tvSwitch";

export interface ToneNote {
  /** Frequenz in Hertz. */
  freq: number;
  /** Start in Sekunden nach dem Anfang des Signals. */
  at: number;
  /** Länge in Millisekunden. */
  ms: number;
}

export interface ToneSpec {
  type: OscillatorType;
  /** Lautstärke, leise. */
  gain: number;
  notes: ToneNote[];
}

export const TONES: Record<ToneName, ToneSpec> = {
  // Erledigt: zwei Töne aufsteigend.
  done: {
    type: "sine",
    gain: 0.05,
    notes: [
      { freq: 660, at: 0, ms: 110 },
      { freq: 880, at: 0.1, ms: 150 },
    ],
  },
  sheetOpen: { type: "sine", gain: 0.04, notes: [{ freq: 520, at: 0, ms: 90 }] },
  sheetClose: { type: "sine", gain: 0.035, notes: [{ freq: 420, at: 0, ms: 90 }] },
  error: {
    type: "triangle",
    gain: 0.04,
    notes: [
      { freq: 300, at: 0, ms: 110 },
      { freq: 240, at: 0.1, ms: 140 },
    ],
  },
  tvSwitch: { type: "sine", gain: 0.03, notes: [{ freq: 740, at: 0, ms: 80 }] },
};

/** Ton an? Ohne eigene Wahl: Handy an, TV aus. */
export function effectiveSound(setting: boolean | null | undefined, role: string): boolean {
  if (typeof setting === "boolean") return setting;
  return role !== "TV";
}

/** Erst nach einer echten Berührung darf Ton spielen. */
export function canPlaySound(input: { enabled: boolean; unlocked: boolean }): boolean {
  return input.enabled && input.unlocked;
}

type AudioCtor = typeof AudioContext;

let unlocked = false;
let context: AudioContext | null = null;

function audioClass(): AudioCtor | null {
  if (typeof window === "undefined") return null;
  return (
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext ??
    null
  );
}

/** Einmal beim ersten Start aufrufen: entsperrt Audio bei der ersten Geste. */
export function armAudio(): void {
  if (typeof window === "undefined" || unlocked) return;
  const unlock = () => {
    unlocked = true;
    try {
      const Ctx = audioClass();
      if (!Ctx) return;
      context ??= new Ctx();
      void context.resume();
    } catch {
      // Kein Audio in diesem Browser: der Rest läuft weiter.
    }
  };
  window.addEventListener("pointerdown", unlock, { once: true, passive: true });
  window.addEventListener("touchstart", unlock, { once: true, passive: true });
  window.addEventListener("keydown", unlock, { once: true });
}

export function isAudioUnlocked(): boolean {
  return unlocked;
}

/**
 * Spielt ein Signal, wenn Ton an ist und das Gerät schon berührt wurde.
 * `volume` ist der Faktor 0 bis 1 (am TV aus der Fernbedienung, 0 = stumm).
 */
export function playTone(name: ToneName, enabled: boolean, volume = 1): void {
  if (!canPlaySound({ enabled, unlocked })) return;
  const factor = Math.min(1, Math.max(0, Number.isFinite(volume) ? volume : 1));
  if (factor <= 0) return;
  const Ctx = audioClass();
  if (!Ctx) return;

  try {
    context ??= new Ctx();
    const spec = TONES[name];
    const start = context.currentTime + 0.01;
    for (const note of spec.notes) {
      const at = start + note.at;
      const end = at + note.ms / 1000;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = spec.type;
      oscillator.frequency.setValueAtTime(note.freq, at);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, spec.gain * factor), at + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(at);
      oscillator.stop(end + 0.01);
    }
  } catch {
    // Ein fehlender Ton hält keine Aktion auf.
  }
}
