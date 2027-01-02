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


/**
 * W22 P1: Kapselt eine Playwright-Seite und begrenzt alle Seitenaufrufe
 * ausserhalb von page.evaluate (goto, reload, waitForFunction, waitForSelector,
 * waitForNavigation, screenshot) hart. Nach einem Zeitlimit wird die Seite neu
 * geladen (eigenes Zeitlimit) und der Aufruf einmal wiederholt.
 * HAUSBOARD_PRUEF_VERZOEGERUNG=1 laesst den ersten Aufruf absichtlich haengen
 * (Ende-zu-Ende-Test der Zeitlimits).
 */
export function limitiereSeite(page, optionen = {}) {
  const limitMs = Number(optionen.limitMs) > 0 ? Number(optionen.limitMs) : Number(process.env.HAUSBOARD_PRUEF_LIMIT_MS) > 0 ? Number(process.env.HAUSBOARD_PRUEF_LIMIT_MS) : 20000;
  const versuche = Math.max(1, Number(optionen.versuche) || 2);
  const neuLaden = optionen.neuLaden !== false;
  const verzoegerung = process.env.HAUSBOARD_PRUEF_VERZOEGERUNG === "1";
  let verzoegerungVerbraucht = !verzoegerung;
  const namen = ["goto", "reload", "waitForFunction", "waitForSelector", "waitForNavigation", "screenshot"];
  const gewrappt = {};
  for (const name of namen) {
    if (typeof page[name] !== "function") continue;
    gewrappt[name] = async (...args) => {
      let letzterFehler = null;
      for (let versuch = 1; versuch <= versuche; versuch += 1) {
        let timer = null;
        try {
          return await Promise.race([
            Promise.resolve().then(() => {
              if (!verzoegerungVerbraucht && name !== "reload") {
                verzoegerungVerbraucht = true;
                return new Promise(() => {});
              }
              return page[name](...args);
            }),
            new Promise((_, reject) => {
              timer = setTimeout(() => reject(new Error(`${name}: Zeitlimit ueberschritten (Versuch ${versuch}/${versuche})`)), limitMs);
            }),
          ]);
        } catch (error) {
          letzterFehler = error;
        } finally {
          if (timer) clearTimeout(timer);
        }
        if (versuch < versuche && neuLaden && name !== "reload" && typeof page.reload === "function") {
          let timer = null;
          try {
            await Promise.race([
              Promise.resolve().then(() => page.reload({ waitUntil: "domcontentloaded", timeout: limitMs })),
              new Promise((_, reject) => {
                timer = setTimeout(() => reject(new Error("reload: Zeitlimit ueberschritten")), limitMs);
              }),
            ]);
          } catch {
            // Neuladen darf scheitern; der Wiederholungsversuch startet danach.
          } finally {
            if (timer) clearTimeout(timer);
          }
        }
      }
      throw letzterFehler instanceof Error ? letzterFehler : new Error("Zeitlimit ueberschritten");
    };
  }
  return new Proxy(page, {
    get(ziel, prop) {
      if (prop in gewrappt) return gewrappt[prop];
      const wert = ziel[prop];
      return typeof wert === "function" ? wert.bind(ziel) : wert;
    },
  });
}
