import fs from "node:fs";
import path from "node:path";

/**
 * W34 P1: Offline-Teil von w9-p2 robust gegen Fremdlast.
 * Die Offline-Routen laufen in zwei Gruppen; nach jeder Gruppe werden
 * Zwischenergebnisse gesichert. Bei hoher Fremdlast waechst das Offline-Budget
 * (Basis * 1,5 ab 4, Basis * 2 ab 8 Fremdlast, hoechstens 5 min).
 */
export const W9P2_OFFLINE_BUDGET_MAX_MS = 5 * 60 * 1000;
/** W38 P3: Schema-Version fuer den Teil-Fortschritt (Build-ID wird zusaetzlich geprueft). */
export const FORTSCHRITT_SCHEMA_VERSION = 2;
/** W39 P3: Fortschrittsdateien aelter als diese TTL werden archiviert und verworfen. */
export const FORTSCHRITT_TTL_STUNDEN = 24;
/** W39 P3: Schema der aggregierten roten Fortschrittsgruende ueber Wellen. */
export const ROTGRUENDE_VERLAUF_SCHEMA_VERSION = 1;

export function teileOfflineRouten(routen) {
  const liste = Array.isArray(routen) ? [...routen] : [];
  const mitte = Math.ceil(liste.length / 2);
  return [
    { id: "A", routen: liste.slice(0, mitte) },
    { id: "B", routen: liste.slice(mitte) },
  ];
}

export function w9p2FremdLast(gesamtLast, eigeneBurner) {
  const gesamt = Number(gesamtLast);
  const eigene = Math.max(0, Number(eigeneBurner) || 0);
  if (!Number.isFinite(gesamt)) return 0;
  return Math.max(0, Number((gesamt - eigene).toFixed(2)));
}

export function w9p2OfflineBudgetMs(basisMs, fremdLast) {
  const basis = Math.max(1000, Number(basisMs) || 180000);
  const fremd = Math.max(0, Number(fremdLast) || 0);
  const faktor = fremd >= 8 ? 2 : fremd >= 4 ? 1.5 : 1;
  return Math.min(W9P2_OFFLINE_BUDGET_MAX_MS, Math.max(basis, Math.round(basis * faktor)));
}

/**
 * W35 P3: Resume-Plan aus einem verschobenen Offline-Zwischenstand. Eine
 * Gruppe wird nur uebersprungen, wenn ihre Online- und Offline-Ergebnisse
 * vollstaendig und gruen sind und die Routendaten wirklich gespeichert sind.
 */
export function offlineResumePlan(zwischenstand, gruppen) {
  const liste = Array.isArray(gruppen) ? gruppen : [];
  const ids = liste.map((g) => g.id);
  const aktiv = Boolean(zwischenstand && zwischenstand.verschoben === true);
  if (!aktiv) return { aktiv: false, skip: [], offen: ids, verschobenGrund: null };
  const online = zwischenstand.online && typeof zwischenstand.online === "object" ? zwischenstand.online : {};
  const offline = zwischenstand.offline && typeof zwischenstand.offline === "object" ? zwischenstand.offline : {};
  const skip = [];
  const offen = [];
  for (const g of liste) {
    const routen = Array.isArray(g.routen) ? g.routen : [];
    const st = zwischenstand.gruppen?.[g.id];
    const onlineDataOk = routen.length > 0 && routen.every((r) => {
      const o = online[r];
      return Boolean(o) && !o.err && Number(o.status) < 400 && Number(o.len) >= 20;
    });
    const onlineOk =
      Number(st?.online?.routen) === routen.length &&
      Number(st?.online?.ok) === routen.length &&
      onlineDataOk;
    const offlineDataOk = routen.length > 0 && routen.every((r) => {
      const o = offline[r];
      return (
        Boolean(o) &&
        typeof o === "object" &&
        typeof o.art === "string" &&
        Number(o.len) >= 0 &&
        typeof o.breite === "string" &&
        typeof o.streifen === "boolean" &&
        !o.fehler
      );
    });
    const offlineOk =
      Number(st?.offline?.routen) === routen.length &&
      Number(st?.offline?.ok) === routen.length &&
      offlineDataOk;
    if (onlineOk && offlineOk) skip.push(g.id);
    else offen.push(g.id);
  }
  return { aktiv: true, skip, offen, verschobenGrund: zwischenstand.verschobenGrund ?? null };
}

