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


/**
 * W21 P3: Momentanlast aus dem CPU-Zeitvergleich (/proc/stat).
 * Summe der Busy-Zeit (ohne idle/iowait) geteilt durch die gesamte CPU-Zeit,
 * multipliziert mit der Kernzahl. Kurze Spitzen werden so ueber das Messintervall
 * gemittelt; die Werte liegen zwischen 0 und der Kernzahl.
 */
function cpuZahlen(text) {
  const zeile = String(text).split("\n").find((z) => /^cpu\s/.test(z));
  if (!zeile) return null;
  const felder = zeile.trim().split(/\s+/).slice(1).map(Number);
  if (felder.length < 4 || felder.some((n) => !Number.isFinite(n))) return null;
  return { total: felder.reduce((a, b) => a + b, 0), idle: (felder[3] || 0) + (felder[4] || 0) };
}

export function cpuLastAus(textVorher, textNachher) {
  const kernZeilen = String(textNachher).split("\n").filter((z) => /^cpu\d+\s/.test(z));
  const kerne = Math.max(1, kernZeilen.length);
  const a = cpuZahlen(textVorher);
  const b = cpuZahlen(textNachher);
  if (!a || !b) return 0;
  const dTotal = b.total - a.total;
  const dIdle = b.idle - a.idle;
  if (!(dTotal > 0)) return 0;
  const busy = Math.min(dTotal, Math.max(0, dTotal - dIdle));
  return runde((busy / dTotal) * kerne);
}

export function messeCpuLast(procRoot = "/proc", dauerMs = 100) {
  try {
    const a = fs.readFileSync(`${procRoot}/stat`, "utf8");
    const warte = new Int32Array(new SharedArrayBuffer(4));
    Atomics.wait(warte, 0, 0, Math.max(10, Number(dauerMs) || 100));
    const b = fs.readFileSync(`${procRoot}/stat`, "utf8");
    return cpuLastAus(a, b);
  } catch {
    return leseMomentanLast(fs);
  }
}

/**
 * W28 P2: Laufende Prozesse aus /proc mit Zustand und Eltern-PID.
 * Robuste Feldtrennung trotz Leerzeichen/Klammern im Kommandonamen.
 */
export function leseProzesse(procRoot = "/proc") {
  const liste = [];
  let eintraege = [];
  try {
    eintraege = fs.readdirSync(procRoot);
  } catch {
    return liste;
  }
  for (const name of eintraege) {
    if (!/^\d+$/.test(name)) continue;
    try {
      const stat = fs.readFileSync(`${procRoot}/${name}/stat`, "utf8");
      const endeComm = stat.lastIndexOf(") ");
      if (endeComm < 0) continue;
      const felder = stat.slice(endeComm + 2).trim().split(/\s+/);
      const zustand = felder[0];
      const ppid = Number(felder[1]);
      const pid = Number(name);
      if (!Number.isFinite(pid) || !Number.isFinite(ppid)) continue;
      liste.push({ pid, ppid, zustand });
    } catch {
      // Prozess beendet oder kein Zugriff.
    }
  }
  return liste;
}

/**
 * W28 P2: Zaehlt laufbereite Prozesse (Zustand R) im eigenen Pruef-Baum
 * (Wurzelprozess check-wellens und alle Nachfahren: Pruefserver, Browser,
 * Pruefskripte). Diese sind Messwerkzeug, keine fremde Last.
 */
export function zaehleRunnableBaum(wurzelPid, procRoot = "/proc") {
  const wurzel = Number(wurzelPid);
  if (!(wurzel > 0)) return 0;
  const prozesse = leseProzesse(procRoot);
  const kinder = new Map();
  for (const p of prozesse) {
    if (!kinder.has(p.ppid)) kinder.set(p.ppid, []);
    kinder.get(p.ppid).push(p.pid);
  }
  const imBaum = new Set([wurzel]);
  const queue = [wurzel];
  while (queue.length) {
    const aktuell = queue.shift();
    for (const kind of kinder.get(aktuell) ?? []) {
      if (!imBaum.has(kind)) {
        imBaum.add(kind);
        queue.push(kind);
      }
    }
  }
  return prozesse.filter((p) => p.zustand === "R" && imBaum.has(p.pid)).length;
}

/** W25 P1/W28 P2: Ein Messpunkt des Lastprotokolls waehrend eines Laufs. */
export function lastProbePunkt(tMs, gesamtLast, eigeneBurner, runnable = null, harnessRunnable = 0) {
  const last = teileLast(gesamtLast, eigeneBurner);
  const punkt = {
    tMs: Math.max(0, Math.round(Number(tMs) || 0)),
    last,
  };
  if (runnable !== null && runnable !== undefined) {
    punkt.runnable = Math.max(0, Number(runnable) || 0);
    const harness = Math.min(punkt.runnable, Math.max(0, Number(harnessRunnable) || 0));
    punkt.harness = Math.round(harness * 100) / 100;
    // W26 P5/W28 P2: Momentanlast der fremden laufbereiten Prozesse, ohne
    // eigene Pruefserver-/Browser-Prozesse aus dem Pruef-Baum.
    punkt.momentan = teileMomentan(Math.max(0, punkt.runnable - harness), eigeneBurner);
  }
  return punkt;
}

/** W37 P4: Eigene Burnerlast aus der 1-min-Last nachklingen lassen (10-s-Takt, Faktor 0.85 entspricht dem Abklingen der 1-min-Last). */
export const EIGENE_RESERVE_FAKTOR = 0.85;
export function eigeneReserve(vorherigeReserve, aktuelleBurner, faktor = EIGENE_RESERVE_FAKTOR) {
  const vorher = Math.max(0, Number(vorherigeReserve) || 0);
  const aktuell = Math.max(0, Number(aktuelleBurner) || 0);
  const f = Math.min(1, Math.max(0, Number(faktor) || 0));
  return Math.max(aktuell, Number((vorher * f).toFixed(2)));
}

export function lastProbeZusammenfassung(punkte) {
  const liste = Array.isArray(punkte) ? punkte : [];
  const fremd = liste.map((p) => Number(p?.last?.fremd) || 0);
  const eigen = liste.map((p) => Number(p?.last?.eigen) || 0);
  const momFremd = liste.map((p) => Number(p?.momentan?.fremd) || 0);
  const harness = liste.map((p) => Number(p?.harness) || 0);
  const mittel = (arr) => (arr.length ? runde(arr.reduce((a, b) => a + b, 0) / arr.length) : 0);
  return {
    punkte: liste.length,
    eigenMax: fremd.length ? Math.max(...eigen) : 0,
    fremdMax: fremd.length ? Math.max(...fremd) : 0,
    fremdMittel: mittel(fremd),
    momentanFremdMax: momFremd.length ? Math.max(...momFremd) : 0,
    momentanFremdMittel: mittel(momFremd),
    momentanHarnessMax: harness.length ? Math.max(...harness) : 0,
    momentanHarnessMittel: mittel(harness),
  };
}
