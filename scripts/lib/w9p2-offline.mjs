import fs from "node:fs";

/**
 * W34 P1: Offline-Teil von w9-p2 robust gegen Fremdlast.
 * Die Offline-Routen laufen in zwei Gruppen; nach jeder Gruppe werden
 * Zwischenergebnisse gesichert. Bei hoher Fremdlast waechst das Offline-Budget
 * (Basis * 1,5 ab 4, Basis * 2 ab 8 Fremdlast, hoechstens 5 min).
 */
export const W9P2_OFFLINE_BUDGET_MAX_MS = 5 * 60 * 1000;
/** W38 P3: Schema-Version fuer den Teil-Fortschritt (Build-ID wird zusaetzlich geprueft). */
export const FORTSCHRITT_SCHEMA_VERSION = 2;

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

/** W38 P3: Fortschrittsdatei lesen, validieren und ungueltige/beschaedigte Dateien verwerfen. */
export function ladeFortschritt(datei, optionen = {}) {
  let roh = null;
  let grund = null;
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
  if (!geprueft.ok && grund !== "fehlt" && optionen?.entfernen !== false) {
    try {
      fs.rmSync(datei, { force: true });
    } catch {
      // Verwerfen ist bestmoeglich; der Aufrufer ignoriert den Stand ohnehin.
    }
  }
  return { ...geprueft, datei };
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
