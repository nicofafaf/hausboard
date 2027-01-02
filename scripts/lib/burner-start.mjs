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

/**
 * W28 P3: Ist die 1-min-Startlast wirklich aktuelle Host-Last?
 * Eine hohe 1-min-Last bei wenigen laufbereiten Prozessen ist abklingende
 * Vergangenheit; dann muss der Wrapper nicht warten.
 */
export function startLastEcht(last, runnable, optionen = {}) {
  const grenze = Number(optionen.startlast ?? 1.2);
  const minRunnable = Number(optionen.minRunnable ?? 3);
  const l = Number(last) || 0;
  const r = Number(runnable) || 0;
  if (!(l >= grenze)) return { echt: false, grund: "last-unter-grenze" };
  if (r < minRunnable) return { echt: false, grund: "last-abgeklungen" };
  return { echt: true, grund: "host-last" };
}
