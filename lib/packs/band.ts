/**
 * Das Band der Aufdeck-Sequenz: reine Zahlen, damit Handy, TV und Tests
 * dieselbe Taktung sehen.
 *
 * Das Band startet mit 1400 px/s und bremst über 3,2 s weich auf 0. Die Kurve
 * ist ein kubisches Auslaufen: 1 - (1 - t)^3. Ihre Startgeschwindigkeit ist
 * 3 · Strecke / Dauer; daraus folgt Strecke = 1400 · 3,2 / 3 = 1493,33 px.
 * Die Zielkarte liegt so weit rechts, dass sie am Ende in der Mitte steht.
 */

export const BAND_DURATION_MS = 3200;
export const BAND_START_SPEED = 1400;
export const BAND_STEP_MS = 3600;
export const BAND_HOLD_MS = 400;
export const BAND_FINAL_HOLD_MS = 1200;
export const BAND_CARD_GAP = 12;
export const BAND_CARD_WIDTH_PHONE = 190;
export const BAND_CARD_WIDTH_TV = 380;

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

/** Strecke, die das Band in der Dauer zurücklegt: Startgeschwindigkeit / 3 · Dauer. */
export function bandDistance(
  durationMs = BAND_DURATION_MS,
  speed = BAND_START_SPEED,
): number {
  if (!Number.isFinite(durationMs) || !Number.isFinite(speed) || durationMs <= 0 || speed <= 0) {
    return 0;
  }
  return (speed * durationMs) / 1000 / 3;
}

/** Kubisches Auslaufen: schnell am Anfang, weich am Ende. */
export function bandEase(t: number): number {
  const value = clamp01(t);
  return 1 - Math.pow(1 - value, 3);
}

/** Weg des Bands zu einem Zeitpunkt. */
export function bandOffset(t: number, distance: number): number {
  if (!Number.isFinite(distance) || distance <= 0) return 0;
  return distance * bandEase(t);
}

/**
 * Index der Zielkarte: so weit rechts, dass sie am Ende in der Mitte steht.
 * Der Wert wird gerundet; die Karte liegt dann höchstens einen halben Schritt
 * neben der exakten Mitte.
 */
export function bandTargetIndex(input: {
  distance: number;
  cardWidth: number;
  gap: number;
  viewportWidth: number;
}): number {
  const step = input.cardWidth + input.gap;
  if (!Number.isFinite(step) || step <= 0) return 0;
  const raw = (input.distance + (input.viewportWidth - input.cardWidth) / 2) / step;
  return Math.max(0, Math.round(raw));
}

/** Mitte einer Karte im Band, gemessen vom linken Rand des Sichtfensters. */
export function bandCardCenter(
  index: number,
  cardWidth: number,
  gap: number,
  offset: number,
): number {
  return index * (cardWidth + gap) + cardWidth / 2 - offset;
}

/**
 * Exakter Weg, damit die Zielkarte nach dem Einrasten genau in der Mitte
 * steht. Das Band nutzt ihn als Endpunkt; `bandDistance` bleibt die
 * physikalische Strecke aus der Startgeschwindigkeit.
 */
export function bandSnapOffset(input: {
  targetIndex: number;
  cardWidth: number;
  gap: number;
  viewportWidth: number;
}): number {
  return (
    input.targetIndex * (input.cardWidth + input.gap) +
    input.cardWidth / 2 -
    input.viewportWidth / 2
  );
}

/** Karte, die gerade an der Mittellinie vorbeizieht. */
export function bandTickIndex(
  offset: number,
  cardWidth: number,
  gap: number,
  viewportWidth: number,
): number {
  const step = cardWidth + gap;
  if (!Number.isFinite(step) || step <= 0) return 0;
  return Math.max(0, Math.round((offset + viewportWidth / 2 - cardWidth / 2) / step));
}

/** Zeitpunkt des Einrastens in Millisekunden. */
export function bandSnapAt(): number {
  return BAND_DURATION_MS;
}
