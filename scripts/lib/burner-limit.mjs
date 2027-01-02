/**
 * W26 P3: Zeitlimit des 12-Burner-Wrappers aus der gemessenen Obergrenze.
 * Gemessene gueltige Laeufe W25: max 239,15 s (Wrapper). Standard = doppelte
 * Obergrenze (480 s), mindestens 120 s.
 */
export function burnerZeitlimitMs(obergrenzeS = 240) {
  const s = Number(obergrenzeS) > 0 ? Number(obergrenzeS) : 240;
  return Math.max(120000, Math.ceil(s * 2 * 1000));
}
