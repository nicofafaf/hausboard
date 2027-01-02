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
  const alt = rohAlt.filter((e) => {
    if (e.quelle !== "altbestand") return true;
    const zeitMs = Date.parse(String(e?.zeit ?? ""));
    if (!Number.isFinite(zeitMs)) return true;
    return jetztMs - zeitMs <= fristMs;
  });
  const sauber = laeufe.filter((e) => !istBildcacheAltlauf(e));
  return {
    laeufe: sauber,
    altOhneKopien: alt,
    altbestand: alt.filter((e) => e.quelle === "altbestand"),
    fehlversuche: alt.filter((e) => e.quelle === "fehlversuch"),
    altbestandAusgeduennt: rohAlt.length - alt.length,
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
      letzte5Quoten: quoten.slice(-5),
      zeitreihe,
    };
  }
  return out;
}

function auswertungBlock(laeufe) {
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
    jeBildpunkt: bildpunktAuswertung(laeufe),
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
  const tmp = `${datei}.tmp-${process.pid}`;
  const auswertung = bildcacheProtokollAuswertung({ laeufe, altOhneKopien: bereinigt.altOhneKopien }, 10, optionen);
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
  };
}