/** W36 P3: Resume-Fortschritt kompakt fuer Konsole und Bericht. */
export function resumeFortschrittText(resume) {
  if (!resume || resume.aktiv !== true) return "Fortsetzen: inaktiv (kein verschobener Zwischenstand).";
  const skip = Array.isArray(resume.skip) && resume.skip.length > 0 ? resume.skip.join(",") : "-";
  const offen = Array.isArray(resume.offen) && resume.offen.length > 0 ? resume.offen.join(",") : "-";
  const online = Number(resume.uebernommen?.online) || 0;
  const offline = Number(resume.uebernommen?.offline) || 0;
  const gerannt = Array.isArray(resume.gerannt) && resume.gerannt.length > 0 ? resume.gerannt.join(",") : "-";
  const erfolg = resume.erfolgreich === true ? ", erfolgreich" : "";
  return `Fortsetzen: aktiv, uebersprungen ${skip}, offen ${offen}, uebernommen ${online}/${offline}, gefahren ${gerannt}${erfolg}.`;
}

/** W38 P3: Rote Gruende je Teil aus den Pruefergebnissen sammeln. */
export function teilRoteGruende(ausgabe) {
  const results = Array.isArray(ausgabe?.results) ? ausgabe.results : [];
  return results
    .filter((r) => r && r.ok === false)
    .map((r) => ({ name: String(r.name ?? "?"), info: String(r.info ?? "") }));
}

/** W38 P3: Fortschritt mit Schema-Version, Build-ID und roten Gruenden validieren. */
export function fortschrittValidieren(daten, optionen = {}) {
  const schemaVersion = Number.isFinite(Number(optionen?.schemaVersion))
    ? Number(optionen.schemaVersion)
    : FORTSCHRITT_SCHEMA_VERSION;
  const buildId = optionen?.buildId ?? null;
  const leer = { ok: false, teile: {}, roteGruende: {} };
  if (!daten || typeof daten !== "object" || !daten.teile || typeof daten.teile !== "object" || Array.isArray(daten.teile)) {
    return { ...leer, grund: "beschaedigt" };
  }
  if (Number(daten.schemaVersion) !== schemaVersion) {
    return { ...leer, grund: "schema", schemaVersion: daten.schemaVersion ?? null };
  }
  if (!daten.buildId || (buildId && daten.buildId !== buildId)) {
    return { ...leer, grund: "build-id", buildId: daten.buildId ?? null };
  }
  return {
    ok: true,
    grund: null,
    schemaVersion: Number(daten.schemaVersion),
    buildId: daten.buildId,
    teile: daten.teile,
    roteGruende: daten.roteGruende && typeof daten.roteGruende === "object" ? daten.roteGruende : {},
  };
}

/** W39 P3: Fortschrittsdatei vor dem Verwerfen in ein Archiv kopieren. */
export function fortschrittArchivieren(datei, optionen = {}) {
  if (!fs.existsSync(datei)) return null;
  const archivDir = optionen?.archivDir ?? path.join(path.dirname(datei), "archiv");
  const jetztMs = Number.isFinite(Number(optionen?.jetztMs)) ? Number(optionen.jetztMs) : Date.now();
  const stamp = new Date(jetztMs).toISOString().replace(/[^0-9A-Za-z-]/g, "-");
  let ziel = path.join(archivDir, `w9-p2-fortschritt-${stamp}.json`);
  let nr = 2;
  while (fs.existsSync(ziel)) {
    ziel = path.join(archivDir, `w9-p2-fortschritt-${stamp}-${nr}.json`);
    nr += 1;
  }
  try {
    fs.mkdirSync(archivDir, { recursive: true });
    const tmp = `${ziel}.tmp-${process.pid}`;
    fs.copyFileSync(datei, tmp);
    fs.renameSync(tmp, ziel);
    return ziel;
  } catch {
    return null;
  }
}

