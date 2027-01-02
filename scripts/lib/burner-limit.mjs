import fs from "node:fs";
import path from "node:path";

/**
 * W26 P3: Zeitlimit des 12-Burner-Wrappers aus der gemessenen Obergrenze.
 * Gemessene gueltige Laeufe W25: max 239,15 s (Wrapper). Standard = doppelte
 * Obergrenze (480 s), mindestens 120 s.
 */
export function burnerZeitlimitMs(obergrenzeS = 240) {
  const s = Number(obergrenzeS) > 0 ? Number(obergrenzeS) : 240;
  return Math.max(120000, Math.ceil(s * 2 * 1000));
}

/** W38 P5: Letzte gueltige Laufdauern aus aktivem Bericht und Archiv lesen. */
export function leseLetzteLaufdauern(outFile, max = 5) {
  const grenze = Math.max(1, Math.floor(Number(max) || 5));
  const archivDir = path.join(path.dirname(outFile), "archiv");
  const dateien = [];
  const merke = (datei) => {
    try {
      if (!fs.existsSync(datei)) return;
      dateien.push({ datei, mtimeMs: fs.statSync(datei).mtimeMs });
    } catch {
      // Einzelne Datei ist nicht lesbar; naechste versuchen.
    }
  };
  merke(outFile);
  try {
    if (fs.existsSync(archivDir)) {
      for (const name of fs.readdirSync(archivDir).filter((n) => /^burner-laeufe-.*\.json$/.test(n))) {
        merke(path.join(archivDir, name));
      }
    }
  } catch {
    // Ohne Archiv bleibt der aktive Bericht.
  }
  dateien.sort((a, b) => b.mtimeMs - a.mtimeMs || b.datei.localeCompare(a.datei));
  const dauern = [];
  for (const d of dateien) {
    let bericht;
    try {
      bericht = JSON.parse(fs.readFileSync(d.datei, "utf8"));
    } catch {
      continue;
    }
    const laeufe = Array.isArray(bericht?.laeufe) ? [...bericht.laeufe].reverse() : [];
    for (const l of laeufe) {
      const dauer = Number(l?.dauerS);
      if (!Number.isFinite(dauer) || dauer <= 0) continue;
      if (l?.verworfen === true) continue;
      if (l?.erfolg !== true) continue;
      dauern.push(dauer);
      if (dauern.length >= grenze) return dauern;
    }
  }
  return dauern;
}

/** W41 P1: Faktoren fuer P90-Kopplung und Median-Sicherheitsfaktor des Auto-Limits. */
export const BURNER_ZEITLIMIT_P90_FAKTOR = 2.5;
export const BURNER_ZEITLIMIT_SICHERHEITS_FAKTOR = 1.25;

