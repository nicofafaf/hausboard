/**
 * W6 P6: Ruhiger Ton-Satz für Erledigt, Fehler, Runde und Sieg.
 *
 * Vier kurze, leise Klänge aus Sinus und Dreieck (Gain ≤ 0,06, Dauer ≤ 600 ms).
 * Kein Autoplay: `spieleRuhigenTon` spielt nur, wenn der Aufruf aus einer
 * echten Geste kommt (`geste: true`) und der Geräte-Schalter „Klang“ an ist.
 * Der Schalter liegt in localStorage `hausboard.klang.v1` (Standard an);
 * ohne Geste bleibt Audio stumm.
 */

export type RuhigerTonArt = "erledigt" | "fehler" | "runde" | "sieg";

export interface RuhigeNote {
  freq: number;
  at: number;
  ms: number;
}

export interface RuhigerTonSpec {
  label: string;
  welle: OscillatorType;
  gain: number;
  noten: RuhigeNote[];
}

export const RUHIGE_TOENE: Record<RuhigerTonArt, RuhigerTonSpec> = {
  erledigt: {
    label: "Erledigt",
    welle: "sine",
    gain: 0.045,
    noten: [
      { freq: 523, at: 0, ms: 110 },
      { freq: 659, at: 0.1, ms: 130 },
    ],
  },
  fehler: {
    label: "Fehler",
    welle: "triangle",
    gain: 0.04,
    noten: [
      { freq: 233, at: 0, ms: 150 },
      { freq: 196, at: 0.15, ms: 170 },
    ],
  },
  runde: {
    label: "Runde",
    welle: "triangle",
    gain: 0.045,
    noten: [
      { freq: 330, at: 0, ms: 100 },
      { freq: 440, at: 0.1, ms: 120 },
      { freq: 554, at: 0.22, ms: 150 },
    ],
  },
  sieg: {
    label: "Sieg",
    welle: "sine",
    gain: 0.05,
    noten: [
      { freq: 523, at: 0, ms: 110 },
      { freq: 659, at: 0.1, ms: 120 },
      { freq: 784, at: 0.21, ms: 150 },
      { freq: 1047, at: 0.34, ms: 150 },
    ],
  },
};

export const RUHIGE_TON_ARTEN = Object.keys(RUHIGE_TOENE) as RuhigerTonArt[];
export const KLANG_SCHLUESSEL = "hausboard.klang.v1";
export const HAPTIK_SCHLUESSEL = "hausboard.haptik.v1";
export const GESTE_FENSTER_MS = 1500;
export const MAX_GAIN = 0.06;
export const MAX_DAUER_MS = 600;

export type KlangPref = "an" | "aus";

export function leseKlangPref(): KlangPref {
  try {
    if (typeof localStorage === "undefined") return "an";
    return localStorage.getItem(KLANG_SCHLUESSEL) === "aus" ? "aus" : "an";
  } catch {
    return "an";
  }
}

export function schreibeKlangPref(pref: KlangPref): void {
  try {
    localStorage.setItem(KLANG_SCHLUESSEL, pref === "aus" ? "aus" : "an");
  } catch {
    // Ohne Speicher gilt die Wahl für diese Sitzung.
  }
}

export function notenFuer(art: RuhigerTonArt): readonly RuhigeNote[] {
  return RUHIGE_TOENE[art].noten;
}

export function tonDauerMs(art: RuhigerTonArt): number {
  return Math.max(
    0,
    ...RUHIGE_TOENE[art].noten.map((note) => Math.round(note.at * 1000) + note.ms),
  );
}

/** Eine Geste zählt nur kurz: kein Ton aus einem Timer oder beim Laden. */
export function gesteAktuell(letzteGesteMs: number | null, jetztMs: number): boolean {
  if (letzteGesteMs === null || !Number.isFinite(letzteGesteMs)) return false;
  const abstand = jetztMs - letzteGesteMs;
  return abstand >= 0 && abstand <= GESTE_FENSTER_MS;
}

/** Darf jetzt ein Ton klingen? Nur mit echter Geste und eingeschaltetem Klang. */
export function darfTonSpielen(input: {
  geste: boolean;
  pref?: KlangPref;
  letzteGesteMs?: number | null;
  jetztMs?: number;
}): boolean {
  const pref = input.pref ?? leseKlangPref();
  if (pref !== "an") return false;
  if (!input.geste) return false;
  if (input.letzteGesteMs !== undefined) {
    return gesteAktuell(input.letzteGesteMs ?? null, input.jetztMs ?? Date.now());
  }
  return true;
}

let kontext: AudioContext | null = null;

function holeKontext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    kontext ??= new Ctor();
    if (kontext.state === "suspended") void kontext.resume();
    return kontext;
  } catch {
    return null;
  }
}

/**
 * Spielt einen ruhigen Ton. Gibt false zurück, wenn der Schalter aus ist,
 * keine Geste vorliegt oder der Browser kein Audio erlaubt.
 */
export function spieleRuhigenTon(
  art: RuhigerTonArt,
  optionen: { geste?: boolean; pref?: KlangPref; volume?: number } = {},
): boolean {
  if (typeof window === "undefined") return false;
  if (!RUHIGE_TOENE[art]) return false;
  if (!darfTonSpielen({ geste: optionen.geste === true, pref: optionen.pref })) return false;
  const spec = RUHIGE_TOENE[art];
  const ctx = holeKontext();
  if (!ctx) return false;
  const faktor = Math.min(1, Math.max(0, Number.isFinite(optionen.volume ?? 1) ? (optionen.volume ?? 1) : 1));
  const start = ctx.currentTime + 0.01;
  try {
    for (const note of spec.noten) {
      const at = start + note.at;
      const ende = at + note.ms / 1000;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = spec.welle;
      osc.frequency.setValueAtTime(note.freq, at);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.linearRampToValueAtTime(Math.max(0.0001, spec.gain * faktor), at + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, ende);
      osc.connect(gain).connect(ctx.destination);
      osc.start(at);
      osc.stop(ende + 0.02);
    }
    return true;
  } catch {
    return false;
  }
}
