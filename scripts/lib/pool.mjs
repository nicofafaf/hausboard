/**
 * W15 P2: Kleiner Nebenläufigkeits-Pool für unabhängige Browser-Prüfungen.
 * Arbeitet die Einträge mit höchstens `limit` gleichzeitigen Arbeitern ab und
 * liefert die Ergebnisse in Eingabereihenfolge zurück.
 */
export async function pool(items, limit, worker) {
  const ergebnisse = new Array(items.length);
  let naechster = 0;
  const anzahl = Math.max(1, Math.min(limit, items.length));
  const arbeiter = Array.from({ length: anzahl }, async () => {
    for (;;) {
      const i = naechster;
      naechster += 1;
      if (i >= items.length) return;
      ergebnisse[i] = await worker(items[i], i);
    }
  });
  await Promise.all(arbeiter);
  return ergebnisse;
}
