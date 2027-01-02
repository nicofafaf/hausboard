/**
 * W27 P4: Start-Wartefenster des 12-Burner-Wrappers.
 * Standard 30 s statt 180 s; --max-warte setzt die Sekunden, --starttrotz
 * startet sofort trotz Last ueber der Startgrenze. Die Verwerfen-Pruefung
 * laeuft ab der ersten Probe.
 */
export function burnerStartOptionen(maxWarteS = 30, startTrotz = false) {
  const s = Number(maxWarteS);
  const sekunden = Number.isFinite(s) && s >= 0 ? s : 30;
  return { maxWarteS: sekunden, maxWarteMs: Math.round(sekunden * 1000), startTrotz: Boolean(startTrotz) };
}