/** W38 P3/W39 P3: Fortschrittsdatei lesen, validieren, nach TTL archivieren und ungueltige Dateien verwerfen. */
export function ladeFortschritt(datei, optionen = {}) {
  let roh = null;
  let grund = null;
  const jetztMs = Number.isFinite(Number(optionen?.jetztMs)) ? Number(optionen.jetztMs) : Date.now();
  const ttlStunden = Number.isFinite(Number(optionen?.ttlStunden)) && Number(optionen.ttlStunden) > 0
    ? Number(optionen.ttlStunden)
    : FORTSCHRITT_TTL_STUNDEN;
  let ttlAbgelaufen = false;
  try {
    const st = fs.statSync(datei);
    ttlAbgelaufen = jetztMs - st.mtimeMs > ttlStunden * 3600 * 1000;
  } catch (error) {
    grund = error?.code === "ENOENT" ? "fehlt" : "beschaedigt";
  }
  if (ttlAbgelaufen) {
    const archivDatei = fortschrittArchivieren(datei, { ...optionen, jetztMs });
    if (optionen?.entfernen !== false) {
      try {
        fs.rmSync(datei, { force: true });
      } catch {
        // Verwerfen ist bestmoeglich; der Aufrufer ignoriert den Stand ohnehin.
      }
    }
    return { ok: false, grund: "ttl", teile: {}, roteGruende: {}, datei, archivDatei };
  }
  try {
    roh = JSON.parse(fs.readFileSync(datei, "utf8"));
  } catch (error) {
    grund = error?.code === "ENOENT" ? "fehlt" : "beschaedigt";
  }
  const geprueft = roh === null && grund !== "fehlt"
    ? { ok: false, grund: "beschaedigt", teile: {}, roteGruende: {} }
    : roh === null
      ? { ok: false, grund: "fehlt", teile: {}, roteGruende: {} }
      : fortschrittValidieren(roh, optionen);
  let archivDatei = null;
  if (!geprueft.ok && grund !== "fehlt") {
    archivDatei = fortschrittArchivieren(datei, { ...optionen, jetztMs });
    if (optionen?.entfernen !== false) {
      try {
        fs.rmSync(datei, { force: true });
      } catch {
        // Verwerfen ist bestmoeglich; der Aufrufer ignoriert den Stand ohnehin.
      }
    }
  }
  return { ...geprueft, datei, ...(archivDatei ? { archivDatei } : {}) };
}

/** W39 P3: Rote Fortschrittsgruende ueber Wellen aggregieren und atomar speichern. */
export function schreibeRotgruendeVerlauf(datei, eintrag, optionen = {}) {
  let vorhanden = { laeufe: [] };
  try {
    const alt = JSON.parse(fs.readFileSync(datei, "utf8"));
    if (Array.isArray(alt?.laeufe)) vorhanden = alt;
  } catch {
    vorhanden = { laeufe: [] };
  }
  const maxLaeufe = Math.max(1, Math.floor(Number(optionen?.maxLaeufe) || 20));
  const laeufe = [...(Array.isArray(vorhanden.laeufe) ? vorhanden.laeufe : []), {
    zeit: eintrag?.zeit ?? new Date().toISOString(),
    buildId: eintrag?.buildId ?? null,
    roteGruende: eintrag?.roteGruende && typeof eintrag.roteGruende === "object" ? eintrag.roteGruende : {},
    gesamtS: Number.isFinite(Number(eintrag?.gesamtS)) ? Number(eintrag.gesamtS) : null,
  }].slice(-maxLaeufe);
  const jeTeil = {};
  let gesamtAnzahl = 0;
  for (const lauf of laeufe) {
    for (const [teil, gruende] of Object.entries(lauf.roteGruende ?? {})) {
      if (!Array.isArray(gruende)) continue;
      if (!jeTeil[teil]) jeTeil[teil] = { anzahl: 0, letzte: [], gruende: {} };
      for (const g of gruende) {
        const name = String(g?.name ?? "?");
        const info = String(g?.info ?? "");
        jeTeil[teil].anzahl += 1;
        gesamtAnzahl += 1;
        jeTeil[teil].gruende[name] = (jeTeil[teil].gruende[name] || 0) + 1;
        jeTeil[teil].letzte.push({ name, info, zeit: lauf.zeit });
        if (jeTeil[teil].letzte.length > 20) jeTeil[teil].letzte.shift();
      }
    }
  }
  const verlauf = {
    schemaVersion: ROTGRUENDE_VERLAUF_SCHEMA_VERSION,
    laeufe,
    gesamtAnzahl,
    jeTeil,
  };
  fs.mkdirSync(path.dirname(datei), { recursive: true });
  const tmp = `${datei}.tmp-${process.pid}`;
  fs.writeFileSync(
    tmp,
    JSON.stringify(
      {
        hinweis: "W39 P3: Aggregierte rote Fortschrittsgruende der W9-P2-Teile ueber die letzten Wellenlaeufe.",
        ...verlauf,
      },
      null,
      2,
    ),
  );
  fs.renameSync(tmp, datei);
  return { datei, verlauf };
}

