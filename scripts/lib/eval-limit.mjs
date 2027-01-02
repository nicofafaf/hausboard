/**
 * W21 P1: Hartes Zeitlimit fuer page.evaluate mit Wiederholung.
 * Nach einem Zeitlimit wird die Seite neu geladen (page.reload, ebenfalls mit
 * Zeitlimit) und der Aufruf einmal wiederholt. So loest ein haengender
 * Update-Schritt keinen Block mehr aus und der zweite Versuch startet frisch.
 */
async function mitLimit(versprechen, limitMs, text) {
  let timer = null;
  try {
    return await Promise.race([
      Promise.resolve().then(() => versprechen()),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${text} (${limitMs} ms)`)), limitMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function evalMitLimit(page, fn, arg, optionen = {}) {
  const limitMs = Number(optionen.limitMs) > 0 ? Number(optionen.limitMs) : 15000;
  const versuche = Math.max(1, Number(optionen.versuche) || 2);
  const neuLaden = optionen.neuLaden !== false;
  let letzterFehler = null;
  for (let versuch = 1; versuch <= versuche; versuch += 1) {
    try {
      return await mitLimit(() => page.evaluate(fn, arg), limitMs, `Zeitlimit ueberschritten (Versuch ${versuch}/${versuche})`);
    } catch (error) {
      letzterFehler = error;
    }
    if (versuch < versuche && neuLaden && typeof page.reload === "function") {
      try {
        await mitLimit(
          () => page.reload({ waitUntil: "domcontentloaded", timeout: limitMs }),
          limitMs,
          "Zeitlimit beim Neuladen ueberschritten",
        );
      } catch {
        // Auch ein haengendes Neuladen beendet den Versuch; der naechste Versuch folgt sofort.
      }
    }
  }
  throw letzterFehler instanceof Error ? letzterFehler : new Error("Zeitlimit ueberschritten");
}
