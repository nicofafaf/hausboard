/**
 * W25 P3: Wiederholung fuer Last-Fehlerstellen (Auftritt, Tastaturfokus).
 * Ein einmaliger Fehlversuch unter VM-Last wird wiederholt; ein dauerhafter
 * Fehler bleibt nach allen Versuchen rot.
 */
export function fokusFehlt(stops) {
  return !Array.isArray(stops) || stops.length <= 1 || stops.some((s) => s && s.label === "(body)");
}

export function auftrittFehlt(da) {
  return da !== 1;
}

export async function wiederholeLastfall({ versuche = 2, messen, wiederholen, fehlt }) {
  let ergebnis;
  let anzahl = 0;
  for (let i = 0; i < versuche; i += 1) {
    anzahl += 1;
    ergebnis = await messen(i);
    if (!fehlt(ergebnis)) break;
    if (i < versuche - 1) await wiederholen(i, ergebnis);
  }
  return { ergebnis, versuche: anzahl };
}
