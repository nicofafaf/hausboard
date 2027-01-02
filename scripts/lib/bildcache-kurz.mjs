import fs from "node:fs";
import path from "node:path";
/**
 * W32 P5 / W34 P5: Kurze Bildcache-Rotprobe.
 * Zwei betroffene Bildpunkte werden im echten Browser aufgenommen. Jeder
 * Punkt erzeugt zuerst eine echte Kopie (Trefferquote > 0), danach wird mit
 * absichtlich vertauschtem Schluessel ein Trefferfehler nachgewiesen:
 *  - /test-dialoge?test_dialog=fehler (Handy DE, geteilter Blickpunkt
 *    fehlerzustande-handy-de aus w7-p5/w8-p4)
 *  - / (Handy EN, Startseite handy-en-start aus w8-p1)
 * Jeder Punkt wird erst normal in den Bildcache gespeichert und danach mit
 * absichtlich vertauschtem Schluessel (HAUSBOARD_BILD_CACHE_FEHLER=1) geprueft.
 * Der rote Beleg muss in unter 20 s reproduzierbar sein.
 */
export const BILDCACHE_KURZ_MAX_S = 20;
/** W37 P2: Altbestaende ohne Kopie werden nach 14 Tagen ausgeduennt. */
export const BILDCACHE_ALTBESTAND_FRIST_TAGE = 14;
/** W38 P2: Trend ueber die letzten 5 Quoten und Schwellenwarnung. */
export const BILDCACHE_TREND_SCHWELLE_PROZENT = 20;
export const BILDCACHE_TREND_WARNUNG_QUOTE = 0.2;

/** W39 P2: Trendwarnungen als eigenen Status fuer uebersicht.json. */
export function bildcacheTrendStatus(auswertung) {
  const warnungen = Array.isArray(auswertung?.trendWarnungen) ? auswertung.trendWarnungen : [];
  const anzahl = Number.isFinite(Number(auswertung?.trendWarnungAnzahl))
    ? Number(auswertung.trendWarnungAnzahl)
    : warnungen.length;
  return {
    status: anzahl > 0 ? "warnung" : "ok",
    warnungAnzahl: anzahl,
    warnungen,
  };
}

/** W40 P3: Schwelle fuer stagnierende Auslagerungen im Bildcache-Jahresarchiv. */
export const BILDCACHE_ARCHIV_STAGNATION_TAGE = 30;

/** W40 P3: Warnungen bei Jahreswechsel oder stagnierender Auslagerung. */
export function bildcacheArchivWarnungen(rotationsIndex, optionen = {}) {
  const jetztMs = Number.isFinite(Number(optionen?.jetztMs)) ? Number(optionen.jetztMs) : Date.now();
  const jetztJahr = new Date(jetztMs).getUTCFullYear();
  const stagnationTage = Number(optionen?.stagnationTage) > 0
    ? Number(optionen.stagnationTage)
    : BILDCACHE_ARCHIV_STAGNATION_TAGE;
  const liste = Array.isArray(rotationsIndex) ? rotationsIndex : [];
  const warnungen = [];
  const jahre = liste.map((e) => Number(e?.jahr)).filter((j) => Number.isInteger(j) && j > 0);
  if (jahre.length > 0) {
    const maxJahr = Math.max(...jahre);
    if (maxJahr < jetztJahr) {
      warnungen.push(`Jahreswechsel: Jahresarchiv ${maxJahr} fehlt fuer ${jetztJahr}`);
    }
  }
  for (const e of liste) {
    const zeit = Date.parse(String(e?.letzteAuslagerung ?? ""));
    if (!Number.isFinite(zeit)) continue;
    const tage = Math.floor((jetztMs - zeit) / (24 * 3600 * 1000));
    if (tage > stagnationTage) {
      warnungen.push(`Stagnation: keine Auslagerung seit ${tage} Tagen (Jahr ${e.jahr}, letzte ${e.letzteAuslagerung}, Schwelle ${stagnationTage} Tage)`);
    }
  }
  return { ok: warnungen.length === 0, warnungen };
}

