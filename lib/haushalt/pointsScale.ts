/**
 * Die drei Aufwandsstufen: 1 Kleinigkeit, 3 normal, 5 groß.
 *
 * Alte Aufgaben trugen 5/10/15. Diese Funktion und die Migration
 * `20261212190000_points_skala` rechnen beide gleich um.
 */
export const POINT_LEVELS = [1, 3, 5] as const;
export type PointLevel = (typeof POINT_LEVELS)[number];

/**
 * 5 → 1, 10 → 3, 15 → 5. Alles andere auf die nächste Stufe; bei
 * Gleichstand auf die kleinere (2 → 1, 4 → 3).
 */
export function normalizePoints(points: number): PointLevel {
  if (!Number.isFinite(points)) return 1;
  if (points <= 2) return 1;
  if (points === 5) return 1;
  if (points === 10) return 3;
  if (points === 15) return 5;
  if (points <= 4) return 3;
  return 5;
}

/** Ist der Wert schon eine der drei Stufen? */
export function isPointLevel(points: number): points is PointLevel {
  return points === 1 || points === 3 || points === 5;
}