/** W40 P5: Erkennt abgebrochene Navigationen (z. B. interrupted by another navigation). */
export function istNavigationsAbbruch(fehler) {
  const text = String(fehler?.message ?? fehler ?? "");
  return /interrupted by another navigation|net::ERR_ABORTED/i.test(text);
}

/** W41 P5: Tatsaechliche Abbruch-URL aus einer Playwright-Fehlermeldung lesen. */
export function extrahiereNavigationsUrl(fehler) {
  const text = String(fehler?.message ?? fehler ?? "");
  const m = /Navigation to "([^"]+)"/i.exec(text) || /(https?:\/\/[^\s"']+)/i.exec(text);
  return m ? (m[1] ?? m[0]) : null;
}

/** W40 P5/W41 P5: Navigation mit Retry nur bei Navigationsabbruch und vollstaendiger Diagnose (URL, Dauer). */
export async function mitNavigationsRetry(aktion, optionen = {}) {
  const maxVersuche = Math.max(1, Math.min(10, Math.floor(Number(optionen?.maxVersuche) || 4)));
  const warteMs = Math.max(0, Number(optionen?.warteMs) || 300);
  const zielUrl = optionen?.url ? String(optionen.url) : null;
  const schlaf = typeof optionen?.schlaf === "function"
    ? optionen.schlaf
    : (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const startMs = Date.now();
  let retryDauerMs = 0;
  let letzteUrl = zielUrl;
  const fehlversuche = [];
  const gesamtDauer = () => Math.max(0, Date.now() - startMs);
  for (let versuch = 1; versuch <= maxVersuche; versuch += 1) {
    const versuchStart = Date.now();
    try {
      const ergebnis = await aktion(versuch);
      return {
        ok: true,
        ergebnis,
        versuche: versuch,
        fehlversuche,
        fehler: null,
        url: zielUrl ?? letzteUrl,
        retryDauerMs,
        gesamtDauerMs: gesamtDauer(),
      };
    } catch (error) {
      const text = String(error?.message ?? error ?? "");
      const dauerMs = Math.max(0, Date.now() - versuchStart);
      const abbruchUrl = extrahiereNavigationsUrl(text) ?? zielUrl ?? letzteUrl;
      letzteUrl = abbruchUrl;
      if (!istNavigationsAbbruch(error)) {
        return {
          ok: false,
          ergebnis: null,
          versuche: versuch,
          fehlversuche,
          fehler: text,
          url: abbruchUrl,
          retryDauerMs,
          gesamtDauerMs: gesamtDauer(),
        };
      }
      fehlversuche.push({ versuch, fehler: text.slice(0, 240), url: abbruchUrl, dauerMs });
      if (versuch >= maxVersuche) {
        return {
          ok: false,
          ergebnis: null,
          versuche: versuch,
          fehlversuche,
          fehler: text,
          url: abbruchUrl,
          retryDauerMs,
          gesamtDauerMs: gesamtDauer(),
        };
      }
      retryDauerMs += dauerMs;
      if (warteMs > 0) {
        await schlaf(warteMs);
        retryDauerMs += warteMs;
      }
    }
  }
  return {
    ok: false,
    ergebnis: null,
    versuche: maxVersuche,
    fehlversuche,
    fehler: "Navigation fehlgeschlagen",
    url: letzteUrl,
    retryDauerMs,
    gesamtDauerMs: gesamtDauer(),
  };
}

/** W41 P5: Retry-Diagnose als eine kompakte Zeile mit URL und Retry-Dauer formatieren. */
export function navigationsRetryText(retries) {
  const liste = Array.isArray(retries) ? retries : [];
  if (liste.length === 0) return "keine";
  return liste
    .map((r) => `${r?.route ?? r?.url ?? "?"} (${r?.url ?? "-"}, ${Number(r?.versuche) || 0} Versuche, ${Number(r?.retryDauerMs) || 0} ms Retry)`)
    .join("; ");
}

/** W41 P4: Loeschfrist fuer W9P2-Archivdateien in Tagen. */
export const W9P2_ARCHIV_TTL_TAGE = 30;

/** W41 P4: Archivdateien aelter als die Loeschfrist entfernen. */
export function fortschrittArchivBereinigen(archivDir, optionen = {}) {
  const ttlTage = Number.isFinite(Number(optionen?.ttlTage)) && Number(optionen.ttlTage) > 0
    ? Number(optionen.ttlTage)
    : W9P2_ARCHIV_TTL_TAGE;
  const jetztMs = Number.isFinite(Number(optionen?.jetztMs)) ? Number(optionen.jetztMs) : Date.now();
  const grenzeMs = ttlTage * 24 * 3600 * 1000;
  let namen = [];
  try {
    namen = fs.readdirSync(archivDir).filter((n) => /^w9-p2-fortschritt-.*\.json$/.test(n));
  } catch {
    return { ttlTage, jetztMs, anzahlVorher: 0, anzahlNachher: 0, entferntAnzahl: 0, entfernt: [] };
  }
  const entfernt = [];
  for (const name of namen.sort()) {
    const voll = path.join(archivDir, name);
    let mtimeMs = NaN;
    try {
      mtimeMs = fs.statSync(voll).mtimeMs;
    } catch {
      continue;
    }
    if (jetztMs - mtimeMs > grenzeMs) {
      try {
        fs.rmSync(voll, { force: true });
        entfernt.push(name);
      } catch {
        // Einzelne Datei bleibt liegen; der naechste Lauf raeumt weiter auf.
      }
    }
  }
  return {
    ttlTage,
    jetztMs,
    anzahlVorher: namen.length,
    anzahlNachher: namen.length - entfernt.length,
    entferntAnzahl: entfernt.length,
    entfernt,
  };
}

/** W40 P4/W41 P4: TTL-Archiv der W9P2-Fortschritte zusammenfassen (Anzahl, aelteste Datei, Groesse). */
export function fortschrittArchivZusammenfassung(archivDir) {
  const leer = {
    archivDir,
    anzahl: 0,
    aeltesteDatei: null,
    aeltesteZeit: null,
    neuesteDatei: null,
    groesseBytes: 0,
  };
  let dateien = [];
  try {
    dateien = fs
      .readdirSync(archivDir)
      .filter((n) => /^w9-p2-fortschritt-.*\.json$/.test(n))
      .map((name) => {
        const voll = path.join(archivDir, name);
        try {
          const st = fs.statSync(voll);
          return { name, mtimeMs: st.mtimeMs, groesseBytes: st.size };
        } catch {
          return null;
        }
      })
      .filter(Boolean)
      .sort((a, b) => a.mtimeMs - b.mtimeMs || a.name.localeCompare(b.name));
  } catch {
    return leer;
  }
  if (dateien.length === 0) return leer;
  const aelteste = dateien[0];
  const neueste = dateien[dateien.length - 1];
  return {
    archivDir,
    anzahl: dateien.length,
    aeltesteDatei: aelteste.name,
    aeltesteZeit: new Date(aelteste.mtimeMs).toISOString(),
    neuesteDatei: neueste.name,
    groesseBytes: dateien.reduce((summe, d) => summe + d.groesseBytes, 0),
  };
}

function archivTrendWert(laeufe, feld, aenderungFeld) {
  const werte = laeufe.map((l) => Number(l?.[feld])).filter(Number.isFinite);
  if (werte.length === 0) return { richtung: "zu-wenig-daten", [aenderungFeld]: null, mittel: null, letzter: null, vorher: null };
  const mittel = Math.round((werte.reduce((a, b) => a + b, 0) / werte.length) * 100) / 100;
  if (werte.length < 2) return { richtung: "zu-wenig-daten", [aenderungFeld]: null, mittel, letzter: werte.at(-1), vorher: null };
  const letzter = werte.at(-1);
  const vorher = werte.at(-2);
  const aenderung = Math.round((letzter - vorher) * 100) / 100;
  return {
    richtung: aenderung > 0 ? "steigend" : aenderung < 0 ? "fallend" : "gleich",
    [aenderungFeld]: aenderung,
    mittel,
    letzter,
    vorher,
  };
}

/** W40 P4: Zusammenfassung des TTL-Archivs ueber Laeufe trenden und atomar speichern. */
export function schreibeFortschrittArchivVerlauf(datei, zusammenfassung, optionen = {}) {
  let vorhanden = { laeufe: [] };
  try {
    const alt = JSON.parse(fs.readFileSync(datei, "utf8"));
    if (Array.isArray(alt?.laeufe)) vorhanden = alt;
  } catch {
    vorhanden = { laeufe: [] };
  }
  const maxLaeufe = Math.max(1, Math.floor(Number(optionen?.maxLaeufe) || 20));
  const jetztMs = Number.isFinite(Number(optionen?.jetztMs))
    ? Number(optionen.jetztMs)
    : (Number.isFinite(Date.parse(String(optionen?.zeit ?? ""))) ? Date.parse(String(optionen.zeit)) : Date.now());
  const archivDir = optionen?.archivDir ?? zusammenfassung?.archivDir ?? null;
  const bereinigung = archivDir
    ? fortschrittArchivBereinigen(archivDir, { jetztMs, ttlTage: optionen?.ttlTage })
    : {
        ttlTage: Number.isFinite(Number(optionen?.ttlTage)) && Number(optionen.ttlTage) > 0 ? Number(optionen.ttlTage) : W9P2_ARCHIV_TTL_TAGE,
        jetztMs,
        anzahlVorher: null,
        anzahlNachher: null,
        entferntAnzahl: 0,
        entfernt: [],
      };
  const aktuelleZusammenfassung = bereinigung.entferntAnzahl > 0 && archivDir
    ? fortschrittArchivZusammenfassung(archivDir)
    : zusammenfassung;
  const laeufe = [...vorhanden.laeufe, {
    zeit: optionen?.zeit ?? new Date().toISOString(),
    anzahl: Number.isFinite(Number(aktuelleZusammenfassung?.anzahl)) ? Number(aktuelleZusammenfassung.anzahl) : 0,
    aeltesteDatei: aktuelleZusammenfassung?.aeltesteDatei ?? null,
    aeltesteZeit: aktuelleZusammenfassung?.aeltesteZeit ?? null,
    neuesteDatei: aktuelleZusammenfassung?.neuesteDatei ?? null,
    groesseBytes: Number.isFinite(Number(aktuelleZusammenfassung?.groesseBytes)) ? Number(aktuelleZusammenfassung.groesseBytes) : 0,
  }].slice(-maxLaeufe);
  const aktuell = laeufe.at(-1) ?? null;
  const trend = {
    anzahl: archivTrendWert(laeufe, "anzahl", "aenderung"),
    groesseBytes: archivTrendWert(laeufe, "groesseBytes", "aenderung"),
  };
  const warnungen = [];
  if (trend.groesseBytes.richtung === "steigend") {
    warnungen.push(
      `Groesse steigt: +${trend.groesseBytes.aenderung} Bytes (letzter ${trend.groesseBytes.letzter} Bytes, vorher ${trend.groesseBytes.vorher} Bytes)`,
    );
  }
  const verlauf = {
    schemaVersion: 1,
    loeschfristTage: bereinigung.ttlTage,
    laeufe,
    aktuell,
    trend,
    warnungen,
    warnung: warnungen.length > 0 ? warnungen.join("; ") : null,
  };
  fs.mkdirSync(path.dirname(datei), { recursive: true });
  const tmp = `${datei}.tmp-${process.pid}`;
  fs.writeFileSync(
    tmp,
    JSON.stringify(
      {
        hinweis: "W40 P4: Verlauf des W9P2-TTL-Archivs (Anzahl, aelteste Datei, Groesse) mit Trend.",
        ...verlauf,
      },
      null,
      2,
    ),
  );
  fs.renameSync(tmp, datei);
  return { datei, verlauf, bereinigung };
}

/** W37 P3/W38 P3: Fortschritt fuer einen abgeschlossenen gruenen Teil (Update/Offline/Reconnect). */
export function teilFortschrittEintrag(teil, ausgabe, dauerS = null, optionen = {}) {
  if (!teil || !ausgabe || ausgabe.verschoben === true) return null;
  const rot = Number(ausgabe.rot) || 0;
  const okAnzahl = Number(ausgabe.ok) || 0;
  if (!(okAnzahl > 0) || rot > 0 || !Array.isArray(ausgabe.results)) return null;
  const dauer = Number.isFinite(Number(dauerS))
    ? Number(dauerS)
    : (Number.isFinite(Number(ausgabe.dauerSekunden)) ? Number(ausgabe.dauerSekunden) : null);
  return {
    teil,
    schemaVersion: Number.isFinite(Number(optionen?.schemaVersion))
      ? Number(optionen.schemaVersion)
      : FORTSCHRITT_SCHEMA_VERSION,
    buildId: optionen?.buildId ?? null,
    ok: true,
    zeit: new Date().toISOString(),
    roteGruende: teilRoteGruende(ausgabe),
    dauerS: dauer,
    budgetMs: ausgabe.details?.budgetMs ?? null,
    ergebnisse: ausgabe.results.length,
    gruen: okAnzahl,
    rot,
    results: ausgabe.results,
    details: ausgabe.details ?? {},
  };
}

/** W37 P3/W38 P3: Gueltigen gruenen Teil-Fortschritt lesen (optional mit Build-ID/Schema). */
export function ladeTeilFortschritt(daten, teil, optionen = {}) {
  const eintrag = daten?.teile?.[teil];
  if (!eintrag || eintrag.ok !== true || Number(eintrag.rot) !== 0) return null;
  if (!Array.isArray(eintrag.results) || eintrag.results.length === 0) return null;
  if (optionen?.buildId && eintrag.buildId !== optionen.buildId) return null;
  if (optionen?.schemaVersion !== undefined && Number(eintrag.schemaVersion) !== Number(optionen.schemaVersion)) return null;
  return eintrag;
}

/** W37 P3: Kompakte Konsolenzeile fuer einen uebersprungenen Teil. */
export function resumeTeilText(teil, eintrag, label = teil) {
  const anzahl = Number(eintrag?.ergebnisse ?? eintrag?.results?.length ?? 0);
  const dauer = Number.isFinite(Number(eintrag?.dauerS)) ? `${Number(eintrag.dauerS)} s` : "? s";
  return `Fortsetzen ${label}: aus Zwischenstand uebernommen (${anzahl} Ergebnisse, ${dauer}).`;
}