/** W39 P2: Rotationsindex der Jahresarchive (Jahr, Anzahl, letzte Auslagerung). */
export function bildcacheArchivIndex(archivDir) {
  const index = [];
  let namen = [];
  try {
    namen = fs.readdirSync(archivDir).filter((n) => /^bildcache-altbestand-.*\.json$/.test(n));
  } catch {
    return index;
  }
  for (const name of namen) {
    let alt;
    try {
      alt = JSON.parse(fs.readFileSync(path.join(archivDir, name), "utf8"));
    } catch {
      continue;
    }
    const eintraege = Array.isArray(alt?.eintraege) ? alt.eintraege : [];
    const m = /^bildcache-altbestand-(.*)\.json$/.exec(name);
    const jahr = alt?.jahr ?? m?.[1] ?? "unbekannt";
    const zeiten = eintraege.map((e) => String(e?.zeit ?? "")).filter((z) => Number.isFinite(Date.parse(z))).sort();
    index.push({
      jahr: /^\d{4}$/.test(String(jahr)) ? Number(jahr) : jahr,
      anzahl: Number.isFinite(Number(alt?.anzahl)) ? Number(alt.anzahl) : eintraege.length,
      letzteAuslagerung: alt?.letzteAuslagerung ?? (zeiten.length > 0 ? zeiten[zeiten.length - 1] : null),
    });
  }
  return index.sort((a, b) => String(a.jahr).localeCompare(String(b.jahr)));
}

/** W38 P2: Letzte 5 Quoten als steigend/fallend/gleich bewerten und unter der Schwelle warnen. */
export function bildcacheTrend(quoten) {
  const liste = (Array.isArray(quoten) ? quoten : []).map(Number).filter(Number.isFinite).slice(-5);
  const anzahl = liste.length;
  const erste = anzahl > 0 ? liste[0] : null;
  const letzte = anzahl > 0 ? liste[anzahl - 1] : null;
  const aenderungProzent =
    anzahl >= 2 && erste > 0 ? Math.round(((letzte - erste) / erste) * 1000) / 10 : null;
  const richtung =
    aenderungProzent === null
      ? "zu-wenig-daten"
      : aenderungProzent > BILDCACHE_TREND_SCHWELLE_PROZENT
        ? "steigend"
        : aenderungProzent < -BILDCACHE_TREND_SCHWELLE_PROZENT
          ? "fallend"
          : "gleich";
  const gruende = [];
  if (richtung === "fallend") {
    gruende.push(`Trend fallend (${String(aenderungProzent).replace(".", ",")} % ueber ${anzahl} Quoten)`);
  }
  if (letzte !== null && letzte < BILDCACHE_TREND_WARNUNG_QUOTE) {
    gruende.push(
      `letzte Trefferquote ${String(letzte).replace(".", ",")} unter ${String(BILDCACHE_TREND_WARNUNG_QUOTE).replace(".", ",")}`,
    );
  }
  return {
    richtung,
    aenderungProzent,
    anzahl,
    erste,
    letzte,
    quoten: liste,
    schwelleProzent: BILDCACHE_TREND_SCHWELLE_PROZENT,
    warnungQuote: BILDCACHE_TREND_WARNUNG_QUOTE,
    warnung: gruende.length > 0 ? gruende.join("; ") : null,
  };
}

export const BILDCACHE_KURZ_FAELLE = [
  {
    id: "fehlerzustande-handy-de",
    route: "/test-dialoge?test_dialog=fehler",
    viewport: { width: 390, height: 844 },
    sprache: "de",
    blickpunkt: "fehlerzustande-handy-de",
    bereit: '[data-test-dialoge][data-test-dialog="fehler"]',
    warteMs: 250,
  },
  {
    id: "handy-en-start",
    route: "/",
    viewport: { width: 390, height: 844 },
    sprache: "en",
    blickpunkt: "handy-en-start",
    bereit: null,
    warteMs: 400,
  },
];