/** W38 P5/W41 P1: Wrapper-Zeitlimit aus den letzten Laufdauern ableiten (Faktor 2, mind. 120 s; optional P90 und Median-Sicherheit). */
export function burnerZeitlimitAusDauern(dauern, optionen = {}) {
  const faktor = Number(optionen?.faktor) > 0 ? Number(optionen.faktor) : 2;
  const p90Faktor = Number(optionen?.p90Faktor) > 0 ? Number(optionen.p90Faktor) : 2;
  const medianSicherheitsfaktor = Number(optionen?.medianSicherheitsfaktor) > 0 ? Number(optionen.medianSicherheitsfaktor) : 1;
  const minimumS = Number(optionen?.minimumS) > 0 ? Number(optionen.minimumS) : 120;
  const standardObergrenzeS = Number(optionen?.standardObergrenzeS) > 0 ? Number(optionen.standardObergrenzeS) : 240;
  const liste = (Array.isArray(dauern) ? dauern : [])
    .map(Number)
    .filter((n) => Number.isFinite(n) && n > 0);
  if (liste.length === 0) {
    return {
      basis: "standard",
      anzahl: 0,
      maxDauerS: null,
      p90S: null,
      p90Faktor,
      medianTrend: "zu-wenig-daten",
      medianSicherheitsfaktor,
      sicherheitsFaktor: 1,
      basisObergrenzeS: standardObergrenzeS,
      aufschlagS: 0,
      obergrenzeS: standardObergrenzeS,
      faktor,
      minimumS,
      ms: burnerZeitlimitMs(standardObergrenzeS),
    };
  }
  const maxDauerS = Math.max(...liste);
  const p90S = quantilS(liste, 0.9);
  const medianTrend = burnerDauerTrend(liste).trend;
  const basisRohS = Math.max(maxDauerS * faktor, (p90S ?? maxDauerS) * p90Faktor);
  const basisObergrenzeS = Math.max(minimumS, Math.ceil(basisRohS));
  const medianSteigend = medianTrend === "steigend";
  const sicherheitsFaktor = medianSteigend ? medianSicherheitsfaktor : 1;
  const obergrenzeS = Math.max(minimumS, Math.ceil(basisObergrenzeS * sicherheitsFaktor));
  return {
    basis: "verlauf",
    anzahl: liste.length,
    maxDauerS,
    p90S,
    p90Faktor,
    medianTrend,
    medianSicherheitsfaktor,
    medianSteigend,
    sicherheitsFaktor,
    basisObergrenzeS,
    aufschlagS: obergrenzeS - basisObergrenzeS,
    obergrenzeS,
    faktor,
    minimumS,
    ms: obergrenzeS * 1000,
  };
}

/** W40 P1: Quantil (linear interpoliert) einer aufsteigend sortierten Liste. */
function quantilS(liste, anteil) {
  if (!Array.isArray(liste) || liste.length === 0) return null;
  const s = [...liste].sort((a, b) => a - b);
  const pos = (s.length - 1) * anteil;
  const unten = Math.floor(pos);
  const oben = Math.ceil(pos);
  const wert = s[unten] + (s[oben] - s[unten]) * (pos - unten);
  return Math.round(wert * 100) / 100;
}

/** W40 P1: Median, 90%-Perzentil und Median-Trend der letzten zehn Laufdauern. */
export function burnerDauerTrend(dauern, optionen = {}) {
  const max = Math.max(1, Math.floor(Number(optionen?.max) || 10));
  const liste = (Array.isArray(dauern) ? dauern : [])
    .map(Number)
    .filter((n) => Number.isFinite(n) && n > 0)
    .slice(-max);
  if (liste.length === 0) {
    return {
      anzahl: 0,
      dauern: [],
      medianS: null,
      p90S: null,
      medianAltS: null,
      medianNeuS: null,
      medianAenderungS: null,
      trend: "zu-wenig-daten",
      warnung: null,
    };
  }
  const medianS = quantilS(liste, 0.5);
  const p90S = quantilS(liste, 0.9);
  if (liste.length < 2) {
    return {
      anzahl: liste.length,
      dauern: liste,
      medianS,
      p90S,
      medianAltS: null,
      medianNeuS: null,
      medianAenderungS: null,
      trend: "zu-wenig-daten",
      warnung: null,
    };
  }
  const mitte = Math.floor(liste.length / 2);
  const alt = liste.slice(0, mitte);
  const neu = liste.slice(mitte);
  const medianAltS = quantilS(alt, 0.5);
  const medianNeuS = quantilS(neu, 0.5);
  const medianAenderungS = Math.round((medianNeuS - medianAltS) * 100) / 100;
  const trend = medianAenderungS > 0 ? "steigend" : medianAenderungS < 0 ? "fallend" : "gleich";
  const warnung = trend === "steigend"
    ? `Median steigt: ${String(medianAltS).replace(".", ",")} s -> ${String(medianNeuS).replace(".", ",")} s ueber ${liste.length} Laufdauern`
    : null;
  return {
    anzahl: liste.length,
    dauern: liste,
    medianS,
    p90S,
    medianAltS,
    medianNeuS,
    medianAenderungS,
    trend,
    warnung,
  };
}
