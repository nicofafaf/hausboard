/**
 * W19 P1: VM-Last in eigene Burnerlast und Fremdlast trennen.
 *
 * /proc/loadavg liefert nur die Gesamtlast. Eigene Mess-Burner werden mit der
 * Umgebungsvariable HAUSBOARD_BURNER=1 gestartet; ihre Anzahl ist die eigene
 * Last (jeder Burner ist ein laufbereiter Prozess und zählt in loadavg mit 1).
 * Die Fremdlast ist die Gesamtlast minus eigener Last und wird nie negativ.
 * Lastwerte unter 15 gelten als lastarm (nicht als Messung unter Last).
 */
function runde(wert) {
  return Number((Number.isFinite(wert) ? wert : 0).toFixed(2));
}

export function teileLast(gesamtLast, eigeneBurner) {
  const gesamt = runde(Math.max(0, Number(gesamtLast) || 0));
  const eigene = runde(Math.min(gesamt, Math.max(0, Number(eigeneBurner) || 0)));
  const fremd = runde(Math.max(0, gesamt - eigene));
  let art;
  if (eigene >= 1 && fremd >= 2) art = "gemischt";
  else if (eigene >= 1) art = "eigen";
  else if (gesamt >= 15) art = "fremd";
  else art = "lastarm";
  return { gesamt, eigen: eigene, fremd, art };
}

export function klassifiziereLauf(vorher, nachher, eigeneVorher, eigeneNachher) {
  const a = teileLast(vorher, eigeneVorher).art;
  const b = teileLast(nachher, eigeneNachher).art;
  if (a === b) return a;
  if (a === "lastarm") return b;
  if (b === "lastarm") return a;
  return "gemischt";
}

export function leseLast() {
  try {
    const last = Number(fs_lese("/proc/loadavg").trim().split(/\s+/)[0]);
    return Number.isFinite(last) && last >= 0 ? last : 0;
  } catch {
    return 0;
  }
}

import fs from "node:fs";
function fs_lese(datei) {
  return fs.readFileSync(datei, "utf8");
}

/** Zählt laufende eigene Burner mit Markierung HAUSBOARD_BURNER=1 in /proc. */
export function zaehleEigeneBurner(procRoot = "/proc", marker = "HAUSBOARD_BURNER=1") {
  let anzahl = 0;
  let eintraege = [];
  try {
    eintraege = fs.readdirSync(procRoot);
  } catch {
    return 0;
  }
  for (const name of eintraege) {
    if (!/^\d+$/.test(name)) continue;
    try {
      const env = fs.readFileSync(`${procRoot}/${name}/environ`, "utf8");
      if (env.split("\0").includes(marker)) anzahl += 1;
    } catch {
      // Prozess beendet oder kein Zugriff: ignorieren.
    }
  }
  return anzahl;
}

export function leseLastAufteilung(procRoot = "/proc") {
  return teileLast(leseLast(), zaehleEigeneBurner(procRoot));
}


/**
 * W20 P3: Momentanlast als Anzahl laufbereiter Prozesse (4. Feld von
 * /proc/loadavg, Zähler vor dem Schrägstrich). Anders als die 1-Minuten-Last
 * reagiert sie sofort auf eigene Burner und fremde Prozesse.
 */
export function leseMomentanLast(fsModul = fs) {
  try {
    const feld = String(fsModul.readFileSync("/proc/loadavg", "utf8")).trim().split(/\s+/)[3] ?? "";
    const laufend = Number(feld.split("/")[0]);
    return Number.isFinite(laufend) && laufend >= 0 ? laufend : 0;
  } catch {
    return 0;
  }
}

/** Teilt die Momentanlast in eigene Burner und fremde laufbereite Prozesse. */
export function teileMomentan(gesamtMomentan, eigeneBurner) {
  const gesamt = runde(Math.max(0, Number(gesamtMomentan) || 0));
  const eigene = runde(Math.min(gesamt, Math.max(0, Number(eigeneBurner) || 0)));
  const fremd = runde(Math.max(0, gesamt - eigene));
  let art;
  // Bis 2 fremde laufbereite Prozesse sind Messumgebung (Shell, Prüfserver);
  // erst ab 3 gilt der Lauf als gemischt.
  if (eigene >= 1 && fremd >= 3) art = "gemischt";
  else if (eigene >= 1) art = "eigen";
  else if (gesamt >= 4) art = "fremd";
  else art = "lastarm";
  return { gesamt, eigen: eigene, fremd, art };
}