export function urteilBildcacheKurz(ergebnis) {
  const gruende = [];
  const dauerS = Number(ergebnis?.dauerS);
  const trefferfehler = Number(ergebnis?.trefferfehler) || 0;
  const kopien = Number(ergebnis?.kopien) || 0;
  const trefferquote = Number.isFinite(Number(ergebnis?.trefferquote))
    ? Number(ergebnis.trefferquote)
    : (Number(ergebnis?.shots) > 0 ? Number((kopien / Number(ergebnis.shots)).toFixed(3)) : 0);
  const faelle = Array.isArray(ergebnis?.faelle) ? ergebnis.faelle : [];
  if (!(dauerS < BILDCACHE_KURZ_MAX_S)) gruende.push(`Dauer ${Number.isFinite(dauerS) ? dauerS.toFixed(2) : "?"} s nicht unter ${BILDCACHE_KURZ_MAX_S} s`);
  if (faelle.length !== BILDCACHE_KURZ_FAELLE.length) gruende.push(`nur ${faelle.length}/${BILDCACHE_KURZ_FAELLE.length} Bildpunkte gelaufen`);
  const fallId = (f) => (typeof f === "string" ? f : (f?.id ?? f?.fall));
  for (const fall of BILDCACHE_KURZ_FAELLE) {
    const gelaufen = faelle.find((f) => fallId(f) === fall.id);
    if (!gelaufen) gruende.push(`Bildpunkt fehlt: ${fall.id}`);
    else if (typeof gelaufen === "object" && !(Number(gelaufen.shots) >= 3)) gruende.push(`Bildpunkt ${fall.id}: ${gelaufen.shots ?? 0} statt mindestens 3 Aufnahmen`);
  }
  if (trefferfehler < BILDCACHE_KURZ_FAELLE.length) gruende.push(`nur ${trefferfehler} Trefferfehler statt mindestens ${BILDCACHE_KURZ_FAELLE.length}`);
  if (kopien < 1) gruende.push(`keine echte Kopie (${kopien} Kopien, Trefferquote ${trefferquote})`);
  if (!(trefferquote > 0)) gruende.push(`Trefferquote ${trefferquote} nicht groesser als 0`);
  if (ergebnis?.fehler) gruende.push(String(ergebnis.fehler).slice(0, 180));
  return {
    ok: gruende.length === 0,
    gruende,
    dauerS: Number.isFinite(dauerS) ? dauerS : null,
    unter20s: Number.isFinite(dauerS) && dauerS < BILDCACHE_KURZ_MAX_S,
    trefferfehler,
    kopien,
    trefferquote,
    faelle: faelle.map(fallId).filter(Boolean),
  };
}

/**
 * W33 P5: Dauerhaftes Protokoll der kurzen Bildcache-Rotprobe. Je Lauf werden
 * Laufzeit, Last, eigene Burner vorher/nachher und je Bildpunkt Trefferquote,
 * Kopien und Trefferfehler gespeichert.
 */
export function bildcacheProtokollEintrag(ergebnis) {
  const m = ergebnis?.metrik ?? {};
  const punkte = (Array.isArray(ergebnis?.faelle) ? ergebnis.faelle : []).map((f) => ({
    id: f.fall ?? f.id ?? "?",
    route: f.route ?? "",
    blickpunkt: f.blickpunkt ?? "",
    shots: Number(f.shots) || 0,
    kopien: Number(f.kopien) || 0,
    trefferfehler: Number(f.trefferfehler) || 0,
    trefferquote: Number(f.trefferquote) || 0,
  }));
  const screenshots = Number(m.screenshots) || 0;
  const kopien = Number(m.kopien) || 0;
  return {
    zeit: ergebnis?.zeit ?? new Date().toISOString(),
    ok: Boolean(ergebnis?.ok),
    dauerS: Number.isFinite(Number(ergebnis?.dauerS)) ? Number(ergebnis.dauerS) : null,
    unter20s: Boolean(ergebnis?.unter20s),
    last: ergebnis?.last ?? null,
    metrik: {
      screenshots,
      kopien,
      trefferfehler: Number(m.trefferfehler) || 0,
      kontexte: Number(m.kontexte) || 0,
    },
    trefferquote: screenshots > 0 ? Number((kopien / screenshots).toFixed(3)) : 0,
    punkte,
  };
}

/** W35 P2: Altlauf ohne echte Kopie (vor der Kopien-Regel) erkennen. */
export function istBildcacheAltlauf(eintrag) {
  const metrik = eintrag?.metrik;
  if (!metrik || typeof metrik !== "object") return false;
  const kopien = Number(metrik.kopien) || 0;
  const quote = Number(eintrag?.trefferquote);
  return kopien <= 0 && (!Number.isFinite(quote) || quote <= 0);
}

/** W36 P2: Altbestand (alte Laeufe mit Aufnahmen) und Fehlversuch (ohne Aufnahmen) trennen. */
function altQuelle(eintrag) {
  if (eintrag?.quelle === "altbestand" || eintrag?.quelle === "fehlversuch") return eintrag.quelle;
  return (Number(eintrag?.metrik?.screenshots) || 0) > 0 ? "altbestand" : "fehlversuch";
}

