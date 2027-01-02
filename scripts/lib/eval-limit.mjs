/**
 * W20 P1: Hartes Zeitlimit fuer page.evaluate mit einem Wiederholungsversuch.
 * Ein haengender Schritt (z. B. Service-Worker-Update unter Last) blockiert
 * den Gesamtlauf nicht: nach limitMs wird abgebrochen und einmal wiederholt.
 */
export async function evalMitLimit(page, fn, arg, optionen = {}) {
  const limitMs = Number(optionen.limitMs) > 0 ? Number(optionen.limitMs) : 15000;
  const versuche = Math.max(1, Number(optionen.versuche) || 2);
  let letzterFehler = null;
  for (let versuch = 1; versuch <= versuche; versuch += 1) {
    let timer = null;
    try {
      const ergebnis = await Promise.race([
        Promise.resolve().then(() => page.evaluate(fn, arg)),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error(`Zeitlimit ${limitMs} ms ueberschritten (Versuch ${versuch}/${versuche})`)), limitMs);
        }),
      ]);
      return ergebnis;
    } catch (error) {
      letzterFehler = error;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
  throw letzterFehler instanceof Error ? letzterFehler : new Error("Zeitlimit ueberschritten");
}
