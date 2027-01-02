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