/** W35 P2/W36 P2/W37 P2: Altlaeufe trennen, getrennt zaehlen und Altbestaende nach Frist ausduennen. */
export function bildcacheProtokollBereinigen(daten, optionen = {}) {
  const laeufe = Array.isArray(daten?.laeufe) ? daten.laeufe : [];
  const vorhandeneAlt = Array.isArray(daten?.altOhneKopien) ? daten.altOhneKopien : [];
  const rohAlt = [
    ...vorhandeneAlt.map((e) => ({ ...e, quelle: altQuelle(e) })),
    ...laeufe.filter(istBildcacheAltlauf).map((e) => ({ ...e, quelle: e?.quelle ?? altQuelle(e) })),
  ];
  const jetztMs = Number.isFinite(Number(optionen?.jetztMs)) ? Number(optionen.jetztMs) : Date.now();
  const fristTage = Number.isFinite(Number(optionen?.altbestandFristTage)) && Number(optionen.altbestandFristTage) >= 0
    ? Number(optionen.altbestandFristTage)
    : BILDCACHE_ALTBESTAND_FRIST_TAGE;
  const fristMs = fristTage * 24 * 60 * 60 * 1000;
  const ausgelagert = [];
  const alt = rohAlt.filter((e) => {
    if (e.quelle !== "altbestand") return true;
    const zeitMs = Date.parse(String(e?.zeit ?? ""));
    if (!Number.isFinite(zeitMs)) return true;
    if (jetztMs - zeitMs <= fristMs) return true;
    ausgelagert.push(e);
    return false;
  });
  const sauber = laeufe.filter((e) => !istBildcacheAltlauf(e));
  return {
    laeufe: sauber,
    altOhneKopien: alt,
    altbestand: alt.filter((e) => e.quelle === "altbestand"),
    fehlversuche: alt.filter((e) => e.quelle === "fehlversuch"),
    altbestandAusgeduennt: rohAlt.length - alt.length,
    altbestandAusgelagertListe: ausgelagert,
  };
}

/** W36 P2/W37 P2: Trefferquote, Kopien, Trefferfehler, Zeitreihe und letzte 5 Quoten je Bildpunkt. */
function bildpunktAuswertung(laeufe) {
  const ids = [
    ...BILDCACHE_KURZ_FAELLE.map((f) => f.id),
    ...laeufe.flatMap((e) => (Array.isArray(e?.punkte) ? e.punkte.map((p) => p?.id).filter(Boolean) : [])),
  ];
  const eindeutig = [...new Set(ids)];
  const out = {};
  for (const id of eindeutig) {
    const zeitreihe = laeufe.flatMap((e) =>
      (Array.isArray(e?.punkte) ? e.punkte : [])
        .filter((p) => p?.id === id)
        .map((p) => {
          const shots = Number(p.shots) || 0;
          const kopien = Number(p.kopien) || 0;
          const quote = Number.isFinite(Number(p?.trefferquote)) && shots > 0
            ? Number(p.trefferquote)
            : shots > 0 ? Number((kopien / shots).toFixed(3)) : 0;
          return {
            zeit: e?.zeit ?? null,
            shots,
            kopien,
            trefferfehler: Number(p.trefferfehler) || 0,
            trefferquote: quote,
          };
        }),
    );
    const shotsSumme = zeitreihe.reduce((s, p) => s + p.shots, 0);
    const kopienSumme = zeitreihe.reduce((s, p) => s + p.kopien, 0);
    const trefferfehlerSumme = zeitreihe.reduce((s, p) => s + p.trefferfehler, 0);
    const quoten = zeitreihe.map((p) => p.trefferquote);
    const mittel = quoten.length > 0 ? quoten.reduce((a, b) => a + b, 0) / quoten.length : null;
    const letzte5Quoten = quoten.slice(-5);
    out[id] = {
      anzahl: zeitreihe.length,
      shotsSumme,
      kopienSumme,
      trefferfehlerSumme,
      trefferquote: shotsSumme > 0 ? Number((kopienSumme / shotsSumme).toFixed(3)) : null,
      mittlereTrefferquote: mittel !== null ? Number(mittel.toFixed(3)) : null,
      letzteTrefferquote: quoten.length > 0 ? quoten[quoten.length - 1] : null,
      minTrefferquote: quoten.length > 0 ? Math.min(...quoten) : null,
      maxTrefferquote: quoten.length > 0 ? Math.max(...quoten) : null,
      letzte5Quoten,
      trend: bildcacheTrend(letzte5Quoten),
      zeitreihe,
    };
  }
  return out;
}

