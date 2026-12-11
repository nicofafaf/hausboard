export const TEAR_OPEN_AT = 0.34;
const TEAR_MAX_SHIFT = 28;
const TEAR_MIN_TRAVEL = 160;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Wie weit das Pack offen ist: 0 = zu, 1 = ganz gerissen. */
export function tearProgress(upwardPixels: number, travel: number): number {
  if (upwardPixels <= 0 || travel <= 0) return 0;
  return clamp(upwardPixels / travel, 0, 1);
}

/** Ab dieser Zugstrecke bleibt das Pack offen. */
export function tearRelease(progress: number): "open" | "close" {
  return progress >= TEAR_OPEN_AT ? "open" : "close";
}

/** Der Riss folgt dem Finger, aber nicht über die Papierkante hinaus. */
export function tearShift(horizontalPixels: number): number {
  return Math.round(clamp(horizontalPixels, -TEAR_MAX_SHIFT, TEAR_MAX_SHIFT));
}

/** Ein Pixel Fingerweg ist ein Pixel Riss. */
export function tearTravel(packHeight: number): number {
  return Math.max(TEAR_MIN_TRAVEL, Math.round(packHeight));
}
