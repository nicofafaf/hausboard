/**
 * W19 P2: Fachliche Normalisierung für den Nachtbeleg-Vergleich.
 *
 * Nur echte Messfelder werden entfernt: Laufzeiten, Kosten, Lastwerte,
 * Startreihenfolge und aus Messwerten abgeleitete Ranglisten/Statistiken.
 * Inhaltliche Felder (Route, Art, Status, Ergebnisse, Texte) bleiben stehen.
 * Listen mit stabiler Kennung (route/name/script) werden nach dieser Kennung
 * sortiert, weil parallele Messungen wechselnde Reihenfolge liefern dürfen.
 */
const MESS_SCHLUESSEL =
  /^(generatedAt|erstellt|stand|gesamtMs|gesamtS|scanDauerS|dauerSekunden|dauerMs|dauerS|tail|ms|s|gemessenMs|mittelMs|mittelMsNormiert|letzterMs|normiertMs|laeufe|last|lastVorher|lastNachher|lastEigen|lastFremd|lastArt|lastNormiertMs|dauer|uhrIso|quellenindex|startreihenfolge|loadVorher|loadNachher|gestartet|beendet|arbeiter|statistik|summeKategorien|top20)$/i;

const SEITEN_MESSFELDER = /^(gesamt|nav|warten|spezial|text|screenshot|wiederholt)$/i;

function sollEntferntWerden(elternPfad, key) {
  const pfad = elternPfad ? `${elternPfad}.${key}` : key;
  if (MESS_SCHLUESSEL.test(key)) return true;
  if (pfad === "kosten" || pfad.startsWith("kosten.")) return true;
  if (pfad === "last" || pfad === "uhr") return true;
  if (pfad === "seitenzeiten" || pfad.startsWith("seitenzeiten.")) return true;
  if (/^seiten\[\d+\]$/.test(elternPfad) && SEITEN_MESSFELDER.test(key)) return true;
  return false;
}

export function normalisiereJson(datei, wert) {
  return lauf(wert, "", datei);
}

function lauf(wert, pfad, datei) {
  if (Array.isArray(wert)) {
    const liste = wert.map((x, i) => lauf(x, `${pfad}[${i}]`, datei));
    const kennung = ["route", "name", "script", "id"].find(
      (k) => liste.length > 1 && liste.every((x) => x && typeof x === "object" && typeof x[k] === "string"),
    );
    if (kennung) {
      return [...liste].sort((a, b) => String(a[kennung]).localeCompare(String(b[kennung])));
    }
    return liste;
  }
  if (wert && typeof wert === "object") {
    const out = {};
    for (const key of Object.keys(wert).sort()) {
      const kindPfad = pfad ? `${pfad}.${key}` : key;
      if (sollEntferntWerden(pfad, key)) continue;
      out[key] = lauf(wert[key], kindPfad, datei);
    }
    return out;
  }
  return wert;
}