function auswertungBlock(laeufe) {
  const jeBildpunkt = bildpunktAuswertung(laeufe);
  const trendWarnungen = Object.entries(jeBildpunkt)
    .filter(([, p]) => p?.trend?.warnung)
    .map(([id, p]) => ({
      id,
      richtung: p.trend.richtung,
      aenderungProzent: p.trend.aenderungProzent,
      warnung: p.trend.warnung,
    }));
  const quoten = laeufe.map((e) => Number(e?.trefferquote)).filter(Number.isFinite);
  const kopienSumme = laeufe.reduce((s, e) => s + (Number(e?.metrik?.kopien) || 0), 0);
  const trefferfehlerSumme = laeufe.reduce((s, e) => s + (Number(e?.metrik?.trefferfehler) || 0), 0);
  const summeQuote = quoten.reduce((s, q) => s + q, 0);
  return {
    anzahl: laeufe.length,
    davonOk: laeufe.filter((e) => e?.ok).length,
    letzteTrefferquote: quoten.length > 0 ? quoten[quoten.length - 1] : null,
    mittlereTrefferquote: quoten.length > 0 ? Number((summeQuote / quoten.length).toFixed(3)) : null,
    besteTrefferquote: quoten.length > 0 ? Math.max(...quoten) : null,
    kopienSumme,
    trefferfehlerSumme,
    jeBildpunkt,
    trendWarnungAnzahl: trendWarnungen.length,
    trendWarnungen,
  };
}

/** W35 P2/W36 P2: Auswertung getrennt fuer letzte 5 und alle gueltigen Laeufe; je Bildpunkt und Alt/Fehlversuch getrennt. */
export function bildcacheProtokollAuswertung(daten, maxLaeufe = 10, optionen = {}) {
  const bereinigt = bildcacheProtokollBereinigen(daten, optionen);
  const alle = bereinigt.laeufe;
  const letzte = alle.slice(-Math.max(1, Number(maxLaeufe) || 10));
  const letzte5 = alle.slice(-5);
  return {
    ...auswertungBlock(letzte),
    letzte5: auswertungBlock(letzte5),
    alle: auswertungBlock(alle),
    altOhneKopien: {
      anzahl: bereinigt.altOhneKopien.length,
      altbestand: bereinigt.altbestand.length,
      fehlversuche: bereinigt.fehlversuche.length,
      ausgeduennt: bereinigt.altbestandAusgeduennt,
      kopienSumme: 0,
      trefferfehlerSumme: bereinigt.altOhneKopien.reduce((s, e) => s + (Number(e?.metrik?.trefferfehler) || 0), 0),
    },
  };
}

export function schreibeBildcacheProtokoll(datei, lauf, maxLaeufe = 50, optionen = {}) {
  let altDaten = {};
  let laeufe = [];
  try {
    altDaten = JSON.parse(fs.readFileSync(datei, "utf8"));
    if (Array.isArray(altDaten?.laeufe)) laeufe = altDaten.laeufe;
  } catch {
    laeufe = [];
  }
  laeufe.push(lauf);
  const bereinigt = bildcacheProtokollBereinigen({ laeufe, altOhneKopien: altDaten?.altOhneKopien ?? [] }, optionen);
  laeufe = bereinigt.laeufe;
  if (laeufe.length > maxLaeufe) laeufe = laeufe.slice(-maxLaeufe);
  fs.mkdirSync(path.dirname(datei), { recursive: true });
  // W38 P2/W39 P2: ausgeduennte Altbestaende zusaetzlich in ein Jahresarchiv auslagern.
  const jetztMs = Number.isFinite(Number(optionen?.jetztMs)) ? Number(optionen.jetztMs) : Date.now();
  const archivDir = optionen?.archivDir ?? path.join(path.dirname(datei), "archiv");
  const nachJahr = new Map();
  for (const e of bereinigt.altbestandAusgelagertListe ?? []) {
    const jahr = /^\d{4}/.test(String(e?.zeit ?? "")) ? String(e.zeit).slice(0, 4) : "unbekannt";
    if (!nachJahr.has(jahr)) nachJahr.set(jahr, []);
    nachJahr.get(jahr).push(e);
  }
  const archivDateien = [];
  let archivAnzahl = 0;
  for (const [jahr, neue] of [...nachJahr.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const ziel = path.join(archivDir, `bildcache-altbestand-${jahr}.json`);
    let vorhanden = [];
    try {
      const alt = JSON.parse(fs.readFileSync(ziel, "utf8"));
      if (Array.isArray(alt?.eintraege)) vorhanden = alt.eintraege;
    } catch {
      vorhanden = [];
    }
    const eintraege = [...vorhanden, ...neue];
    fs.mkdirSync(archivDir, { recursive: true });
    const tmpArchiv = `${ziel}.tmp-${process.pid}`;
    fs.writeFileSync(
      tmpArchiv,
      JSON.stringify(
        {
          hinweis: "W38 P2/W39 P2: Jahresarchiv der ausgeduennten Bildcache-Altbestaende ohne Kopie mit Rotationsindex.",
          jahr: /^\d{4}$/.test(jahr) ? Number(jahr) : jahr,
          anzahl: eintraege.length,
          letzteAuslagerung: new Date(jetztMs).toISOString(),
          eintraege,
        },
        null,
        2,
      ),
    );
    fs.renameSync(tmpArchiv, ziel);
    archivDateien.push(ziel);
    archivAnzahl += neue.length;
  }
  // W41 P3: Beim ersten Lauf eines neuen Jahres das fehlende Jahresarchiv automatisch anlegen.
  const jetztJahr = new Date(jetztMs).getUTCFullYear();
  const jahresZiel = path.join(archivDir, `bildcache-altbestand-${jetztJahr}.json`);
  const angelegt = [];
  if (!fs.existsSync(jahresZiel)) {
    fs.mkdirSync(archivDir, { recursive: true });
    const tmpJahr = `${jahresZiel}.tmp-${process.pid}`;
    fs.writeFileSync(
      tmpJahr,
      JSON.stringify(
        {
          hinweis: "W41 P3: Automatisch angelegtes Jahresarchiv der Bildcache-Altbestaende beim ersten Lauf eines neuen Jahres.",
          jahr: jetztJahr,
          anzahl: 0,
          letzteAuslagerung: new Date(jetztMs).toISOString(),
          automatischAngelegt: true,
          eintraege: [],
        },
        null,
        2,
      ),
    );
    fs.renameSync(tmpJahr, jahresZiel);
    angelegt.push(jahresZiel);
  }
  const tmp = `${datei}.tmp-${process.pid}`;
  const auswertung = bildcacheProtokollAuswertung({ laeufe, altOhneKopien: bereinigt.altOhneKopien }, 10, optionen);
  const rotationsIndex = bildcacheArchivIndex(archivDir);
  const archivWarnungen = bildcacheArchivWarnungen(rotationsIndex, { jetztMs });
  const jahresArchiv = {
    dateien: archivDateien,
    angelegt,
    anzahl: archivAnzahl,
    rotationsIndex,
    warnungen: archivWarnungen.warnungen,
    ok: archivWarnungen.ok,
  };
  fs.writeFileSync(
    tmp,
    JSON.stringify(
      {
        hinweis:
          "W37 P2: dauerhaftes Protokoll der kurzen Bildcache-Rotprobe; Trefferquote je Lauf und je Bildpunkt mit Zeitreihe und letzten 5 Quoten, Auswertung letzte 5/alle, Altbestand und Fehlversuche getrennt; Altbestaende werden nach 14 Tagen ausgeduennt.",
        auswertung,
        laeufe,
        altOhneKopien: bereinigt.altOhneKopien,
        altbestand: bereinigt.altbestand,
        fehlversuche: bereinigt.fehlversuche,
        altbestandAusgeduennt: bereinigt.altbestandAusgeduennt,
        jahresArchiv,
      },
      null,
      2,
    ),
  );
  fs.renameSync(tmp, datei);
  return {
    datei,
    laeufe: laeufe.length,
    auswertung,
    altOhneKopien: bereinigt.altOhneKopien.length,
    altbestand: bereinigt.altbestand.length,
    fehlversuche: bereinigt.fehlversuche.length,
    altbestandAusgeduennt: bereinigt.altbestandAusgeduennt,
    altbestandAusgelagert: archivAnzahl,
    jahresArchiv,
  };
}
